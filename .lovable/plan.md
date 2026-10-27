# 20 starter Affirmations and 20 starter Motivation reminders for everyone

## What changes
- **Affirmations:** the starter collection grows from 12 to 20. Every account gets the 8 new ones, but only ones it doesn't already have, so nothing doubles up. Anything you've edited, favorited or deleted stays as you left it.
- **Motivation:** a new set of 20 short, action-focused reminders, each with a theme such as Discipline, Focus, Courage, Consistency, Perspective, Rest or Growth.
  - Every existing account with no reminders gets all 20.
  - Accounts that already have reminders are left alone.
- **New sign-ups:** get both full sets automatically. If adding them fails, sign-up still works.
- These are original lines written for Memberry, not quotes from anyone. Starter reminders have no source link, so **View source** doesn't show for them.

## Technical details
- Migration:
  - Replace `default_affirmations()` with 20 rows: the existing 12 plus 8 new ones.
  - Add `default_motivation()` returning `(takeaway, theme)` × 20.
  - Update `handle_new_user_profile` to also seed `motivation_clips` (`platform 'starter'`, `url ''`, `tags [theme]`) inside its own protected block, only when the user has none.
  - Backfills:
    - Affirmations: insert the missing starter texts per user, matching on user and text.
    - Motivation: seed users who have zero clips.
- Update `STARTER_AFFIRMATIONS` in `src/lib/mindset.ts` to the same 20 lines, so the "Add starter pack" button matches.
- Afterward, check that every account has at least 20 affirmations and 20 reminders, and that no starter line appears twice for the same account.
