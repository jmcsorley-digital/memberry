## Goal
Let users delete a video and every associated record (questions, cards, reviews, tag links).

## Context
The tables have no FK cascade rules, so a video delete has to remove its children explicitly, in dependency order.

## Changes

### 1. `src/lib/quiz.functions.ts`
Add `deleteVideo({ video_id })` server fn (auth-gated):
- Verify caller owns the video.
- Delete in order: `reviews` (via `card_id IN questions of video`), `cards` (same), `video_tags` (by `video_id`), `questions` (by `video_id`), `videos` (by id).
- Do NOT touch `tags` rows — a tag may be shared by other videos.
- Return `{ ok: true }`.

### 2. `src/routes/_authenticated/dashboard.tsx`
- Add a trash-icon button on each video row.
- Click → `confirm("Delete this video and all its questions/cards?")` → call `deleteVideo` → `refresh()` + toast.
- Stop event propagation so clicking the button doesn't navigate into the video.

### 3. `src/routes/_authenticated/videos.$id.tsx`
- Add a "Delete video" button in the header area.
- On confirm, call `deleteVideo` then `navigate({ to: "/dashboard" })` with a success toast.

## Non-goals
- No schema/FK changes (kept minimal per request).
- No bulk-delete UI.
- No cleanup of orphan tag rows.
