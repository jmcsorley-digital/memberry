Add an "Account" section to `/settings` above the existing review preferences.

## Changes

**1. Schema**
- Add `first_name TEXT` and `last_name TEXT` columns to `profiles`.

**2. Settings page (`src/routes/_authenticated/settings.tsx`)**
Add two new cards above the current cadence/reminder cards:

- **Profile card**
  - Read-only email (from `supabase.auth.getUser()`)
  - First name + last name inputs
  - "Save" button → upserts to `profiles`

- **Password card**
  - New password + confirm password inputs
  - "Update password" button → `supabase.auth.updateUser({ password })`
  - Client-side validation: min 8 chars, both fields must match
  - Toast on success/error; clear inputs after success

**3. Load/save**
- Extend the existing profile fetch to include `first_name`/`last_name`.
- Reuse the existing `profiles` upsert pattern for name saves (separate save button from the review-preferences save so each section is independent).

## Out of scope
- No email-change flow (Supabase requires a confirmation round-trip; can add later if wanted).
- No avatar upload.
- No account deletion.
