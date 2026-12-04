# Apply the review exclusions database change

The table `public.review_exclusions` does not exist in the database yet (checked just now), and the file `supabase/migrations/20261204120000_review_exclusions.sql` holds the change.

## Steps
1. Apply the file's SQL byte-for-byte through the migration tool. Nothing in it gets rewritten or reformatted.
2. Keep `review_exclusions` in `src/integrations/supabase/types.ts`. If the migration tool regenerates types, check that the table is still in them.
3. Leave all app code alone, including `src/lib/fsrs.ts`, `review-intake.ts` and the Review page.
4. Check the database to confirm:
   - the table and its columns exist, along with the check that exactly one of the two ids is set
   - both per-user unique indexes exist
   - all three foreign keys exist and cascade on delete
   - row-level security is on and the "own review exclusions" policy exists (auth.uid() = user_id)
   - authenticated users have SELECT, INSERT and DELETE
5. Read the newest build log entry, then commit.
