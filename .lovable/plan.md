## 1. Persistent sidebar collapse

The shadcn `SidebarProvider` already writes a `sidebar_state` cookie on toggle, but the auth layout renders with `ssr: false` and never reads that cookie back — so on refresh it always defaults to open.

Fix: mirror the theme-provider pattern.
- Read `sidebar_state` cookie (and/or `localStorage` key `yu:sidebar`) on mount in `_authenticated/route.tsx`.
- Pass it as `defaultOpen` to `SidebarProvider`. Delay first paint of the layout until read (or use a controlled `open` prop) so we don't flash open-then-collapsed.
- Keep the existing cookie write from the shadcn provider; also mirror to `localStorage` for reliability inside the preview iframe.

## 2. Onboarding flow

New route `src/routes/_authenticated/onboarding.tsx` — a 4‑step wizard shown once after signup.

Steps:
1. **Review cadence** — Every day / Every 3 days / Weekly (writes `profiles.review_cadence_days`).
2. **Email reminders** — enable toggle + hour picker + auto-detected timezone (writes `reminder_enabled`, `reminder_hour`, `timezone`).
3. **Appearance** — Light / Dark / Match system (writes `profiles.theme_preference`; ThemeProvider updated to honor `"system"`).
4. **Interests / tags** — two curated groups the user picks from, plus free-form add:
   - Personal: Personal Development, Health & Fitness, Spirituality, Relationships, Finance, Mindset
   - Professional: Business Development, Marketing, Sales, Leadership, Communication, Product, Engineering
   Selected labels are inserted into `tags` (user-scoped) so they're ready to attach to videos later.

Gating:
- Add `profiles.onboarded_at timestamptz`. In `_authenticated/route.tsx`, after auth check, fetch profile; if `onboarded_at` is null and route isn't already `/onboarding`, redirect there. Signup path (`auth.tsx`) also routes to `/onboarding` instead of `/dashboard` on new accounts.
- "Skip for now" on each step is allowed; completing the wizard sets `onboarded_at = now()`.

## 3. Tag management outside onboarding

Extend `src/routes/_authenticated/tags.tsx`:
- Add an "Add tag" input + button at the top.
- Each tag chip gets a rename (inline) and delete action (delete cascades via existing `video_tags` FK).
- Reuse the same curated suggestion lists as onboarding so users can add a recommended tag with one click if they skipped it earlier.

## 4. Theme provider update

`theme-provider.tsx` currently stores `"light" | "dark"`. Extend to `"light" | "dark" | "system"`, listen to `prefers-color-scheme` when `"system"`, and hydrate initial value from `profiles.theme_preference` (falling back to existing `localStorage`).

## Technical details

- **Migration**: add columns to `public.profiles`:
  - `onboarded_at timestamptz`
  - `theme_preference text default 'system' check (theme_preference in ('light','dark','system'))`
  No new tables; `tags` already exists.
- **Files touched**:
  - New: `src/routes/_authenticated/onboarding.tsx`, `src/lib/onboarding-tags.ts` (curated list constants).
  - Edit: `_authenticated/route.tsx` (cookie read + onboarding gate), `components/theme-provider.tsx` (system mode + profile sync), `routes/auth.tsx` (new-user redirect), `routes/_authenticated/tags.tsx` (CRUD), `routes/_authenticated/settings.tsx` (add theme preference control to match).
- **Flash prevention**: gate the layout render on a single `useEffect` that resolves both the profile row and the sidebar-cookie read before mounting `SidebarProvider`.
- No changes to review/quiz logic or existing RLS policies (tags already scoped by `user_id`).
