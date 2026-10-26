# Automatic Study Pack when adding a source

When someone pastes a YouTube link or uploads a PDF, Memberry builds everything for them in one go: quiz, tags, summary, flashcards and workbook. No extra buttons to press afterwards.

## What you'll see
- After you submit, a checklist window opens: "Reading content", "Writing quiz", "Tagging", "Summarizing", "Making flashcards", "Building workbook". Each line ticks off live, with a short detail ("12 questions ready").
- As soon as each piece is ready, its launch button lights up inside the window: **Start quiz**, **Read summary**, **Open flashcards**, **Open workbook**, plus **Go to source page**. You can jump in early while the rest keeps going.
- If one step fails (for example flashcards), the others still finish. That line shows "Try again" just for that step.
- If YouTube captions can't be found, the window asks you to paste the transcript, the same way it does today, then carries on.
- On the source page, the summary is already there (saved, not regenerated each visit). The "Summarize" button becomes "Regenerate summary". Flashcards and workbook buttons become "Open" when they exist already.
- Nothing is pushed into Review automatically. New items flow in through your daily new-card allowance, and "Add all to review" still works.
- Same experience from the dashboard, library, topbar "Add source" button and the Chrome extension capture.

## Order of work
1. Reading content (must finish first).
2. Quiz questions, then tags (as today).
3. Summary, flashcards and workbook run side by side after the content is read.
4. Search indexing and Learning Map refresh continue quietly in the background.

## Technical details
- Migration: add `summary text` and `summary_generated_at timestamptz` to `videos`. `summarizeTranscript` saves its result there; source page reads it.
- Make summary/flashcards/workbook generation idempotent: if a deck/workbook/summary already exists for the source, return it instead of creating a duplicate (prevents double runs on retry).
- `AddVideoFlow` becomes a pipeline driver rendering a `StudyPackDialog` (shadcn Dialog) with per-step status and launch links (`/videos/$id`, `/flashcards/$deckId`, `/workbook/$videoId`). Steps 3 run with `Promise.allSettled`; each has its own retry.
- Closing the dialog early is fine: remaining steps keep running while the page is open; the source page shows "Still preparing..." for missing pieces and offers the manual buttons as a fallback.
- `generation-progress.tsx` extended with an optional action slot per step.
- Small test: pipeline continues and reports partial success when one step rejects.
