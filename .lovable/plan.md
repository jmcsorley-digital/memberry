## Goal
Add an account settings page where users pick a review cadence (daily / every 3 days / weekly) and opt into email reminders. The dashboard and review page respect the cadence, and a scheduled job sends "you have N cards due" emails on review days.

## 1. Schema — new `profiles` table
Migration creates `public.profiles` keyed by `user_id` (references `auth.users`, no FK cascade rule beyond the reference itself):
- `review_cadence_days int not null default 1` (1, 3, or 7)
- `reminder_enabled bool not null default false`
- `reminder_hour int not null default 9` (0–23, user's local hour)
- `timezone text not null default 'UTC'` (IANA, captured from the browser)
- `last_reviewed_on date` (nullable; updated when a review session grades ≥1 card)

Includes standard GRANTs, RLS with `auth.uid() = user_id` on ALL, `updated_at` trigger, and an auto-insert trigger on `auth.users` so a row exists for every new signup (plus a one-shot backfill for existing users).

## 2. Settings page — `/_authenticated/settings`
New route `src/routes/_authenticated/settings.tsx`:
- Card 1 "Review cadence": radio group — Daily, Every 3 days, Weekly. Explanatory copy that this only gates when the UI nudges you to review; SM-2 scheduling underneath is unchanged and you can always review manually.
- Card 2 "Email reminders": toggle + hour-of-day select (shown when on). Captures `Intl.DateTimeFormat().resolvedOptions().timeZone` on save.
- Load/save via `supabase.from('profiles')` (RLS covers it — no server fn needed).
- Add a "Settings" link in the header of `_authenticated/route.tsx` (or dashboard) so users can reach it.

## 3. Cadence gate on dashboard + review
- New helper in `src/lib/sm2.ts`: `nextReviewDate(last_reviewed_on, cadence_days) -> ISO date` (`null` last = today).
- `dashboard.tsx`: load the user's profile row alongside the due count. If today < `nextReviewDate`, replace the "Due for review today / Start review" card with "Next review scheduled for {date} · {N} cards will be waiting" and a smaller ghost "Review now anyway" link. Otherwise keep today's card as-is.
- `review.tsx`: on completing a review (any grade), update `profiles.last_reviewed_on = today` so the next cadence window starts from that day.

## 4. Email reminders (managed Lovable Emails)

### 4a. Prereqs (only run if not already set up)
- `email_domain--check_email_domain_status`. If no domain, surface the standard email setup dialog and stop until the user completes it.
- `email_domain--scaffold_transactional_email_templates` (idempotent).

### 4b. Template
- `src/lib/email-templates/review-reminder.tsx` with `templateData: { name?: string; dueCount: number; reviewUrl: string }` and a CTA to `/review`. Registered in `registry.ts` as `review-reminder`.

### 4c. Scheduled endpoint
- `src/routes/api/public/hooks/review-reminders.ts` (POST, apikey-verified). Runs hourly.
- For each profile with `reminder_enabled = true`, compute the user's local hour from `timezone`. Skip unless it matches `reminder_hour` in that TZ.
- Compute today (user-local) and check `today >= nextReviewDate(last_reviewed_on, cadence_days)`. Skip if not a review day.
- Count due cards for that user (`next_review_date <= today`). Skip if zero.
- Fetch email via `supabaseAdmin.auth.admin.getUserById(user_id)` (loaded inside the handler).
- `sendTemplateEmail('review-reminder', email, { templateData: {...}, idempotencyKey: `review-reminder-${user_id}-${localDate}` })`.

### 4d. Cron
- `supabase--insert` runs `select cron.schedule('review-reminders-hourly', '0 * * * *', ...)` hitting `https://project--6ce0e6ea-136a-479c-9475-c45ed0a83e5d.lovable.app/api/public/hooks/review-reminders` with the apikey header and empty body.

## 5. Out of scope
- No changes to SM-2 math or card scheduling.
- No push/SMS notifications, no per-video reminder preferences, no onboarding wizard change (setting lives only under Settings for now).
- No unsubscribe UI (Lovable Emails appends the footer automatically).

## Technical notes
- Local-time math in the cron handler uses `Intl.DateTimeFormat(tz, { hour: 'numeric', hour12: false, year, month, day })` — no extra dependency.
- Idempotency key is per-user-per-local-date, so hourly cron retries and re-runs never double-send.
- `last_reviewed_on` writes go through the browser client under RLS from the review page — no server fn.
