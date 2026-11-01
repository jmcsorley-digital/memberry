# Teach (text-only) — Version 1

A new Study activity where you explain a source's ideas in your own words and get grounded, supportive feedback. No voice, no scores, no changes to reviews.

## What you'll see
- **Sidebar:** "Teach" under Study, right after Quizzes.
- **Source page:** a quiet "Teach this source" link in the study pack area.
- **/teach collection:** "Make it stick by explaining it." Same look, search, category/topic filters and Grid/List as Quizzes/Flashcards/Workbooks. Cards show title, category, section count (once created) and Start / Continue teaching. Resume panel only when real saved progress exists. Sources without usable text show as unavailable.
- **/teach/$sourceId session:** source title + back link, section outline (practiced / current / not yet), one prompt at a time, large text area with the helper line, autosave status, "Get feedback", Previous/Next. Optional "Hint" and "View source" (passages with timestamps/pages), hidden until asked; their use is recorded quietly.
- **Feedback:** three parts — explained well, what to revisit (with real source references), one follow-up question. Revise & resubmit or continue; earlier attempts stay visible.
- **Progress:** "X of Y sections practiced" (practiced = submitted + feedback returned; drafts shown separately). Completion summary lists sections and points to revisit; any section can be reopened.

## Rules
- Sections (3–5 by length, concept-based, one prompt each) are created once, only when you press Start, in a single AI request; reused afterwards, keyed to the source's content version.
- One bounded AI request per explicit "Get feedback", using only that section's linked passages; no AI while typing, no background grading.
- Feedback judges meaning, not wording, grammar or length; separates "contradicts the source" from "the source doesn't say"; treats source and answer text as content, never instructions; citations only from the stored passages.
- No numeric scores, pass/fail, or mastery claims. Does not touch flashcards, quizzes, Progress metrics or review scheduling.
- Input limit (~4,000 chars), duplicate-click protection, text preserved on errors/retries.

## Technical details
- Migration: `teach_sections` (user_id, video_id → videos ON DELETE CASCADE, position, title, prompt, hint, passages jsonb [{text, start_seconds?, page?}], content_version) and `teach_attempts` (section_id cascade, user_id, draft text, submitted answer, feedback jsonb, used_hint, used_source, status draft|submitted, timestamps). RLS owner-only + grants. Cascades cover source deletion; add to account deletion cleanup if not cascading via videos.
- `src/lib/teach.ts`: pure helpers (section count by length, passage selection, progress counting, feedback/output validation, citation filtering against stored passages) + tests.
- `src/lib/teach.functions.ts`: `startTeaching` (ownership check, idempotent by source + content version), `saveTeachDraft`, `submitTeachExplanation` (feedback via existing AI gateway, structured output), all with `requireSupabaseAuth`.
- Routes `_authenticated/teach.index.tsx`, `_authenticated/teach.$videoId.tsx`; collection reuses `study-collection` components and `useQuery` keys under `collection`; drafts via `useAutosave` + `SaveStatus`; reuse existing mascot art for empty/complete states.
- Sidebar entry and source-page link; Ask Memberry page context for Teach (answer text not sent).
- Verify: generation + reuse, draft save/resume, feedback references, retry after failure, ownership, deletion, mobile layout via Playwright.
