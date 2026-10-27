# Phase 2: Shared memory for Home, Library and study collections

Goal: opening Home, Library, Quizzes, Flashcards or Workbooks a second time shows the list instantly from memory instead of asking the database again, while anything you change (adding, deleting, organizing, reviewing) still shows up right away.

## What changes for users
- Returning to a page you visited in the last minute is instant, with no loading spinner.
- After the minute, the page shows the saved list immediately and quietly checks for updates.
- Adding a source, deleting, organizing, or finishing reviews updates every affected page right away.
- Signing out clears the memory so the next account never sees the previous person's data.

## Pages
1. **Home** (`dashboard.tsx`): the six reads plus profile become one cached `["dashboard"]` entry; the page reads derived values from it instead of ten separate state values. The paste-link field stays local.
2. **Library** (`library.tsx`): split into `["library","sources"]` and `["library","tags"]` entries. After organize, generate, delete or tag edits, those entries are refreshed instead of calling the old reload functions. Search/filter in the URL stay as they are.
3. **Quizzes, Workbooks, Flashcards** (`quizzes.tsx`, `workbooks.tsx`, `flashcards.index.tsx`): replace the shared `useAsyncLoad` helper in `study-collection.tsx` with a `useQuery`-based version taking a key (`["collection","quizzes"]`, etc.), keeping the same loading/error/retry screens.

## Keeping things fresh
- One small helper (`src/lib/query-invalidation.ts`) listens to the app's existing change signals (`yu:refresh`, `memberry:library-changed`) and refreshes the dashboard, library, collection and review-count entries. Mounted once in the signed-in layout.
- On sign-out (auth state change) the whole memory is cleared.

## Technical notes
- Uses `useQuery` (not route loaders with `ensureQueryData`) because these reads use the browser sign-in session, which isn't available during server rendering; this matches existing project rules about protected data. Recorded as a rule in AGENTS.md.
- Uses the Phase 1 defaults (60s fresh, 5 min memory).
- No database, review scheduling or classification logic changes.

## Verification
- Run the existing test suite.
- Playwright signed in: Home → Library → Quizzes → Home and confirm the second Home visit makes no new list requests; add/delete a tag in Library and confirm Library and Home update; confirm loading/error states still render.
