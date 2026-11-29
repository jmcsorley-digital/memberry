# Study pack workspace redesign

Turn the source page into a "Study pack" where every tab opens straight into the material or activity, styled like Review. No study data, generation or review scheduling changes.

## What changes for the learner

**Shared shell (all tabs)**
- Header reads "Study pack — Learn from your saved material".
- Source title (wraps), creator, source type, category and topic chips; editing tags/category and "Organize again" move behind an **Edit details** button. Chips show no remove crosses outside edit mode.
- Back link follows where you came from (Library, Quizzes, Flashcards, Workbooks, Teach), falling back to Library.
- Tabs stay in the URL; old links keep working. Floating Ask Memberry stays.

**Overview**
- "The big picture" summary in readable paragraphs, plus "Key ideas" only when the saved summary has key points.
- "Choose how to practice" cards for Quiz, Flashcards, Workbook, Teach with real counts; each jumps to its tab or Teach page.
- Small mascot panel and a **Spaced review** panel with real saved and due-now counts (quiz and flashcards labelled separately). "Review due cards" only when something is due; "All saved" instead of a redundant Add all.
- Honest partial readiness: each part shows its own status or failure.

**Quiz**
- One question at a time in the Review card style: number, progress, question type, mascot panel.
- Select, then **Check answer**; feedback, correct answer and saved explanation; **Next question** (no auto-advance).
- Existing sounds, mascot reactions, auto-add on first wrong answer, and add-to-review state stay as today.
- Answers survive tab switches without regrading or replaying sounds; results screen with Retry.

**Flashcards**
- The deck shows directly in the tab using the approved layered card: question, Reveal answer, Previous/Next, position. "Open flashcards" screen removed.
- Add/edit in dialogs; delete with the existing confirmation; review membership and deduplicated bulk add.
- Same records and behavior as the standalone Flashcards page.

**Workbook**
- Writing workspace shows directly: prompt outline beside a large editor (a section selector on phones). "Open workbook" screen removed.
- Existing autosave with truthful Saving/Saved/Save failed and retry; progress from saved responses only; Previous/Next and PDF export.
- Same records and behavior as the standalone Workbook page.

**Source**
- YouTube: player and private notes on the left, stored transcript on the right with search, highlighting and a no-results state. Honest message when there is no transcript.
- PDF: existing viewer and extracted text. Text/Markdown: existing safe renderer.
- "Ask about this source" opens the same Ask Memberry panel scoped to this source.

## Technical details
- Split `src/routes/_authenticated/videos.$id.tsx` (1,133 lines) into `src/components/study-pack/`: `study-pack-header.tsx`, `overview-tab.tsx`, `quiz-practice.tsx`, `source-tab.tsx`, `edit-details-dialog.tsx`.
- Extract the flashcard study UI from `flashcards.$deckId.tsx` into `src/components/flashcards/flashcard-study.tsx`, and the workbook editor from `workbook.$videoId.tsx` into `src/components/workbook/workbook-editor.tsx`. Both standalone routes and the tabs mount the same components with the same query keys, so edits match everywhere.
- Quiz attempt state is held in a context above the tabs (session only, as today), keyed by question id. It reuses `reviewReaction`, `src/lib/sound.ts`, `autoAddMissedQuestion` and `ReviewMascot`.
- Back target via an optional `from` search param (validated, fallback `library`); collection pages pass it on their links.
- Transcript search is a pure helper `src/lib/transcript-search.ts` with a small test. Timestamps are shown only if stored segments have them.
- No migrations, no new AI calls, nothing generated on render or tab change.
- Verify in the browser: Library → Study pack, all five tabs, deep link/refresh, quiz check/next/completion, flashcard reveal/edit, workbook save/reload, PDF and text sources, mobile stacking, dark mode.
