## Three additions: workbooks, flashcards, and length-aware quizzes

### 1. Length-aware question count

Today every video gets 5–8 questions regardless of whether it's 6 minutes or 90.

Instead, estimate real content length from the transcript itself:
- Words in the transcript ÷ ~150 words per minute = spoken minutes.
- Apply a filler discount (~20%) since YouTube talk includes intros, sponsor reads, and repetition, giving "effective content minutes".
- Target 1 question per 2 effective minutes, clamped to a minimum of 4 and a maximum of 25.

The target is injected into the generation prompt ("write exactly N questions covering the N most important talking points") and used to size the transcript slice sent to the model so longer videos aren't truncated at 20k characters. The video detail page shows a small note: "12 questions · based on ~24 min of content".

### 2. Action workbook

A workbook turns a video into something the user does, not just recalls. Generated on demand from the video page ("Create workbook"), never automatically.

AI produces, from the transcript:
- A short "what this video is really asking you to do" summary
- 3–6 action steps, each with a title, why it matters, and a fillable response field
- 2–4 reflection prompts
- An optional simple checklist

Delivery is both: the workbook is interactive in the app (each field autosaves as the user types, progress shown as "4 of 9 answered"), and there's an "Export PDF" button that renders the workbook with the user's own answers filled in, ready to print.

Not every video calls for action (a history explainer, say). When the content isn't actionable, the model says so and we show a short "this one's more knowledge than action — here are reflection prompts instead" variant rather than inventing busywork.

New tables: `workbooks` (one per video per user, with the generated structure and status) and `workbook_responses` (the user's answers, keyed by field). Both user-scoped with row-level security.

### 3. Flashcards (cue cards)

Distinct from the quiz: quizzes are multiple choice, flashcards are a front/back pair the user flips.

- "Create flashcards" on a video page generates a deck: term/concept on the front, concise explanation on the back, pulled from the same talking points the quiz uses (plus definitions and key numbers the quiz skips).
- A study view: full-screen card, tap or space to flip, arrow keys to move, shuffle, and a progress counter.
- Each card can be added to the spaced-repetition queue with "Remember this", the same mechanism the quiz uses — so flashcards feed `/review` rather than living in a silo.
- Manual control: add, edit, and delete cards in a deck.
- Decks are listed on the video page and on a new `/flashcards` page in the sidebar under Learn, filterable by tag.

New tables: `flashcard_decks` and `flashcards` (front, back, source video, optional link to a review card), user-scoped with row-level security.

### Technical notes

- Question sizing lives in a pure helper (`estimateQuestionTarget`) in `src/lib/sm2.ts`-style utility form so it's testable and used by both `generateQuestions` and the regenerate paths in `/agent`.
- Workbook and flashcard generation are new server functions in `src/lib/workbook.functions.ts` and `src/lib/flashcards.functions.ts`, using the existing Lovable AI gateway helper and the same JSON-fallback parsing pattern as `quiz.functions.ts`.
- PDF export is client-side (jspdf) so no server rendering or storage bucket is needed.
- Flashcards reuse the existing `cards`/`reviews` SM-2 tables via a nullable `flashcard_id`, so review scheduling logic is untouched.
- Deleting a video cascades to its workbook, responses, decks, and flashcards — extends the existing `deleteVideo` cascade.

### Order of work

1. Migration: `workbooks`, `workbook_responses`, `flashcard_decks`, `flashcards`, plus the `cards.flashcard_id` link, with grants and policies.
2. Length-aware question count (smallest, ships independently).
3. Flashcards: generation, deck view, study view, review hookup, `/flashcards` page.
4. Workbook: generation, interactive form with autosave, PDF export.
5. Cascade cleanup in `deleteVideo`, then end-to-end check in the preview.
