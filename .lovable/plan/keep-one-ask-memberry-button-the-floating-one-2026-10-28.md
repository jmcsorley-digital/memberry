## Keep one Ask Memberry button: the floating one

Only two extra "Ask Memberry" buttons exist in the signed-in app, and both are on the source page. The sidebar link and the full Ask Memberry page stay as they are.

### Changes
1. **Source page header:** remove the "Ask Memberry" button next to the "..." menu. On mobile, the header then has room for the title and tags, and the menu button stays on the right without wrapping.
2. **Quiz questions on the source page:** remove the "Ask Memberry" button from each question card, so the question text uses the full width on phones.
3. **Floating button:** no change. It stays at the bottom-right on every screen size and already knows which source you're viewing, so its answers stay about that source.
4. **Mobile spacing:** add bottom padding to the source page so the floating button never covers the last card or button.

### What you lose
The per-question button used to open the tutor focused on that one question, without giving away the answer. After this change, the floating button opens with the source as context. You can still ask about any question by typing it in. Review's "Hint" button stays.

### Technical details
- `src/routes/_authenticated/videos.$id.tsx`: remove both `AskMemberryButton` usages, plus the `onAsk` prop, its handler and any imports nothing else uses. Add `pb-20 md:pb-0` (or similar) to the page container.
- `src/components/tutor/tutor-panel.tsx`: delete the now-unused `AskMemberryButton` export.
- Check: Playwright at 393px and 1280px on a source page (Overview and Quiz tabs). Confirm there's one Ask Memberry button, nothing overflows, and the floating button opens with source context.
