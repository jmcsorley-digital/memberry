# Affirmations redesign: read, save, move on

## What you'll get
- **Main page** with the heading "A moment for yourself." and the subtitle "Pause. Take it in. Carry it with you."
  - One large, airy card showing a single affirmation, its theme chip, and where it came from ("From your collection", "Starter", or the source title).
  - An outlined heart ("Save to favorites" / "Saved") that changes the moment you tap it. If saving fails, it goes back and shows a short note.
  - A "Next affirmation" button that cycles through your existing affirmations with no AI and never shows the same one twice in a row. Previous/Next links sit below the card, and the left/right arrow keys work except while you're typing or a dialog is open.
  - A quiet "Your favorites" button in the corner with your real saved count.
  - Two understated links below the card: "Write your own" and "From a source".
  - The reading mascot from the existing art sits beside the card. On phones it's smaller, and the soft background shapes are hidden. Animations respect reduced motion.
  - The always-open forms, the category filter bar and the full grid of affirmations are removed.
  - If you have no affirmations yet, the card offers to add the starter pack (this already exists).
- **Favorites panel** slides in from the right with your saved affirmations, each with its theme and a heart to unsave.
  - Clicking one shows it in the main card.
  - A three-dot menu on each one has Edit wording and Delete (with confirmation). Neither appears on the main card.
  - When you have no favorites, the panel explains how to save one.
- **Write your own** dialog, matching the mockup:
  - A required text box with the hint "Start with 'I' and keep it kind and believable."
  - An optional theme picker using the existing themes.
  - An unchecked "Also save to favorites" box.
  - Cancel and "Save affirmation" buttons, with the note "Saved to your collection. Only you can see it."
  - An empty text box is blocked, and you can't save twice. When it saves, the dialog closes and the new affirmation shows in the card. If saving fails, your text stays.
- **From a source** dialog, step by step:
  1. Pick a source from a searchable list of all your sources (videos, PDFs, Markdown, text). Nothing is created yet.
  2. Click "Create affirmations". Up to three suggestions appear, labeled "Inspired by your source, not a direct quotation."
  3. Tick the ones you want, edit their wording, and optionally tick "Also save selected to favorites".
  4. Click "Save N affirmations". Each saved one stays linked to its source.
  - You get clear messages if the source has no text, creation fails, or saving fails.
  - Suggestions stay while the dialog is open, and the buttons can't be pressed twice.

## One behavior change
Right now, creating affirmations from a source saves all three straight away. To let you choose and edit first, creating will only make suggestions. Nothing is saved until you click Save. Affirmations you already have are not touched or regenerated.

## Technical details
- `src/lib/affirmations.functions.ts`:
  - Change `generateAffirmationsFromVideo` to return drafts only, using the same prompt and model with the source wording kept neutral. Keep the check that the source belongs to the user.
  - Add `saveAffirmationDrafts` (authenticated, zod: 1–3 texts, max 200 characters each, optional favorite flag). It re-checks that you own the source, then inserts with `source: "ai"` and the `video_id`.
- Split `src/routes/_authenticated/affirmations.tsx` into components under `src/components/affirmations/`: `affirmation-card`, `favorites-sheet` (Sheet), `write-own-dialog` (Dialog), and `from-source-dialog` (Dialog + Command picker).
- Load affirmations and sources with TanStack Query (`["affirmations"]`). Favoriting updates the screen first and rolls back if the save fails. Writing your own uses the existing client insert.
- Add a pure `nextIndex(len, current, rand)` to `src/lib/mindset.ts` that avoids immediate repeats, and test it.
- Reuse the `memberry-reading` mascot asset and existing tokens. Add blush/lavender surface tokens in `src/styles.css` only if they're missing.
- Verify with Playwright: browsing, favorite toggle that persists after reload, write-own with the empty-input check, from-source picking and selective saving, the favorites panel, and the phone layout.
