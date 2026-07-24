## Goal
Let users manually edit a video's title, channel, and a new personal notes field on the video detail page.

## Database
- Migration: add `notes text` column to `public.videos` (nullable). No policy changes needed — existing per-user RLS covers it.

## Video detail page (`src/routes/_authenticated/videos.$id.tsx`)
- Replace the static `<h1>` title and channel `<p>` with click-to-edit inline fields:
  - Title: click pencil icon → input; Save/Cancel; Enter to save, Esc to cancel.
  - Channel: same pattern, smaller text.
- Add a new "Your notes" section below the video player:
  - Collapsed empty state: "Add notes" button.
  - Editable `Textarea` with Save/Cancel; shows rendered plain text when not editing.
- Load `notes` in the initial `videos` select; persist changes via `supabase.from('videos').update({...}).eq('id', id)`.
- Optimistic local state update + toast on success/error; trim inputs, cap lengths (title 300, channel 200, notes 5000).

## Dashboard/library
- No structural change; they already read `title`/`channel` and will reflect updates on next load.

## Out of scope
- No AI regeneration triggered by edits. No history/versioning. No markdown rendering for notes.
