# YouTube University — Chrome Extension

Captures a YouTube video's transcript by scraping the page DOM and sends it to your
Supabase backend to generate a study quiz.

**Scope:** text only. Nothing here touches audio or video — the transcript comes from
YouTube's own transcript panel in the DOM. The extension is a thin client: all quiz
generation and storage happen server-side in Supabase.

---

## 1. Supabase credentials — already set

**[`config.js`](config.js)** is filled in for project `xjtseosehasxdfxjjynr` and is the
only file in the extension that contains your project values.

The key in there is the **anon / publishable** key (verified: `role: anon`, expires
2036-07-19). That key is designed to ship in clients and is not a secret — your data is
protected by Row Level Security instead. Never swap in the service role key.

**Still to fill in:** `WEB_APP_URL` is a placeholder, so the **View quiz progress →**
button goes nowhere. Set it to your real web app URL, and set `VIDEO_ROUTE` to the path
that shows one video's quiz-progress screen:

```js
WEB_APP_URL: 'https://your-app.com',
VIDEO_ROUTE: '/videos/{id}',   // {id} = videos.id UUID, {youtubeId} = raw YouTube ID
```

`VIDEO_ROUTE: '/videos/{id}'` is a guess at your routing. Change it to match, or set it
to `null` to just open the app root.

If you ever move to a custom domain (not `*.supabase.co`), also add that origin to
`host_permissions` in [`manifest.json`](manifest.json).

### Other config you may need to touch

| Key | What it does |
| --- | --- |
| `VIDEOS_TABLE` | Table that stores captured videos. Default `videos`. |
| `GENERATE_QUIZ_FUNCTION` | Edge function name. Default `generate_quiz`. |
| `COLUMNS` | Maps the extension's fields onto your actual column names. |
| `QUIZ_VIDEO_ID_SOURCE` | `'row'` sends the inserted row's UUID as `video_id`; `'youtube'` sends the raw YouTube ID. Set to `'row'` — correct for this schema, see §2. |
| `MAX_TRANSCRIPT_CHARS` | Transcripts longer than this are trimmed before upload. Default 100,000 (~25k tokens). |

---

## 2. Your actual schema

Discovered by probing the live database on 2026-07-19 (read-only, no rows read or
written) and already reflected in `COLUMNS`:

```
videos
  id           uuid         primary key
  user_id      uuid
  video_id     text         <-- the 11-char YouTube ID, e.g. "dQw4w9WgXcQ"
  youtube_url  text         <-- full watch URL
  title        text
  channel      text
  transcript   text
  created_at   timestamptz

questions
  id           uuid
  video_id     uuid         <-- FOREIGN KEY to videos.id
  choices
  answer
  created_at   timestamptz
```

### The one thing to watch out for

`video_id` means two different things in this schema:

| Column | Type | Holds |
| --- | --- | --- |
| `videos.video_id` | text | the YouTube ID, `"dQw4w9WgXcQ"` |
| `questions.video_id` | uuid | a foreign key to `videos.id` |

Same name, unrelated values. Don't "fix" one to match the other.

### The extension does not generate quizzes

It captures and stores, then hands off. It writes `user_id`, `video_id`, `youtube_url`,
`title`, `channel`, and `transcript` — `id` and `created_at` are left to the database
defaults — and then shows a **View quiz progress →** button pointing at the web app.

Generating the quiz and writing `questions` rows is the web app's job. The extension
calls no edge function and does not wait for a quiz to exist. If the schema changes,
remap `COLUMNS` in config.js rather than editing any code.

**Repeat captures** update the existing row rather than inserting a duplicate. The row is
looked up by `user_id` + `video_id` first, so this works whether or not there's a unique
constraint on that pair.

**RLS** must let a signed-in user insert and update rows where `user_id = auth.uid()`.

---

## 3. Load the extension

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this folder

After editing `config.js`, hit the **reload** icon on the extension card so the service
worker picks up the new values.

To use it: open a YouTube video, click the extension icon, log in with your YouTube
University account, then click **Capture this video**.

---

## 4. Where the DOM selectors live — read this when capture breaks

YouTube changes its markup regularly. When capture stops working, you almost certainly
only need to edit one block:

> **[`content/transcript.js`](content/transcript.js) → SECTION 1 — DOM SELECTORS**

Nothing else in the extension hardcodes a YouTube selector.

Each entry is an **ordered list of candidates**. The first one that matches a visible
element wins, so you can prepend a new selector without deleting the old one and the
extension keeps working on both old and new markup:

```js
showTranscript: [
  'ytd-video-description-transcript-section-renderer button',  // ← add new markup here
  'button[aria-label="Show transcript"]',                      // ← old markup still works
],
```

### How to find a replacement selector

1. Open a YouTube video, click **...more** under the description, then **Show transcript**.
2. Right-click a transcript line → **Inspect**.
3. Find the repeating element wrapping each line (historically
   `ytd-transcript-segment-renderer`) → that's `transcriptSegment`.
4. Inside it, the element holding just the spoken words (historically `.segment-text`)
   → that's `segmentText`.

### Also in that file

- **`TRANSCRIPT_BUTTON_TEXT`** — text matched against button labels as a last-resort
  fallback. Add your language here if you don't use YouTube in English.
- **`NO_TRANSCRIPT_TEXT`** — phrases that mean "this video has no captions."
- **`TIMING`** — how long to wait for elements. Raise these on a slow connection.

### How the scraper handles YouTube being React-rendered

Nothing assumes an element already exists. Every lookup goes through `waitFor()`, which
combines a `MutationObserver` with a polling backstop. Before reading, it also waits for
the transcript line count to stop growing, so long videos don't get captured half-finished.

The panel is opened via a fallback chain: already-open → direct button → expand the
description then retry → fuzzy label scan. If none of that finds a button, it reports
"no transcript available" rather than hanging.

---

## 5. Files

```
manifest.json              Manifest V3 — permissions, content script, worker, popup
config.js                  >>> YOUR SUPABASE CREDENTIALS GO HERE <<<
content/transcript.js      The scraper. All YouTube selectors are in SECTION 1.
background/service-worker.js  Supabase client, auth, DB write, edge function call
popup/popup.html|css|js    Login form + capture button + status
vendor/supabase.js         supabase-js v2 (UMD, vendored — MV3 forbids remote scripts)
```

Flow: popup → service worker → content script scrapes → worker writes the `videos` row →
popup shows a **View quiz progress →** button into the web app. The web app generates
the quiz; the extension's job ends at the row write.

---

## 6. Troubleshooting

| Message | What it means |
| --- | --- |
| "Not configured yet" | `config.js` still has placeholders. Fill it in and reload the extension. |
| "This video has no captions..." | Genuinely no captions — confirmed against the player's CC button. Nothing to fix. |
| "This video HAS captions, but the 'Show transcript' control was not found" | **YouTube changed its markup.** Update `SELECTORS.showTranscript` in SECTION 1. |
| "Opened the transcript panel but no lines appeared" | YouTube changed its markup. Update `transcriptSegment` / `segmentText` in SECTION 1. |
| "Couldn't reach the page. Reload the YouTube tab" | Content script isn't in that tab. It normally self-injects; reloading the tab always fixes it. |
| "blocked by Row Level Security" | Your policy must allow inserting rows where `user_id = auth.uid()`. |
| "table ... not found" / "column doesn't match" | Fix `VIDEOS_TABLE` / `COLUMNS` in `config.js`. |
| Invalid login credentials | Same email/password as the web app. The extension doesn't do signup — create the account in the web app. |

To see errors from the service worker: `chrome://extensions` → **service worker** link on
the extension card → Console.

---

## 7. Known limitations

- **No toolbar icon.** No `icons` block in the manifest, so Chrome shows a default gray
  placeholder. Add PNGs and an `"icons"` key when you want branding.
- **Email/password auth only.** No signup, password reset, or OAuth in the popup.
- **The transcript panel is left open** after capture, since that's also a useful signal
  that it worked.
- **Long videos are trimmed** at `MAX_TRANSCRIPT_CHARS`; the popup tells you when it
  happened.
- **Auto-caption artifacts** (`[Music]`, `[Applause]`) are kept as-is. Filter them in
  `extractTranscript()` if they bother your quiz prompt.
