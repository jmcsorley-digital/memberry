## Goal
When automatic transcript fetching fails, let the user paste the transcript manually and continue the quiz generation flow.

## Changes

### 1. `src/lib/quiz.functions.ts`
- Change `startGeneration` to catch transcript-fetch errors instead of throwing. On failure, still upsert the `videos` row (with empty transcript + best-effort title from URL) and return `{ videoId, transcriptStatus: "failed", errorMessage }` alongside the normal success shape.
- Add a new server fn `submitManualTranscript({ videoId, transcript })` that validates the caller owns the video, saves the transcript, and returns `{ videoId }` so the client can then call `generateQuestions` + `generateTags` as it does today.

### 2. `src/routes/_authenticated/dashboard.tsx`
- Track a new progress state `transcript: "failed"` in addition to pending/running/done.
- When `startGeneration` returns a failed transcript:
  - Mark the transcript step as failed in `GenerationProgress` with the error message.
  - Reveal a "Paste transcript manually" panel: a textarea + Continue / Cancel buttons.
  - On Continue: call `submitManualTranscript`, then resume the existing pipeline (`generateQuestions` → `generateTags` → navigate to `/videos/$id`).
- Keep the current auto-flow untouched on the happy path.

### 3. `src/components/generation-progress.tsx`
- Allow steps to render a short error/help message under the label when status is `error` (already partially supported — confirm it displays the message passed in).

## Non-goals
- No schema changes.
- No changes to review flow, tagging logic, or AI prompts.
- No retry of the automatic fetcher — manual paste is the single fallback path.
