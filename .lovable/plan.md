# Delete account

## What users get
- A "Delete account" section at the bottom of Settings, with a clear warning about what will be removed.
- A confirmation dialog: the user types `DELETE` to enable the button, so it can't be done by accident.
- On success: they're signed out, sent to the homepage, and shown "Your account has been deleted."
- If something fails, nothing is half-removed silently; they see an error and can retry.

## What gets removed
Everything they own: sources (videos, PDFs, text), uploaded PDF files, quizzes, flashcards, workbooks and answers, review history, tags, Learning Map, Ask Memberry chats, affirmations, Motivation Vault clips, feedback, and their profile/preferences.

## Technical details
- New authenticated server function `deleteMyAccount` (in `src/lib/account.functions.ts`, `requireSupabaseAuth`). It uses the caller's own user id only — never an id from the request.
- Steps, in order:
  1. List and remove the user's files in the private `sources` storage bucket (paths from their `videos.storage_path`, plus their folder prefix).
  2. Explicitly delete rows in tables without a cascade from the auth user: `affirmations`, `motivation_clips`, `tags` (cascades to `video_tags`, `map_domain_tags`).
  3. Delete the auth user via the admin client (loaded inside the handler); all other tables cascade from `auth.users`.
- Client: call function, clear the query cache, `supabase.auth.signOut()`, navigate to `/` with a toast.
- Small unit test for the confirmation rule (button enabled only when the typed text is exactly `DELETE`).
- Verify end-to-end with a throwaway test account: create content, delete account, confirm no rows remain for that user id.
