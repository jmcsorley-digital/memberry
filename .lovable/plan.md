# Fresh, varied reviews that actually cycle

## Goals
1. Stop the "same 2 cards forever" loop. Your library material should rotate into review on its own.
2. Tell you when there's nothing to review, and suggest what to add.
3. Make reviews more varied than one multiple-choice question.

## 1. Auto-cycling your library into review
- **Daily new-card allowance**: each day, up to N new items (default 10, set in Settings, range 0–50) from your quizzes and flashcards join the review list. You won't need to "Save to Remember" each one.
- **Pick order**: least-recently added sources first, spread across sources and tags so one source doesn't dominate.
- **"Add all from this source"** button on each source page and flashcard deck, plus "Remove from review" on any card.
- **Mastered cards**: once a card has been remembered many times and its next review is more than 6 months out, it shows a "Mastered" badge. It still comes back now and then (rarely), so you keep it.
- **Fix old cards**: cards made before the new review system get moved over properly, so they stop coming back too soon.

## 2. When there's nothing due
- The Review page empty state shows: what's coming up next and when, how many library items aren't in review yet, plus buttons for "Start a bonus round" (practice without changing schedules), "Add 10 new cards now" and "Add new content".
- Reminder emails: if nothing is due but you still have unreviewed library items, send a light nudge instead ("Nothing due today. Add 10 fresh cards?"). If the library is fully covered, the nudge suggests adding a new source. These go out at most once a week, so they don't feel spammy.
- Due-count emails only count cards the Review page will actually show, so the numbers match.

## 3. More engaging review formats
The same card can be shown in different ways. The format changes with how well you know it:
- **New/shaky cards**: multiple choice (as today) or a flip flashcard.
- **Getting familiar**: **true/false** (built from the answer and the distractors you already have) and **fill in the blank** (a key word is hidden from the answer).
- **Well known**: **type your answer**, with lenient matching (ignores typos and capitals). After you answer, you grade yourself Again/Hard/Good/Easy.
- **Mixed Quiz Round**: an optional 10-card burst mixing formats, with a score and a short recap at the end.
- A small format label on each card, and the session ends with a summary: how many reviewed, how many correct, and what's next.

## Out of scope (later)
Short clips from the original source, cloze cards, Anki export.

## Technical details
- `profiles.new_cards_per_day` (int, default 10); `cards.source_kind`-agnostic. The new-card intake runs when the review page loads (server fn `replenishQueue`: inserts `cards` rows for questions/flashcards without one, capped by today's intake counted from `cards.created_at`). The reminder cron calls the same logic.
- One-time backfill of FSRS fields for legacy rows (stability/difficulty/state from interval/ease via existing `toFsrsCard` mapping), so `due_at` is authoritative; queue and reminder both filter on `due_at <= now()` (fallback `next_review_date`).
- Fix the tag filter so it applies to flashcards too (deck → source tags).
- "Mastered" = FSRS state Review and scheduled_days ≥ 180; display only.
- Format selection is a pure function `pickFormat(card)` in `src/lib/review-formats.ts` (by stability/reps, with randomness); typed answers use normalized Levenshtein similarity. Bonus round writes no schedule changes.
- Reminder hook: add empty-queue nudge path with a weekly throttle (`profiles.last_nudge_at`) and a new email template.
- Unit tests: daily intake cap, mastered threshold, pickFormat tiers, fuzzy match, legacy backfill mapping.
