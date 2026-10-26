# Ask Memberry: suggestions that run in the chat, grounded in your library

## What you'll get
- **Hints and explanations always come from your library.** Clicking a suggestion such as "Give me a hint", "Explain this" or "Quiz me on this" (or typing a question) runs straight away. On a source or review card, Memberry reads that source. Anywhere else (the dashboard or the full Ask Memberry page), it searches your whole library. Every answer shows "Sources used" chips that link to the passages it relied on, and anything that came from outside your library is labelled "General knowledge".
- **Reading needs no approval. Changes always do.** When Memberry wants to change something, it puts an action card in the chat, for example:
  - "Quiz me on 3 cards from Cell Biology" (practice inside the chat, no changes saved)
  - "Add 8 items from this source to review"
  - "Make 5 more quiz questions on photosynthesis"
  - "Add tags: biology, cells"

  Each card says exactly what will happen and has **Approve** and **Not now** buttons. Nothing changes until you press Approve. After that, the card shows the result ("Added 8 to review") or an error with a **Try again** button.
- **In-chat quiz.** "Quiz me" shows multiple-choice questions taken from your saved quiz questions, one at a time, right inside the chat. Memberry gives hints before the answer is revealed and explains afterwards. Practice here doesn't change your review schedule.
- **Suggestions that make sense on every page.** On the dashboard or the full Ask Memberry page, you'll see "Quiz me from my library", "What should I study next?" and "Explain something I saved", in place of the current options that do nothing.

## Safety rules (kept from today)
- Answers stay hidden until you reveal them, and the server checks this again.
- Memberry only reads sources you own.
- The text of your sources is treated as study material, never as instructions.
- Memberry never says it did something unless an action you approved actually finished.
- Big maintenance tools (re-index, regenerate all questions) stay as click-only buttons in Source tools. They won't be offered in chat.

## Technical details
- **Retrieval:** in `src/routes/api/chat.ts`, the tutor's general context calls `match_video_chunks` with `p_video_id = null` (library-wide, already supported) and returns a structured list of excerpts with source ids and titles. Citations come from that list, not from the model's text.
- **Proposals:** the model can call proposal-only tools (`propose_quiz`, `propose_add_to_review`, `propose_more_questions`, `propose_tags`). Their arguments are validated with zod and limited to sources the user owns, and they're streamed to the client as action cards. The model has no tools that execute anything.
- **Execution:** a new `src/lib/tutor-actions.functions.ts` (requireSupabaseAuth) holds one fixed server function per action. Each re-checks ownership, reuses the existing logic (review intake / add-all, `generateQuestions` top-up, tag attach, question fetch for the quiz), and returns a result. The results are stored as `chat_messages` entries with `kind: action_result`, so a reload shows the true outcome. The browser can only send the approved proposal's id plus its validated arguments. It never sends free-form commands.
- **UI:** `chat-window.tsx` renders proposal cards, quiz cards and citation chips. `suggestedActions()` in `src/lib/tutor-context.ts` gets new general-context items.
- **Tests:** in `tutor-context.test.ts` / a new test: proposals can't target a source someone else owns, `propose_add_to_review` respects the 50-item cap, and a quiz card never includes the answer before reveal.
- **Docs:** update the AGENTS.md rule "tutor never executes actions" to: "tutor proposes; only user-approved fixed actions run".
