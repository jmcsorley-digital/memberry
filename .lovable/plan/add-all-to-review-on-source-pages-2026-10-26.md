# "Add all to review" on source pages

## What you'll see
- A new **"Add all to review"** button on each source page (videos and PDFs), next to "Make flashcards" and "Summarize transcript".
- One click adds every quiz question from that source to your review list. If the source has a flashcard deck, those cards are added too. This doesn't use up your daily new-card allowance.
- The button shows how many items aren't in review yet, e.g. "Add all to review (12)". When everything is already in review it changes to a greyed-out "All in review".
- The "Save to Remember" switches on each question turn on right away. A short message confirms how many were added.
- A matching **"Add all to review"** button on each flashcard deck page.

## Technical details
- Reuse `replenish(supabase, userId, perDay, { all: true, sourceId })` from `src/lib/review-intake.ts`. It already filters questions by `video_id` and flashcards by `flashcard_decks.video_id`, and skips items that already have a card.
- `videos.$id.tsx`: count the remaining items using `loadCandidates(supabase, userId, id)`. After adding, reload the existing `remembered` map so the switches update.
- `flashcards.$deckId.tsx`: add a deck-scoped option (`deckId`) to `loadCandidates`/`replenish` for decks with no source. Then refresh the deck's card status.
- No database changes. Add a unit test confirming that `pickIntake` with `limit = candidates.length` returns every candidate.
