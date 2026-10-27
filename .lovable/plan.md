# Phase 2 — Quizzes vs. reviews, and clearer finish screens

Phase 1 study-pack layout, onboarding, artwork, Ask Memberry, generation and review scheduling stay unchanged. No change to when cards are added or scheduled.

## How things work today (confirmed)
- **Daily intake:** each time Review opens, Memberry automatically moves up to your daily new-card allowance (default 10, set in Settings) of not-yet-reviewed quiz questions and flashcards into your reviews, oldest sources first.
- **Quiz tab:** each question has a "Remember this" switch. Answers are not saved anywhere, so there is no stored quiz completion — only what you answered during this visit.
- **Review finish:** shows "Session complete" with reviewed / remembered counts, bonus round, and "Add 10 new cards now".
- The current quiz text ("only those enter your review queue") is inaccurate because daily intake also adds items.

## 1. Quiz vs. review language
- Quiz tab intro: "A quiz helps you practice this source. Your reviews bring saved items back over time. Memberry also adds a few new items to your reviews each day automatically."
- Each question's switch label becomes **"Add to review"** when off and **"In your reviews"** when on, with the helper line "Add this to your reviews to practice it again over time." Switch behavior unchanged.
- Overview review panel copy updated to the same wording, including the daily-intake sentence.

## 2. End of quiz
- Track which questions you've answered in this visit (and how many correct) — in memory only, no saving.
- **When every question has been answered:** a compact summary card at the end: "You got X of Y right", "Z of Y in your reviews", the existing **"Add all to review (N)"** button (hidden when nothing is left), and **"Back to study pack"** (switches to Overview). Line: "Keep these ideas fresh by adding them to your reviews."
- **Before that:** a lighter next-step panel at the end showing "X of Y answered", the in-review count, and the same two actions. No percentages, no automatic selection.

## 3. Review finish (after a real session)
- Heading "A little practice. Lasting progress."; actual number reviewed (and remembered count, already tracked). No "mastered" wording.
- Primary: **Back to dashboard**. Next scheduled review shown only when a next due card exists ("Your next card is due in …").
- Secondary: Bonus round, Add more cards (existing actions). Bonus round finish uses the same layout with "Bonus round done" note that it doesn't change your schedule.

## 4. Distinct empty states on Review (decided after daily intake runs)
- **No sources at all:** "Your study space starts with one source." → **Add source** (opens existing Add source window).
- **Sources exist, nothing in review:** "Choose what you'd like to remember." → **Browse study packs** (Library) and existing "Add 10 new cards now".
- **Cards exist, none due:** "You're caught up for now." → primary **Back to dashboard**, next due time when known; bonus round / add more as secondary.
- **Topic filter with nothing due:** "Nothing due in this topic." → **View all reviews** (clears the filter).
- Completed session: section 3.

## Verification
Playwright on desktop and mobile with keyboard: toggle a question into review and see the label change; answer all questions to see the summary; "Add all" and "Back to study pack"; complete a review session; each empty/filtered state (using test data where needed); grading still schedules. Run existing tests, plus a small test for the empty-state decision rule.

## Technical details
- `videos.$id.tsx`: `QuestionCard` gets `onAnswered(correct)` callback; parent keeps `answered: Record<id, boolean>`; new local `QuizNextStep` component reuses `addAll` / `pendingCount` / `setTab("overview")`.
- `review.tsx`: extend `loadEmptyInfo` with counts of sources (`videos`) and existing cards; pure helper `reviewEmptyState({ sources, cards, filtered, sessionDone })` in `src/lib/review-empty-state.ts` with a test. Add source via existing `yu:add-source` event.
- No database, server function, intake or FSRS changes.
