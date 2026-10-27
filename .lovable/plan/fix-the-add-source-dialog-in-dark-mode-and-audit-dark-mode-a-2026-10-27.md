# Fix the Add source dialog in dark mode and audit dark mode across the app

## The issue in your screenshot

The Add source window keeps a fixed light cream background in dark mode, but its text switches to the light dark-mode colors. The result is near-invisible text: the "What are you learning?" title, the "Add a YouTube video" heading, the "Video link" label and the close button. The raspberry link "Have a transcript? Paste it instead" is also below readable contrast on dark backgrounds.

## Fix

- Give the Add source window the normal theme background, so it is cream in light mode and dark plum in dark mode, with readable text in both.
- Switch the raspberry links, tile icons and check marks inside the window to the theme's accent color, which is tuned for contrast in each mode.
- Leave the sign-in, password and public homepage pages alone. They intentionally keep a fixed light look in both modes and already pair light backgrounds with dark text.

## Dark-mode check across the app

I'll sign in as your account in dark mode and open every signed-in page:

- Home, Library, Review, Learning Map, Progress
- Quizzes, Flashcards, Workbooks
- Motivation, Affirmations, Settings, onboarding, Leave feedback
- A source's page, with every tab
- Ask Memberry
- The Add source window, in each of its modes and the "Building your study pack" state

On each page I'll take screenshots and run an automated contrast and labeling scan (axe), then fix anything that's unreadable or missing a label. Typical problems are text on a fixed light color, low-contrast links, and icon buttons without a name. I'll report what was fixed and anything left over.

## Technical details

- `src/components/app-topbar.tsx`: change the Add source `DialogContent` from `bg-auth-cream` to `bg-background`.
- `src/components/add-video-flow.tsx`: replace `text-auth-raspberry`, `border-auth-raspberry` and `bg-auth-raspberry` with `primary` tokens. Keep `bg-auth-blush` and `bg-auth-lavender`, which already have dark-mode values.
- Check the `auth-*` fixed colors inside signed-in pages (onboarding included) and switch any that sit next to theme text over to theme tokens.
- Audit: a Playwright script with the dark theme set, injecting axe-core and reporting `color-contrast`, `button-name`, `label` and `link-name` violations per page. Fixes use semantic tokens only.
