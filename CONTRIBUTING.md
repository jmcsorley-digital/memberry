# Contributing to Memberry

Memberry turns YouTube videos, PDFs, and notes into active-recall quizzes, flashcards, workbooks, and spaced-repetition reviews so learners actually remember what they study. It is built with TanStack Start (React 19), Tailwind CSS v4, and Supabase.

## Run it locally

Contributors must **never** connect local development or tests to the production Memberry Supabase project. Always use your own Supabase project.

1. Fork and clone the repository:
   ```sh
   git clone https://github.com/<your-username>/<repo-name>.git
   cd <repo-name>
   ```
2. Install dependencies with [Bun](https://bun.sh):
   ```sh
   bun install
   ```
3. Create your own Supabase project (cloud or local Supabase CLI) and apply the SQL migrations in `supabase/migrations/` (and `drizzle/migrations/` if present) in order.
4. Copy `.env.example` to `.env` and fill in your own values (your Supabase URL, anon/publishable key, service role key, and AI/email keys as needed):
   ```sh
   cp .env.example .env
   ```
5. Start the development server:
   ```sh
   bun run dev
   ```
6. Run the test suite:
   ```sh
   bunx vitest run
   ```

## Testing the Chrome extension locally

The Chrome extension lives in `extension/`.

1. Edit `extension/config.js` to point `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `WEB_APP_URL` at **your own** Supabase project and local dev server (`http://localhost:8080`). Do not commit your personal config changes unless the PR specifically updates the extension template.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, click **Load unpacked**, and select the `extension/` folder.
3. Sign in through the extension popup using an account from your own Supabase project and test capturing a YouTube video.

## Developer Certificate of Origin (DCO)

Every commit must include a `Signed-off-by` line certifying that you have the right to submit the work under the [Developer Certificate of Origin](https://developercertificate.org):

```text
Signed-off-by: Your Name <you@example.com>
```

Git adds this automatically when you pass `-s`:

```sh
git commit -s -m "Describe your change"
```

## Pull request expectations

- Keep each pull request focused on one change.
- Explain **what** changed and **why** in the PR description.
- Include screenshots (desktop and mobile where relevant) for UI changes.
- Keep existing tests passing and add tests for new logic or rules.

## License

All contributions to Memberry are licensed under the GNU Affero General Public License v3.0 (`AGPL-3.0-only`). See [LICENSE](LICENSE) for full terms and [TRADEMARK.md](TRADEMARK.md) for name and logo usage.