## 1. Fix the "no questions generated" bug

The diagnosis is unconfirmed — the current code path can silently produce zero questions in a few ways and I want to verify before locking a cause. The likely suspects, in order:

- The AI call succeeds but every returned question is dropped by `choices.length === 4` filter (model returned 3 or 5 choices, or wrapped them oddly), and we throw the generic "No questions could be generated" — the user sees nothing.
- The transcript is truncated at 20k chars and re-runs of a long video land on a section the model can't quiz on well.
- The gateway returned a 429 / 402 and we surface a toast but leave the empty video row behind, so re-running "looks like" it didn't generate.

Fix, regardless of which one it is:

- Log the raw model output (server-side console) and the counts at each filter step so re-running the same video is diagnosable from server logs.
- Loosen the choice filter: accept 3–5 choices and pad/truncate to 4, only dropping a question if it has fewer than 3 or no valid `correct_index`.
- Surface the real gateway error message (rate limit / credits / validation) to the toast on the client instead of a generic failure.
- **Dedupe by URL**: when the user submits a YouTube URL they already added, reuse the existing `videos` row instead of inserting a new empty one. If that row already has questions, just navigate to it; if it has none (previous failed run), regenerate against it. This directly matches "I re-ran the same video."

## 2. Auto-fetch the transcript from the YouTube URL

Remove the transcript textarea from the dashboard entirely. The user pastes only the URL.

- Add `fetchYouTubeTranscript(videoId)` in `src/lib/youtube-transcript.server.ts`. Implementation: fetch `https://www.youtube.com/watch?v=<id>`, parse the `ytInitialPlayerResponse` JSON out of the HTML to get `captionTracks`, pick the first English (or first available) track, fetch its `baseUrl` (which returns XML), and strip tags to get plain text. Pure `fetch` + regex, no native deps — safe for the Cloudflare Worker runtime.
- Also grab `title` and `channel` (`author`) from the same `ytInitialPlayerResponse` so the video row gets real metadata instead of `YouTube video <id>`.
- If no captions exist on the video, return a clear error ("This video has no captions available — the Chrome extension will handle these later"). The dashboard shows that as a toast and keeps the URL in the input.

## 3. Progress screen with real-time step updates

Split `generateQuiz` into a small pipeline the client drives step-by-step, so we can show *what's happening now*:

1. `startGeneration({ url })` — resolves/creates the video row, fetches transcript + metadata, returns `{ video_id, transcript_length, title }`.
2. `generateQuestions({ video_id })` — runs the MCQ AI call, inserts questions, returns `{ count }`.
3. `generateTags({ video_id })` — runs the tag AI call, upserts tags, returns `{ tags }`.

The dashboard, when the user clicks **Generate quiz**, switches to a full-card `GenerationProgress` component that walks through the steps:

```text
✓ Fetching transcript from YouTube        (1.2s)
✓ Reading talking points                   (title shown)
⏳ Generating multiple-choice questions…
◯ Auto-tagging the video
```

Each step flips from spinner → checkmark as its server function resolves, with the returned metadata inline (transcript length, question count, tag labels). On any step failure, that step turns red with the error message and a **Try again** button that retries from the failed step. On success, auto-navigate to `/videos/$id` after ~600ms so the user lands directly in the quiz.

This is real progress driven by actual server-function resolutions — no fake timers.

## 4. Files touched

- `src/lib/youtube-transcript.server.ts` — new, transcript + metadata fetcher.
- `src/lib/quiz.functions.ts` — split into `startGeneration`, `generateQuestions`, `generateTags`; dedupe by URL; loosen choice filter; better error surfacing; log raw output on empty result.
- `src/routes/_authenticated/dashboard.tsx` — remove transcript textarea; render `GenerationProgress` while running; navigate to `/videos/$id` on completion.
- `src/components/generation-progress.tsx` — new stepper UI (spinner / check / error per step).
- Small landing-page tweak in `src/routes/index.tsx` to drop the "paste transcript" mention if present.

No schema changes.

## Out of scope

- SSE / server-side streaming of individual question tokens — the three-step client-driven pipeline gives real progress without introducing a streaming route.
- Retrying failed AI calls automatically — a manual **Try again** on the failed step is enough for now.
- Fetching transcripts for videos without captions (that's the Chrome extension's job later).
