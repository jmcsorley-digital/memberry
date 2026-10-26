# Rebrand to Memberry and make the app work for any kind of content

## Goal
Rename YouTube University to **Memberry** and make it feel like a study tool for anything you learn from (videos, PDFs and more later), with more polished visuals so it's ready to share for free. No AI usage limits for now.

## 1. Name and brand
- Change every "YouTube University" to "Memberry": sidebar, landing page, sign-in page, page titles, emails (review reminders, feedback), the Chrome extension, and the public description for AI search tools.
- New tagline: "Remember what you learn — from videos, PDFs, and more."
- Make a simple berry-style logo mark to replace the brain icon.
- Give every page its own title and share description, with an "— Memberry" suffix.

## 2. Wording that works for any content
- Dashboard: "Recent videos" becomes **"Recent content"**. The empty state becomes "Nothing here yet. Use Add source to bring in a video or PDF."
- Library: the empty state, the "Captured, awaiting quiz" label and the delete prompt now say "source" instead of "video".
- Item page: headings, buttons ("Summarize"), chat placeholders ("Ask about this source") and the tag area use neutral words. The YouTube player and PDF viewer stay as they are.
- Review, Flashcards, Workbook, Learn, Agent, Map, Tags, Progress, Onboarding and Settings: replace leftover "video" wording with "source" or "content". Where something really is YouTube-only (like the Chrome extension), keep saying YouTube.
- AI instructions: say "this source" in general and only mention "video" or "document" when that fits, so quiz questions and summaries read naturally for PDFs.
- Landing page rewrite: hero "Turn what you watch and read into knowledge you keep", three steps (Add a video or PDF, Get quizzed, Remember), a free-to-use message, and the Chrome extension shown as an optional extra.

## 3. Visual polish and consistency
- One clear visual direction: warm, friendly "berry" colors (a deep berry main color on soft cream in light mode, plum-charcoal in dark mode), plus a distinctive font pairing instead of the default system look. Both light and dark mode will be checked.
- Replace the leftover hard-coded colors (play-button overlay, orange flame, black tints) with shared theme colors so dark mode stays consistent.
- Match source cards on the Dashboard and Library: the same thumbnail or PDF cover, a small type badge (Video or PDF), and the same spacing.
- Keep page headers, empty states and loading states the same everywhere (skeletons instead of blank flashes).
- Tidy the sidebar: the new logo, consistent group labels, and a "Sources" label where it fits.

## Out of scope
- No database or route renames. Internal names like `videos` and `/videos/$id` stay as they are, so nothing breaks.
- No usage limits, billing or new content types.

## Technical details
- Keep the `videos` table, its `kind` column and the `/videos/$id` and `/workbook/$videoId` paths. Only the text shown to users changes.
- Theme tokens go in `src/styles.css` (oklch); fonts load through a `<link>` in `__root.tsx`. Add a `--streak` token for the flame.
- Strings live in route and component files, `src/lib/*.functions.ts` prompts, the email templates, `public/llms.txt`, and `extension/manifest.json` and popup. The rebuilt extension zip goes in `public/`.
- Save the name "Memberry" and the berry color direction to project memory. Add an AGENTS.md rule: "Text shown to users is content-neutral; internal identifiers keep the legacy video names."
- Check the result with Playwright screenshots of the landing page, dashboard and library in light and dark mode.
