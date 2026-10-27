# Privacy Policy and Terms of Use — review-ready pages

## Goal
Turn the two drafts into polished `/privacy` and `/terms` pages, add an explicit signup agreement, and verify the facts the policies rely on. Pages stay hidden from public navigation, search, and sitemap until you clear the blockers.

## 1. Policy pages (hidden drafts)
- New `/privacy` and `/terms` pages in Memberry's cream/plum/raspberry style: readable column width, section headings with an on-page contents list, contact links (privacy@memberry.co, support@memberry.co), operator "Maverick Marketer LLC, based in Southington, Connecticut".
- All editorial notes and "pending confirmation" wording removed from the page text. Unresolved sections (teen eligibility, EEA/UK legal bases and transfers) are left out of the page and tracked as blockers instead.
- Never stated: the "14 days" backup estimate, instant removal from every backup/provider log, or inactivity auto-deletion.
- Affirmations fact stated honestly: generated affirmations stay after their source is deleted (until account deletion or manual removal).
- Effective date comes from one shared setting that stays empty ("Draft — not yet in effect" banner) until publication.
- Marked `noindex`, not in sitemap, not linked from the homepage yet.

## 2. Links prepared but switched off
- One "policies published" switch controls the homepage footer links, the signup links, and the draft banner. Off for now, so nothing public changes.

## 3. Signup agreement
- Required checkbox: "I agree to the Terms of Use and acknowledge the Privacy Policy" with clickable links (open in a new tab). Signup is blocked until it is ticked.
- Store the accepted Terms version and timestamp (plus Privacy version) on the user's profile.
- Email reminders stay a separate, optional choice (already off by default in onboarding).
- No age gate yet; added only once provider rules are confirmed.
- Because links point to draft pages, the checkbox ships behind the same switch.

## 4. Verification (reported back, not published)
- AI providers (Gemini, OpenAI via the gateway), teen eligibility, logging/retention/training, hosting region, processor docs: check what project settings and Lovable docs show; label each as "documented" or "unanswered", and draft the exact question for Lovable support where needed.
- Account deletion: create a disposable account with an uploaded PDF, a text source, quiz/flashcards/workbook, reviews, embeddings, chats and affirmations; delete it; query that every table and the file storage are empty for that user. Fix any partial-failure gaps (e.g. storage cleanup failing should not leave the account half-deleted without a retry path).
- Source deletion: confirm everything tied to a source is removed and that affirmations remain.

## Deliverables in chat
Screenshots of both pages (desktop + mobile), verification results table, and a short list of publication blockers.

## Technical details
- Routes: `src/routes/privacy.tsx`, `src/routes/terms.tsx`; content in `src/lib/legal/*` with `TERMS_VERSION`, `PRIVACY_VERSION`, `EFFECTIVE_DATE`, `POLICIES_PUBLISHED=false`.
- Migration: `profiles.terms_version`, `terms_accepted_at`, `privacy_version` (owner-only RLS already on profiles); written via signup metadata in the existing profile-creation trigger, tested so signup cannot break.
- Tests: checkbox required to submit; accepted version/timestamp recorded; sitemap excludes legal routes while unpublished.
- No analytics, ads, new providers, or inactivity deletion.
