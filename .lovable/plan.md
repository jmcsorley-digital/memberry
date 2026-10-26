# Memberry cozy study workspace refresh

Apply the brief's warm visual system app-wide and rebuild the dashboard. All features, routes, auth, data, and integrations stay as they are. The brief is a style guide: features it doesn't mention (Motivation, Affirmations, Learn, Agent, Flashcards, Workbooks, the Chrome extension) are kept and restyled, not removed.

## 1. Visual system (all pages)
- Colors updated to the brief: cream page #FFFAF2, sidebar #FAF4EB, cards #FFFDFA, plum text #30163B, muted #817487, raspberry action #C40B61 with white text, blush selection #FCE5EF, lavender hero #F1E3F8, borders #EADFD7. Dark mode gets matching plum versions.
- Font switched to Plus Jakarta Sans with bold headings.
- Cards rounded to about 20px, buttons about 12px, soft shadows.

## 2. Navigation
- Sidebar about 230px. Main group: Home (dashboard), Library, Review, Learning Map, Progress.
- "More tools" group (collapsible): Learn, Agent, Flashcards, Tags, Motivation, Affirmations, Chrome extension, Leave feedback, Settings.
- Active item gets the blush background. Collapses into a drawer on small screens.
- Slim top bar: library search (jumps to Library filtered by your text), Add source, notifications, profile menu.

## 3. Dashboard
1. Heading "A little progress, every day." and "Let's make what you learn stick."
2. Lavender hero: "YOUR NEXT STEP", "Ready to make it stick, {first name}?" (just "Ready to make it stick?" if there's no name), the real number of reviews due, and a Start review button. The study mascot sits on the right, scaled to fit, with soft lavender shapes drawn behind it. No time estimate, since there's no data to back one. When nothing is due, it shows a "You're all caught up" message and a button to add a source or browse the library.
3. Progress strip with three parts, each using its mascot icon:
   - Streak: current streak and dots for this week's days, taken from real review history.
   - Weekly goal: review days done this week compared with the target your review cadence implies, plus a progress bar.
   - Concepts learned: count of cards marked mastered (from the review scheduler), clearly labeled. Shows an honest empty state when the count is zero.
4. "Pick up where you left off" with a View library link: up to 3 recent sources. Real thumbnails sit in 16:9 boxes and are never recolored or stretched. PDFs show a neutral document tile. Titles are clamped to 2 lines, followed by the channel or "Document", and a Continue button that opens the source.
5. "Something new to learn?" box: paste a video link and press Add, which opens the existing add flow already filled in, or tap Upload PDF. Only YouTube and PDF are mentioned.
- The daily affirmation stays as a small line under the heading.

## 4. Assets
The four uploaded images (study hero, streak fire, weekly goal, concepts learned) go onto the CDN with transparency kept. They're marked decorative for screen readers.

## 5. Quality
Mobile: the hero stacks and the mascot shrinks, progress sections and cards stack, and nothing scrolls sideways. Focus rings are visible and tap targets are at least 44px. Loading, empty, and zero-review states are kept. I'll check desktop and mobile while signed in, covering review, navigation, search, and import.

## Technical details
- Tokens are set in `src/styles.css` (converted to oklch). The font link goes in `__root.tsx`, and the brand memory gets updated.
- `AddVideoFlow` gets an optional `initialUrl` prop, and the top bar's add dialog opens via a `yu:add-source` window event that carries the URL or a PDF mode.
- Search navigates to `/library?q=` (a search param is added to Library if it's missing).
- Week activity comes from `reviews.created_at` for the current week. Mastered means FSRS state = Review with stability ≥ 21 days.
