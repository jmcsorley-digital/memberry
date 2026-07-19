
## Context

Your extension is fully built and already targets the correct Supabase project. It logs the user in with email/password, scrapes the transcript + title + channel from the active YouTube tab, and inserts (or updates) a row in `public.videos` with `user_id`, `video_id`, `youtube_url`, `title`, `channel`, `transcript`. RLS on `videos` already scopes writes to `auth.uid()`, so no backend changes are needed for the capture side.

What's missing is the handoff into the quiz pipeline. Right now:
- The web app's dashboard only generates when the user pastes a URL (which triggers `startGeneration` → `generateQuestions` → `generateTags`).
- When the extension pre-inserts a video, it shows up in the dashboard list but has **no questions and no tags**, and there's no way to trigger generation from an existing row.
- The extension's `config.js` still has a placeholder `WEB_APP_URL`, so the popup's "View quiz progress →" link goes nowhere.

## Plan

### 1. Add a "Generate quiz" action for extension-captured videos (web app)

New server function `generateFromExisting(video_id)` in `src/lib/quiz.functions.ts`:
- Uses `requireSupabaseAuth`; verifies the video belongs to the user.
- Skips URL parsing and transcript fetching — assumes `videos.transcript` is already populated by the extension.
- Returns early with a clear error if transcript is empty.
- Caller then chains `generateQuestions` and `generateTags` (existing functions already work off `video_id` alone, so no changes to those).

### 2. Dashboard: surface un-processed videos

In `src/routes/_authenticated/dashboard.tsx`:
- When loading the video list, also count questions per video (single query: `questions` grouped by `video_id`, or a `select id, questions(count)`).
- For each video row with `questions_count === 0`, show a "Generate quiz" button next to Open/Delete.
- Clicking it reuses the existing `<GenerationProgress>` stepper (Fetch transcript step becomes "Transcript loaded from extension ✓ (skipped)"), runs Questions + Tags, and navigates to `/videos/$id` on success.
- Add a small "Captured via extension" hint on rows that have a transcript but no questions.

### 3. Video detail page: same button

In `src/routes/_authenticated/videos.$id.tsx`:
- When `questions.length === 0` and `video.transcript` exists, replace the "No questions yet" card with a "Generate quiz from transcript" button that runs the same 2-step pipeline and reloads.

### 4. Point the extension at this app

Update `config.js` in the extension bundle:
- `WEB_APP_URL` → the project's published/preview URL (I'll use the current preview URL as default; you can swap when you publish).
- `VIDEO_ROUTE` stays `/videos/{id}`, which matches our TanStack route.

Ship the updated extension as a downloadable zip at `/public/youtube-university.zip` and add a small "Download Chrome extension" link on the dashboard so you (and future users) can grab the configured build.

### 5. No schema, no RLS, no auth changes

The extension already writes through the anon key using the user's session bearer — RLS on `videos` (`auth.uid() = user_id`) is what makes this safe. Questions/cards/reviews stay generated server-side through `requireSupabaseAuth`, so nothing changes there.

## Technical notes

- `generateFromExisting` is a thin wrapper; alternatively the dashboard can just call `generateQuestions` then `generateTags` directly on the extension-inserted `video_id`. I'll add the wrapper anyway so the progress UI has a single "prepare" step to report, matching the existing 3-step shape.
- The extension's `saveVideo` does lookup-then-update-or-insert (no upsert), so re-capturing the same YouTube video updates the transcript in place — matches our dedupe logic in `startGeneration`.
- No new dependencies. Extension already bundles `@supabase/supabase-js` in `vendor/supabase.js`.
- Packaging the zip uses `nix run nixpkgs#zip` per the Chrome-extension knowledge, output to `public/youtube-university.zip` and served via a fetch+blob download link.
