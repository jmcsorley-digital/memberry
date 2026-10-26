# Homepage redesign: sections below the hero

No redesign image came with this brief (only text), so composition follows the written description. Navigation and hero stay as they are. Signed-in pages are untouched.

## Sections
1. **How it works** — "One source. A smarter study routine." Three connected stages with subtle arrows on desktop, stacked on mobile, using one coherent biology example:
   - "Bring what you're learning." Overlapping tiles: YouTube video, "Cell biology notes.pdf", Markdown/text note.
   - "Put your memory to work." Readable question: "Which organelle produces most of a cell's energy?" with "Mitochondria" selected.
   - "Revisit it over time." Small week calendar plus a "Review due" card (no specific interval promised).
2. **Review Room spotlight** (wide lavender panel, demo left, copy right) — "Less rereading. More remembering." Demo shows source label "Cell biology notes", progress "3 of 10", question, revealed answer, then the real four grades in order: Again, Hard, Good, Easy. A small "Next review: scheduled for you" note instead of a fixed date. Two benefits + "Start learning free".
3. **Ask Memberry spotlight** (copy left, chat right) — "Stuck? Work through it with Memberry." Chips "Give me a hint", "Explain this", "Check my understanding" styled as non-clickable labels. Preview: "Context: Cell biology notes" label, one student question, a guiding hint, and a "From your source · page 2" reference. Static only, no AI calls.
4. **Bento features** — "Make the knowledge yours." Large blush flashcard panel left; workbook (upper right) and Learning Map (lower right).
   - Flashcard copy adjusted for accuracy: "Flashcards that travel with you." / "Practice here and add cards to your reviews." — flashcard export does not exist yet, so "export your deck" is omitted.
   - Workbook and Learning Map copy as written in the brief.
5. **Habit band** — compact horizontal strip: reading mascot left, "Build a rhythm that fits your life." + "Gentle reminders. Visible progress. A little encouragement." and an "Example week" strip right.
6. **FAQ** — "A few things you might be wondering." Tighter spacing, four questions; export answer stays "Not yet; workbooks export to PDF."
7. **Final invitation** — deep plum rounded panel, "Give your learning somewhere to stick." / "Completely free. Easy to return to.", high-contrast cream button "Create a free account" to signup, a few subtle sparkle icons. Celebrating mascot removed from this panel.

## Technical details
- Rewrite section components in `src/components/home/sections.tsx` (HowItWorks, ReviewSpotlight, new AskSpotlight, Features, Habit, Faq, FinalCta); add AskSpotlight to `src/routes/index.tsx`.
- Use existing fixed-light homepage tokens (`auth-*`); plum panel uses `bg-auth-ink` with `text-auth-cream`. No new dependencies or images.
- Preview elements are non-interactive (`aria-hidden` or `role="img"` with labels); anchors `#how-it-works`, `#features`, `#faq` kept.
- Playwright check at 1440, 820, 390 widths for overflow and stacking.

## Assets still needed
None required. Optional: a Memberry pose holding a calendar for the "Revisit it over time" stage.
