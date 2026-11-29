# Prepare Memberry for a public open-source repo

No visible changes for users, except a friendly "slow down" message if someone hits the new AI limits.

## 1. License and project files
- `LICENSE` with the full AGPL-3.0 text (fetched verbatim from gnu.org), copyright "2026 Joshua McSorley"; `"license": "AGPL-3.0-only"` in package.json.
- New: `CONTRIBUTING.md` (local setup with your own backend project, migrations, `.env.example`, extension loading with its own `extension/config.js`, DCO sign-off, PR rules, AGPL contributions), `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1, open@memberry.co), `SECURITY.md` (security@memberry.co, 7-day response, anon key note), `TRADEMARK.md`, `.github` bug/feature issue templates and PR checklist.
- Rewrite `README.md` (features, memberry.co, run locally, license, trademark, donation-based support, contacts); move the old spec to `docs/original-spec.md`.

## 2. Environment files
- Add `.env.example` with every variable the app and server read (public backend URL/key/ID, service role key, AI gateway key, Supadata key, email keys, ADMIN_NOTIFICATION_EMAIL), placeholders only. Keep `.env`.
- Scan the whole repo (including `extension/`) for hardcoded secret keys; report any found for you to rotate.

## 3. Admin email
- `admin-recipient.ts` reads `ADMIN_NOTIFICATION_EMAIL`; if missing, log a warning and skip the alert (signup and feedback continue).
- Add the secret set to your current address, so alerts keep arriving.
- Tests use `admin@example.com` via the environment.
- Replace or remove every other personal/third-party address in tracked files (e.g. legal config, auth pages, email templates) with open@memberry.co or security@memberry.co. Note: this changes the contact shown on the Privacy/Terms pages if it currently differs — I'll flag it in the report.

## 4. Protect AI features
Endpoints to cover (found so far): `api/chat` (Ask Memberry / Learn), quiz + question generation, summary, flashcards, workbook, Teach sections/feedback, learning-map concepts, motivation and affirmation generation, tutor actions, classification/tags, plus the extension's quiz trigger.
- Confirm each requires sign-in (401 before any AI call) and checks ownership of every source/thread/section ID.
- New `ai_usage` table (RLS on, no client grants) and a shared server helper: 30 generations/hour, 200/day per user, checked before each AI call. Over the limit returns 429 with "You've hit the hourly AI limit — try again in a bit." shown in the existing error spots (toasts/inline errors/chat notice).
- Shared input caps: source text sent to models, PDF text, chat message length and history (truncate long sources to a fixed budget for prompts; reject oversized chat messages).
- Confirm AI/Supadata/email keys are read only on the server.
- Add tests for the limit numbers and input caps.

## 5. Final checks
- Query the database: RLS on for every public table, no cross-user policies, anon grants minimal; fix any gaps by migration.
- Confirm admin-only paths check on the server.
- Final repo-wide email search; no history rewrite, key rotation or visibility change.

## Deliverable
A short report: every file added/changed, every AI endpoint with its protection, and anything I couldn't do.

## Technical notes
- Rate-limit helper `src/lib/ai-rate-limit.server.ts` using the admin client inside handlers, atomic insert-and-count via a security-definer SQL function.
- Starter-content AI generations count toward the limit; regeneration buttons too.
