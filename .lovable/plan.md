## Goal
Make the video list and quiz detail page feel more visual by using each video's YouTube ID to show its thumbnail on the dashboard and an embedded player on the quiz page.

## Changes

### 1. `src/routes/_authenticated/dashboard.tsx`
- For each video card, render the YouTube thumbnail using `https://img.youtube.com/vi/{video_id}/hqdefault.jpg` (falling back to `mqdefault.jpg` on error).
- Layout: 16:9 thumbnail on top (or left on wider cards) with a subtle play-icon overlay, title/channel/date/tags below. The overlay + `pointer-events-none` on the image makes it clearly non-playable from the dashboard — clicking the card still navigates to the detail page as it does today.
- Keep the existing "Generate quiz" / delete / captured-awaiting-quiz states intact; just restructure the card markup around the new thumbnail.

### 2. `src/routes/_authenticated/videos.$id.tsx`
- Above the questions section, render a real embedded YouTube player using an `<iframe>` pointed at `https://www.youtube.com/embed/{video_id}` inside a responsive 16:9 wrapper (`aspect-video`, rounded, `overflow-hidden`).
- Keep the existing "Open on YouTube" link, title, channel, tags, and delete button; the player sits between the header and the questions list.

### 3. Small helper
- Add a tiny helper (either co-located or in `src/lib/sm2.ts` alongside the existing YouTube URL utilities) to build thumbnail and embed URLs from a stored `video_id`, so both routes use the same source of truth.

## Out of scope
- No schema changes — we already store `video_id` on `videos`.
- No autoplay, no custom player controls, no changes to the quiz/review logic.
- No changes to the landing page or extension.
