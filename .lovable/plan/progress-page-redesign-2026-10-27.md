# Progress page redesign

Rebuild the Progress page to match the mockup, using only real review, card and Library data. No new tables, no AI calls, no changes to grading or scheduling.

## What the user will see

- Heading "See how your learning is sticking." with subtitle, and a 7 days / 30 days / All time switch (default 30 days). A note under it says it affects Recall success, Review attempts and the activity totals; Active cards and Upcoming reviews are labelled "Current total" / current schedule.
- Three metric cards:
  - **Recall success** — the current number is observed (share of rated reviews marked recalled), so it is relabelled and shows "X of Y rated reviews recalled". Info tooltip explains it is past answers, not a memory prediction. Shows "Not enough data yet" when there are no reviews in range.
  - **Review attempts** — count of recorded card answers in range ("Card answers recorded", not sessions or unique cards).
  - **Active cards** — all quiz and flashcard review items currently in the collection.
- **Your activity** calendar: 12 weeks by default, "Full year" option; real dates, Monday-aligned weeks, month and weekday labels, Less/More legend. Hover and keyboard focus show "Oct 26 · 3 review attempts"; a screen-reader table lists the same days. Counts only saved review answers. Days use the profile timezone (browser timezone as fallback).
- **Upcoming reviews**: "N due now" with overdue vs due-today split and Start review button, using the same rule as the sidebar badge. Bar forecast for next 7 days (toggle to 30), labelled "after today", with numbers on bars, note that the schedule changes after reviews, and an empty message when nothing is scheduled.
- **Where your learning stands**: Categories / Topics / Sources tabs (default Categories), each row with color dot, name, "X of Y cards" mastered, bar + percent, a text state (Not practiced yet / Building recall / Mastered), and a link (filtered Review or source page). First 6 rows, then View all. "How mastery is measured" tooltip; topics note that a card can belong to several topics. Link to Learning Map.
- **A useful next step**: picks the topic (or category/source) with the most cards due now, e.g. "Revisit Client Acquisition — 4 cards are ready", button opens Review filtered to it. If nothing is due, suggests Library or Learning Map.
- The target retention slider stays, moved to the bottom as a small settings panel so nothing is lost.

## Technical details

- New `src/lib/progress-stats.ts` (pure, tested): timezone day keys, range filtering, recall stats, calendar grid build, due split (overdue/today) and forecast, grouped mastery with per-group card dedupe, next-step pick.
- Mastery reuses the existing `isMastered(fsrs_state, interval)` used by Review (replacing the page's ad-hoc stability >= 21 rule); "practiced" = card has at least one review.
- Cards query expanded to include flashcards (via decks → source) so totals match Review; due-now uses the shared `review-due` helper rules.
- Categories/topics come from `videos.category` and `video_tags` → `tags`, same as Library/Learning Map.
- Review route `validateSearch` extended with `category` and `source` params (alongside existing `tag`) so links open pre-filtered.
- Data read through `useQuery` per project convention.
- Tests in `src/lib/progress-stats.test.ts`: range cutoffs, zero-denominator state, timezone midnight boundary, overdue vs today split, no double-counting in forecast, overlapping-topic dedupe, next-step fallback.
- Browser check desktop and mobile, light and dark, plus all links.
