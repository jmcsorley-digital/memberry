# Motivation redesign

Rebuild `/motivation` to match your mockup and the redesigned Affirmations page. You'll read one reminder at a time, can save it to favorites, and move on with **Next reminder**. Motivation and Affirmations stay as separate collections.

## What you'll see
- **Header:** "A little spark. A fresh start." with "A few words to help you take the next step." and a **Your favorites** button showing your real saved count.
- **Main card:** blush/lavender background, an optional theme tag, a quote mark and large reminder text. Under the text are a "From your saved reminders" or "Inspired by <source>" line and an optional **View source** link. The reading mascot appears on wide screens and is hidden on phones.
- **Card buttons:** **Save to favorites** and **Next reminder**. A ⋯ menu in the corner has **Edit** and **Delete**; Delete asks you to confirm first.
- **Below the card:** "Keep what moves you." with **Write your own** and **From a source**.
- **Removed:** the always-visible clip form, video players, thumbnails and the grid.
- **Empty page:** a friendly message with the two create actions.
- **Saved clip with no takeaway:** shows "Add a takeaway" and opens the edit dialog. No quote is ever made up.
- **Favorites drawer:** lists your saved reminders. Selecting one shows it in the card, and you can unfavorite from there. It has its own empty state.
- **Write your own:** reminder text (required), optional theme, optional source link, an unchecked "Also save to favorites" box, and **Cancel** / **Save reminder**. Your text stays if saving fails, and double submits are blocked. After saving, the new reminder is shown.
- **From a source:** pick a Library source with search, then press **Create reminders**. You get up to 3 short, action-oriented suggestions, each editable with a checkbox. Only the ones you check are saved, labeled "Inspired by" the source and linked to its study pack. Nothing is generated just by opening the dialog or choosing a source.
- **Browsing:** Next and the arrow keys never repeat the same reminder twice in a row and make no AI calls. Browsing is silent. The favorite sound plays only after a successful save to favorites, and only if sound effects are on.
- **Motion and keyboard:** respects reduced-motion settings, and the dialogs use the same accessible components as Affirmations.

## Existing content
There are currently 0 saved clips. Any existing clip keeps its ID, favorite flag, title, tags, creator and original link, and its takeaway becomes its reminder text. Nothing gets deleted, scraped or auto-generated.

## Technical details
- Additive migration on `motivation_clips`:
  - Add nullable `video_id uuid` referencing `videos(id)` with `ON DELETE SET NULL`.
  - Set `url` to default `''`.
  - Set `platform` to default `'note'`.
  - Existing RLS/owner policy is unchanged.
- New `src/lib/motivation.functions.ts`. Its authenticated `generateMotivationFromSource` reuses the existing affirmation generation pattern and AI Gateway call with a motivation-specific prompt, verifies you own the source, and returns at most 3 drafts. Saving is a plain insert by the owner.
- New `src/components/motivation/motivation-dialogs.tsx` for the favorites sheet, write/edit dialog and from-source dialog, modeled on the affirmation dialogs.
- Rewrite `src/routes/_authenticated/motivation.tsx`. It loads data through TanStack Query, uses `nextIndex` to avoid repeats, and handles the external link with `target=_blank rel="noopener noreferrer"` or an internal `/videos/$id` link.
- Pure helpers for reminder text and the source link, with small tests.
- Verify with Playwright: creating a reminder, browsing, favoriting/unfavoriting, edit/delete, the source link, selective saving from a source, and the mobile layout.
