# Phase 1 — Each source becomes a clear study-pack home

Onboarding, generation, review scheduling, saved content and conversations stay unchanged. Phases 2 and 3 are not part of this work.

## What you'll see

**Dashboard**
- "Take the quiz" on "Pick up where you left off" cards becomes **"View study pack"** (same destination, same three sources). Sources without questions keep "Open source".

**Source page (same address, reorganized)**
- Top: back link, editable title, topic tags, Ask Memberry button, and a "More" (three-dot) menu.
- Back link respects origin: "Back to Library" when opened from Library, otherwise "Back to dashboard" (falls back to browser history when available).
- Section tabs: **Overview · Quiz · Flashcards · Workbook · Source**. The chosen tab is kept in the address (e.g. `?tab=quiz`) so links, refresh and Back work. Tabs are keyboard-navigable and scroll horizontally on mobile.

**Overview**
- One prominent main action: "Start the quiz" when questions exist (otherwise "Generate questions").
- "What's ready" checklist: Quiz (N questions), Summary, Flashcards (N cards), Workbook — each with its honest state and a small secondary action (Open / Create).
- The existing summary, if present.
- Review panel: "X of Y questions saved to review" plus the existing "Add all to review" action, with one sentence explaining that saved items come back on your review schedule, while the quiz here is just practice.

**Quiz** — the existing questions, "Save to Remember" switches, hints, Ask Memberry per question, and the suggest-a-question card, unchanged.

**Flashcards** — card count and "Open flashcards" to the existing deck page, or "Make flashcards" if none exist yet.

**Workbook** — whether one exists and "Open workbook" to the existing page, or a note that it will be created when opened (current behavior).

**Source** — the existing video player / PDF viewer / text view, your notes editor, and the source chat panel.

**More menu** — Regenerate summary, Regenerate questions (with confirmation), Delete source (with confirmation dialog replacing the browser prompt).

## Honest states
Each section shows Loading, Ready, Not generated yet, or Couldn't load / failed. Memberry doesn't currently save "this generation failed" for a source, so "failed" appears only when loading fails or when an action you start on this page fails (with Retry). Nothing auto-generates when a tab opens, and no "still processing" claims are made. Flagged for later: saving generation status per source would allow showing earlier background failures.

## Verification
Playwright on desktop and mobile: dashboard link, tab switching and `?tab=` links, back link from Library vs dashboard, quiz switches, flashcards/workbook links, source viewing, notes editing, Ask Memberry, More-menu confirmations, and empty/loading states. Existing tests rerun.

## Technical details
- `dashboard.tsx`: button label only.
- `videos.$id.tsx`: add `validateSearch` for `tab` and optional `from` ("library"); split render into small local section components reusing existing state/handlers; use shadcn `Tabs` and `DropdownMenu` + `AlertDialog`. Load workbook existence (`workbooks` by `video_id`) and deck card count alongside existing queries; track per-query error flags.
- `library.tsx`: pass `search={{ from: "library" }}` on source links. Other links unchanged (tab defaults to overview).
- No database, server function, generation or FSRS changes.
