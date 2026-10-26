# Ask Memberry: evolve the Content Agent into a tutor

## What the user gets
- Sidebar "Agent" becomes **Ask Memberry**. `/agent` stays as the full-page tutor; all saved Agent conversations remain. Learn conversations are untouched.
- A quiet mascot launcher on every signed-in page. Desktop: right-side panel that leaves the page usable. Mobile: full-screen sheet with a back button and a composer that stays above the keyboard. Closing keeps the conversation.
- Context label such as "Helping with: Personal branding · Question 3", with suggested actions:
  - Review: Give me a hint / Explain this / Check my understanding
  - Source page: Explain this passage / Give an example / Quiz me on this
  - Elsewhere: Choose a source, or ask anything
- "Ask Memberry" buttons beside review cards and quiz questions open the same tutor with that context.
- Navigating to a different source shows a small "Switch to this topic" chip; nothing switches silently.
- Tutor behaviour: short, encouraging, one question at a time. Before reveal it gives hints only and points to the card's Reveal button if asked for the answer. After reveal it explains why. Answers cite real source passages and mark general-knowledge parts separately; it says so when nothing relevant was found.
- Tutor never changes grades, schedules, mastery or saved cards.
- Conversation picker and "New conversation" in the panel; opening/closing never creates duplicates.
- **Source tools** (Regenerate questions, Re-tag, Re-index, Backfill library) move into a separate "More tools" area. Unsupported actions for a source type are disabled with a reason. Regenerate questions shows a warning that saved review items won't be re-linked and requires confirmation.

## Mascot states
- Idle: existing approved Memberry mark.
- Thinking: existing thinking pose, with restrained dots.
- Responding: one new pose (Memberry writing on a small card) made from the character sheet, transparent, saved once. If it doesn't pass review, fall back to the idle art with a subtle typing indicator.
- States driven by real events: submit → thinking; first streamed text → responding; finish/cancel/error → idle. Reduced motion respected; screen-reader text "Memberry is thinking / responding" announced once.

## Technical details
- `tutor-store` (React context in the authenticated layout): open state, active thread id, current context, mascot state, request id guard so stale requests can't change state.
- Pages publish context via `useTutorContext({ kind, sourceId, title, questionIndex, questionText, studentAnswer, revealed })`. Only explicitly supplied fields are sent; no page capture.
- Reuse `ChatWindow` (extended with streaming, AbortController cancel, duplicate-submit guard, retry that keeps the user message and any partial text) and `chat-thread-list` with scope `agent`.
- `src/routes/api/chat.ts`: agent scope gets a new tutor system prompt (replaces library-manager prompt), bounded history (last ~12 turns), and optional context. Server verifies the source belongs to the caller before retrieving `video_chunks`; retrieval runs only when a source is in context or the question needs it. Excerpts wrapped as untrusted material. Pre-reveal, the correct answer is never sent to the model.
- Text/Markdown/TXT/PDF/YouTube all use existing chunks; Re-index button covers sources not yet indexed.
- Source tools component extracted from `agent.$threadId.tsx`; used on `/agent` "More tools" and the source page menu.
- No AI calls on open/navigation. No new libraries.

## Validation
Playwright, signed in: launcher on several pages, desktop panel and mobile sheet, keyboard/focus, context label on review and source pages, topic switch chip, hint-before-reveal, cancel/retry mid-stream, state transitions, existing threads visible, review data unchanged after tutoring, Source tools still run. Unit tests for context building and pre-reveal answer stripping.
