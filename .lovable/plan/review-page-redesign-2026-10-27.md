# Review page redesign

Rebuild the Review page to match the mockup, keeping all existing review data, formats (multiple choice, true/false, fill-in-the-blank, flashcards), FSRS grading, intake and undo unchanged.

## What changes for the user
- **Header:** "A little practice. A stronger memory." with subtitle and a Focus mode button.
- **Filters:** three compact dropdowns — Category, Topic, Source — replacing the tag wall. Options come from the Library's categories, topic tags and sources. Existing `?tag=` links still preselect a topic.
- **Progress bar:** "Today's review — X of N reviewed · Y remaining", with N fixed when the session starts (or when filters change) so counts stay consistent.
- **Question card:** format chip, category chip, "From: source" line, "Card X of N", question, lettered A–D options with radio states, Get a hint and Check answer. Keyboard 1–4 / Enter hints underneath, plus End session.
- **Mascot panel (right):** lavender card with the character, message, and streak; a small "Cards return when they're due" note below. On mobile it becomes a compact horizontal strip (small character + message) above the question.
- **Reactions:**
  - Idle while choosing or checking — selecting never changes the character.
  - Correct: happy character, "That's it! You're making it stick."
  - Incorrect: thoughtful character, "Not quite — let's work through it.", correct answer highlighted, existing explanation shown.
  - Flashcards (self-rated): stay idle with neutral copy ("How well did you remember it?"); existing rating buttons kept.
  - Errors (e.g. save failed): an error message, never the incorrect reaction.
  - Feedback stays until Continue/rating; resets to idle on next card or filter change.
- **Get a hint:** opens the existing Ask Memberry panel with the current question as context and asks for a hint (answer stays hidden, as today). Only the one floating launcher remains.
- **Focus mode:** hides sidebar, top bar, mascot note and decorations; keeps progress bar, question and a clear "Exit focus" button (Esc also exits).
- Empty and completed states kept, restyled to fit.

## Safeguards
- Check answer / rating buttons disable while saving; a guard ensures each card records one review and advances only after the save succeeds.
- Reduced-motion users get no crossfade or bounce; feedback announced politely to screen readers with text and icons, not color alone.

## Technical notes
- Upload the three character PNGs (from the brief's attachments) as assets; preload all three in a fixed-size container, `object-contain`, bottom-centred, crossfade by swapping opacity.
- New components under `src/components/review/` (filters, progress, question card, mascot panel); `review.tsx` keeps loading/scheduling logic, gains category/source filters on top of the existing tag filter.
- Focus mode via a shared flag the authenticated layout reads to hide sidebar/topbar.
- Pure helper for reaction state (idle/correct/incorrect/self-rated/error) with unit tests; existing tests rerun.
- Verify in the browser: correct, incorrect, flashcard, save error, next-card reset, focus mode, and mobile.
