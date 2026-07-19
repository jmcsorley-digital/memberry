
## 1. Quiz generator QA layer

Fix two recurring quality issues in `src/lib/quiz.functions.ts`:

- **Missing question text**: after normalization, drop any question where `question_text.trim().length < 10` or `answer.trim().length < 3`. If nothing survives, throw the same "try again" error as today.
- **Transcript references**: strip meta-references. The prompt for `generateQuestions` will explicitly forbid phrases like "the transcript", "the video", "the speaker", "according to this" and instead instruct: *"When attribution is helpful, reference the channel/host by name ({channel}) — never the transcript."* Pass the channel name into the prompt. As a safety net, run a regex post-check on each question; if it matches `/transcript|this video|the speaker|according to (the|this)/i`, ask the model to rewrite just that question (single retry, one small call) or drop it.

## 2. Suggest-a-question (per video)

At the bottom of `src/routes/_authenticated/videos.$id.tsx`, add a "Suggest a question" card:
- Textarea: *"What key point should we cover?"*
- On submit → new server fn `suggestQuestion({ video_id, hint })` in `quiz.functions.ts` that uses the transcript + hint to generate ONE MCQ (same schema, same QA rules).
- Preview & confirm: show the generated question inline with choices/answer. Buttons: **Add to quiz** (inserts the row, refreshes list) or **Discard**.

## 3. Floating feedback widget

- New table `public.feedback` — columns: `user_id`, `page_path`, `message`, `user_email` (denormalized for the notification).
- New component `src/components/feedback-widget.tsx`: fixed bottom-right button on every authenticated page (mount in `src/routes/_authenticated/route.tsx`). Opens a popover with textarea + submit.
- New server fn `submitFeedback({ page_path, message })` — inserts the row AND sends an email to **josh@mymaverickmarketer.com** via `sendTemplateEmail`.
- New email template `src/lib/email-templates/feedback-notification.tsx` (registered in `registry.ts`, `to: 'josh@mymaverickmarketer.com'`) — shows user email, page path, and message.

Post-quiz feedback prompt ("Did we cover all key points?") is folded into the same widget rather than a separate section — keeps the feedback path in one place for the MVP.

## Out of scope

- Regenerating existing questions retroactively (QA only affects new generations; user can re-run "Generate quiz" if they want).
- Feedback admin UI — email notification is the interface for now.
