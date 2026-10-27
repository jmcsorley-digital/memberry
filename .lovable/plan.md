# Library update: grid/list views, styled filters, working Manage tags

## What you'll get
- New heading "Your learning, all in one place." with subtitle "Find a source. Open your study pack. Keep making it stick." and real counts.
- Styled filter menus (Category, Topic, Format) with search inside long lists, checkmarks for selected items, counts, and a "Reset filters" link. Sort: Recently added, Oldest added, Title.
- Grid/List toggle (grid by default, remembered on this device). Switching keeps search, filters, sort and results.
- Grid cards: 3 / 2 / 1 columns, same image proportions, title, author if known, format badge, one category badge, up to two topics plus "+N", "Open study pack" button, one three-dot menu (with Delete + confirmation).
- List rows: small image, title, category/topics, same actions; stacks neatly on phones.
- Real YouTube thumbnails kept. PDFs, Markdown and text get a simple styled preview using the first lines of their existing text (no AI).
- "Due" marker only when the source actually has items due for review.
- Manage tags opens a right-side drawer with Categories and Topics tabs, search, usage counts and "New" buttons.
  - Categories (personal): create, rename, delete. The current 13 become each person's starting categories.
  - Topics: rename, delete, move to a category, merge duplicates.
  - Deleting never deletes study packs; the confirmation states how many sources are affected and what happens (sources become Uncategorized / lose that topic).
  - Inline saving / saved / error feedback.
- Loading, empty-library and no-match states; Add source stays reachable; Ask Memberry button won't cover controls.

## Technical details
- Database (additive only):
  - New `categories` table (id, user_id, label, slug, sort_order) with owner-only RLS + grants; backfill the 13 defaults for every user plus any category text already used; create defaults for new users in the signup profile trigger.
  - `videos.category_id` (nullable, FK on delete set null), backfilled from `videos.category`. Keep `videos.category` text in sync for compatibility.
  - `tags.category_id` (nullable, on delete set null) as the topic's home category.
- Classification (`src/lib/classification.ts` + server): AI still picks from the person's category names (defaults = existing list); no prompt/generation changes beyond reading the list. Manual vs AI provenance unchanged.
- Server functions (`src/lib/taxonomy.functions.ts`, requireSupabaseAuth, ownership re-checked): renameCategory, deleteCategory, createCategory, renameTopic, deleteTopic, moveTopic, mergeTopics (re-point `video_tags` with ON CONFLICT DO NOTHING, re-point `map_skills.tag_id`, delete the old tag). Category rename/delete also updates `videos.category` text.
- Learning Map tree (`src/lib/learning-map-tree.ts`) reads categories by id so renames show up in both places; invalidate library/map queries after each change.
- UI: rewrite `src/routes/_authenticated/library.tsx` into components under `src/components/library/` (filter-menu using Popover + Command, source-card, source-row, source-preview, manage-tags-sheet using Sheet + Tabs). Filter state in URL search params; page resets on filter change; view mode in localStorage via `useHydrated`.
- Tests: merge dedup, delete-category never deletes sources, filter+sort combination, view preference default.
- Verify with Playwright: both views, combined filters, sorting, persistence, opening a study pack, rename/merge/delete, mobile.
