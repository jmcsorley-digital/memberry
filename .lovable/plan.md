# Daily Review Sessions (Duolingo-style)

Turn Review into a short daily session (5/10/20 cards), auto-add missed quiz questions, and make reminders promise a short session instead of the backlog.

## 1. Missed quiz questions auto-enter reviews
- On a source page Quiz tab, a wrong **first** answer calls a new authenticated server function that verifies the question belongs to the user's source, then creates a card (if none exists) through the shared `insertCards` path, immediately rated "Again" with FSRS so it is due soon. Retries are ignored.
- The question shows a small inline note "Added to your reviews" and the Remember toggle flips on; turning it off removes the card as today.
- Correct answers keep the current optional "Remember this" / "Add all".

## 2. Short daily session on /review
- Daily goal in Settings: Light (5), Regular (10, default), Intense (20).
- Each visit builds one session: recently missed cards first, then most at-risk due cards (lowest FSRS retrievability), then a few new items, round-robin across sources.
- Progress shows "x of 10", never the backlog size.
- Finish screen: "Done for today" with mascot, streak, and an optional "Keep going" for another session.
- Unreached cards stay due; FSRS scheduling is unchanged.
- New-item intake pauses while due backlog exceeds 3× the daily goal, and resumes once it drops below.
- Streak counts a day only when the daily session is completed (replaces "any review counts").
- Filters (category/topic/source) still work inside a session.

## 3. Navigation badge
- The existing review-due helper returns cards left in today's session (min of goal remaining and due), and a check once done. Same cache key and refresh event.

## 4. Reminder emails
- Copy: "Your 2-minute review is ready — 10 cards" (session size, not backlog).
- Large backlog (over 3× goal): send daily regardless of cadence; never more than one per day.
- Skip if today's session is done.
- Same hourly job and managed email sending; no new queues or tables.

## Technical details
- Migration (additive): on `profiles` add `daily_goal int default 10` (check 5/10/20), `session_done_on date`, `session_progress int default 0`, `session_day date`, `last_reminder_on date`. Existing `last_reviewed_on`/streak columns retained.
- New pure module `src/lib/review-session.ts`: `pickSession(cards, goal, now)`, `intakeAllowance(perDay, dueCount, goal)`, `sessionRemaining(profile, today)`, `shouldSendReminder(profile, backlog, today)`, `isFirstWrongAutoAdd(...)`.
- Server fn in `src/lib/review-intake.functions.ts` (`autoAddMissedQuestion`) with `requireSupabaseAuth` + ownership check, reusing `insertCards` then applying FSRS `Again` via `src/lib/fsrs.ts` so `due_at`, `next_review_date`, `interval` stay in sync.
- `replenish` uses `intakeAllowance` (both in review page and cron).
- `src/lib/review-due.ts` updated to session-remaining; `use-review-due-count` unchanged in keys/events.
- Edits: `review.tsx`, `videos.$id.tsx`, `settings.tsx`, `review-reminders.ts`, reminder email template, AGENTS.md (one-line rule).
- Vitest: auto-add on first wrong only, session size cap, picking order + source mixing, throttling when behind, email rules (copy count, daily-when-behind, one per day, skip when done).
