# Redesign the Add source window

Make the Add source window look and work like the mockup. How sources are imported and how study packs are built stays the same.

## What changes

**Window**
- One clean cream panel, about 680px wide on desktop, with rounded corners, a soft shadow and a dimmed background behind it. The close button stays in the top-right.
- Header: a sparkle badge, "What are you learning?" and "Bring your material. We'll help it stick."

**Choosing how to add content**
- The small tabs become three equal tiles with icons: YouTube link, Upload file, Paste text. The selected tile gets a pale blush background, a raspberry border and a checkmark.
- Arrow keys move between tiles, and screen readers announce them as tabs.
- Anything you've typed stays put when you switch tiles.

**YouTube link**
- Heading "Add a YouTube video", a "Video link" label, a link icon inside the field, and the placeholder "Paste a YouTube URL…".
- Help text: "We'll use the available transcript to create your study pack."
- A "Have a transcript? Paste it instead" link switches to Paste text and keeps the URL you entered.
- The field only turns red when there is a real error.

**Upload file**
- A small drop area with a working Browse button. It lists only the formats we already accept (PDF, Markdown, TXT) and the current size limits.
- Once a file is chosen, it shows the file name, its size, and Replace and Remove buttons.

**Paste text**
- An optional title field, a labeled text box with the placeholder from the brief, and the existing length counter and limits.
- The optional source URL field stays, shown smaller.

**Shared footer**
- A lavender strip: "Your study pack includes: Quiz · Summary · Flashcards · Workbook". All four are things we already create.
- One full-width raspberry "Build study pack →" button. It's greyed out until the selected method has valid input. While it runs it shows the real step progress and can't be clicked twice.
- The line "You can keep browsing…" is left out, because processing currently happens inside this window. After building, the existing checklist of steps with Retry and Open buttons shows as it does today.

**Safety and states**
- If something fails, your input stays and the Retry actions still work. No made-up percentages.
- If you try to close the window with a lot of pasted text, or while a build is running, you're asked to confirm first.
- On mobile, the window fills almost the full width, scrolls inside, and uses shorter tiles. Every tap target is at least 44px.

## Technical details
- Restyle `src/components/add-video-flow.tsx`. Replace the shadcn Tabs list with a custom `role="tablist"` tile group that uses roving tabindex and arrow and Home/End keys. Keep all handlers, server calls, limits (`src/lib/text-source.ts`) and step logic unchanged.
- Add drag-and-drop on top of the existing file input and `accept` list.
- In `src/components/app-topbar.tsx`, update the DialogContent sizing and header to use the new title and description. Radix handles focus trapping, Escape and returning focus to the opening button. The parent controls closing so it can check with the flow for unsaved input or a running build, and show a small AlertDialog to confirm.
- Use only the existing design colors (blush, lavender, raspberry). Mark decorative icons `aria-hidden`.
- Check with Playwright at 1280 and 390 widths: all three methods, switching between them, invalid URL, replacing a file, a double-click on submit, the close confirmation, and keyboard navigation.
