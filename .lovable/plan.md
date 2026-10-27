# Pre-made affirmations for every account

Today only 1 of 7 accounts has any affirmations. Everyone else sees an empty page until they press "Add starter pack".

## What changes
- **New sign-ups** get the 12 starter affirmations automatically when their account is created. There are two each for Growth, Discipline, Confidence, Calm, Abundance and General.
- **Existing accounts with no affirmations** (6 today) get the same 12 starter affirmations once.
- **The account that already has affirmations** is left alone, so nothing gets duplicated.
- The "Add starter pack" button stays as a fallback for anyone who deletes them all.

## Technical details
- One migration:
  - Add a `default_affirmations()` SQL function returning the same 12 texts and themes as `STARTER_AFFIRMATIONS` in `src/lib/mindset.ts`, saved with `source = 'starter'`.
  - Backfill those rows for profiles that have no affirmations.
  - Extend `handle_new_user_profile` to insert them inside its own protected block, the same way categories are seeded, so a failure here can never block sign-up.
- Add a comment in `mindset.ts` noting that the database list must match it.
- Verify: query that every profile has affirmations, then sign up a test account to confirm it gets 12, and delete the test account.
