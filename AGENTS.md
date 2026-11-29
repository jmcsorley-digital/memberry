<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- The `videos` table is the generic learning-source table (`kind` = youtube | pdf; PDFs use `video_id` = `pdf:<uuid>` and a file in the private `sources` bucket) — keeps every child table's existing foreign keys working.
- Review scheduling uses FSRS (`src/lib/fsrs.ts`, ts-fsrs); SM-2 columns on `cards` are deprecated but kept in sync (`next_review_date`, `interval`) because other features still read them.
- User-facing text is content-neutral ("source"/"content"); internal identifiers (videos table, /videos/$id routes) keep legacy video names to avoid breaking links and foreign keys.
- Text/Markdown sources live in `videos` (kind text|markdown, video_id `text:`/`md:` prefix, content in `transcript`); limits and validation live in `src/lib/text-source.ts`, shared by browser and server so rules never drift. `source_url` is metadata only and is never fetched.
- Ask Memberry tutor reuses `agent` chat threads; pages publish structured context via `useTutorPageContext` and rules live in `src/lib/tutor-context.ts` (answer stripped before reveal, server re-validates and checks source ownership) — keeps tutoring grounded and leak-free without page capture.
- Source maintenance actions live only in `src/components/source-tools.tsx` and are click-driven. Ask Memberry only proposes actions as validated `memberry-action` blocks (`src/lib/tutor-actions.ts`); changes run only after the user approves, via fixed server functions in `src/lib/tutor-actions.functions.ts` that re-check ownership — so nothing changes without consent.
- Admin signup alerts run only after the managed auth handler succeeds, with hashed-email idempotency keys; feedback alerts run after the saved submission. Keep fixed recipients in the shared notification configuration and never add email queues or tables — preserves authenticated event handling and managed delivery.
- Admin notification recipient is read at runtime from `ADMIN_NOTIFICATION_EMAIL` via `getAdminNotificationEmail()` in `src/lib/email-templates/admin-recipient.ts` (never hardcoded); if unset, alerts log a warning and skip without breaking signup or feedback.
- Sidebar and full-page Ask Memberry reuse TutorProvider and TutorBody; keep earlier Learn chat as a linked archive and source conversations in the shared picker, without migrating scopes — preserves history and existing retrieval behavior.
- The navigation review badge counts due_at-eligible quiz and flashcard joins via the shared review-due helper and refresh event — matches the unfiltered queue without changing FSRS intake.
- Routine edits autosave through `useAutosave` with inline `SaveStatus` (no toasts); per-field saves are serialized so older requests never mark newer text saved.
- Sources get one broad category (fixed list in `src/lib/classification.ts`) plus specific topic tags; `video_tags.source` and `videos.category_source` mark AI vs manual so reclassifying replaces only AI-managed assignments.
- Learning Map categories and topics are read live from Library classification (`videos.category` + tags) via `src/lib/learning-map-tree.ts`; AI only adds concepts (`map_skills.tag_id`) and never changes classification, so the map and the Library can't drift apart.
- Signed-in list pages read through TanStack Query `useQuery` (keys under dashboard/library/collection/review-due-count), not route loaders, because the session is browser-only; existing window events (`yu:refresh`, `memberry:library-changed`) invalidate them via `useStudyCacheSync`, and sign-out clears the cache.
- Privacy Policy and Terms live at /privacy and /terms; `src/lib/legal/config.ts` holds versions, effective date and one POLICIES_PUBLISHED switch that gates indexing, sitemap, footer links and the signup agreement — so publication is a single reviewed change. Accepted versions are recorded on profiles via signup metadata.
- Policy acceptance gate: signed-in users whose profile lacks the current TERMS_VERSION/PRIVACY_VERSION or eligibility_confirmed_at are sent to /accept-terms (with a delete-account path); bump versions in src/lib/legal/config.ts to require re-acceptance.
- Review mascot reactions come only from `reviewReaction` in `src/lib/review-reaction.ts` (local image swaps, no AI); focus mode is a session flag in `src/lib/focus-mode.ts` read by the signed-in layout — keeps feedback deterministic and layout hiding in one place.
- Categories are per-user rows in `categories` (starter list seeded on signup); `videos.category` keeps the label text as the link and topic home is `tags.category_id`. Read labels via `loadCategoryLabels`, and route rename/delete/merge only through `src/lib/taxonomy.functions.ts` so Library, classification and Learning Map stay in sync without deleting sources.
- Teach lives in `teach_sections` (cached per source + `contentVersion`, created only on explicit start) and `teach_attempts` (one open draft per section; submitted rows keep feedback history); pure rules in `src/lib/teach.ts`, AI in `src/lib/teach.functions.ts`, both cascading from `videos` — keeps Teach separate from FSRS/quiz data and deletions automatic.
- Every AI endpoint (server functions and `/api/chat`) enforces auth, ownership, shared input caps (`src/lib/ai-limits.ts`), and per-user rate limits (`src/lib/ai-rate-limit.server.ts` -> `public.consume_ai_quota` on RLS-locked `public.ai_usage`, returning 429) before calling the AI gateway — prevents abuse once the repo is public.
