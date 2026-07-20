## Manual tag management on each video

Add UI on the video detail page (`/videos/$id`) to add and remove tags for that video, using the user's existing tags plus the ability to create new ones on the fly.

### UI changes (`src/routes/_authenticated/videos.$id.tsx`)

Replace the read-only tag badge row with an editable tag section:

- Each attached tag renders as a badge with an `×` button to detach it.
- An "Add tag" control (popover or inline combobox) shows the user's other tags not yet on this video, each clickable to attach.
- A text input inside the same control lets the user type a new label; pressing Enter or clicking "Create" creates the tag (if missing) and attaches it.

### Data operations (client-side, via `supabase` client — RLS already scopes to the user)

- Attach existing tag: `insert` into `video_tags` with `{ video_id, tag_id }`; ignore duplicate-key errors.
- Detach: `delete` from `video_tags` where `video_id` and `tag_id` match.
- Create + attach: `upsert` into `tags` with `{ user_id, label, slug: slugify(label) }` using `onConflict: "user_id,slug"`, then insert into `video_tags`. Reuses the same pattern already in `src/routes/_authenticated/tags.tsx`.

Reload the video's tag list and the "all user tags" list after each change so the picker stays in sync.

### Out of scope

- No schema changes (tables and RLS already support this).
- No changes to AI auto-tagging or the Tags page.
