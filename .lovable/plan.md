## Goal

Replace the placeholder question stub with real AI-generated multiple-choice questions, and add an auto-tagging system so users can later filter reviews by category (business, health, spiritual, etc.).

## 1. Schema changes (migration)

**questions** — extend for MCQ:
- `choices jsonb not null` — array of 4 strings
- `correct_index int not null` (0–3)
- `distractor_kind text` — `"plausible"` for the near-miss/half-truth, `"easy"` for the two obvious wrongs, `null` for legacy rows
- Keep `answer` (canonical answer text) and `talking_point` for the reveal screen.

**tags** (new):
- `id uuid pk`, `user_id uuid`, `slug text`, `label text`, `created_at`
- unique(user_id, slug) — tags are per-user so their taxonomy grows with their library.

**video_tags** (new):
- `video_id uuid → videos on delete cascade`, `tag_id uuid → tags on delete cascade`, pk(video_id, tag_id)

RLS + GRANTs on both new tables (scoped through `user_id` / owning video).

## 2. Real AI call in `generate_quiz`

Rewrite `src/lib/quiz.functions.ts` to use the Lovable AI Gateway via the AI SDK (`@ai-sdk/openai-compatible` + `ai`), model `google/gemini-3.5-flash` (fast, cheap, good at structured extraction; falls back to `openai/gpt-5.4-mini` if the user prefers OpenAI later).

Two sequential calls per video, both with `Output.object` structured output:

**Call A — Questions:**
Prompt instructs the model to:
- Read the transcript, identify the main talking points (aim ~5–8, capped in prompt).
- For each, write one MCQ with exactly 4 choices, 1 correct.
- Two distractors should be obviously wrong to anyone who watched (surface-level or contradicted by the transcript).
- One distractor is a "plausible half-truth" — close to correct, easy to fall for — but include this only *sometimes* (roughly half the questions); when it's just three easy wrongs, mark all distractors as `easy`.
- Return `talking_point` (short phrase naming what this question tests) and `answer` (1–2 sentence canonical explanation for the reveal screen).

Schema stays small/flat (no length bounds, no enums beyond `["easy","plausible"]` for distractor kind, limits stated in prompt and clamped in code — per the AI SDK structured-output rules). Wrapped in the guarded `NoObjectGeneratedError` fallback.

**Call B — Tags:**
Same transcript + the user's existing tag list (`select slug, label from tags where user_id = auth.uid()`) passed as context. Prompt: "Reuse an existing tag when it fits; only invent a new one for a genuinely new theme. Return 1–4 tags." Returns `[{slug, label}]`. We upsert into `tags` (by user_id+slug), then insert `video_tags` rows.

Passing the existing tag list is what makes the taxonomy converge over time instead of every video minting new tags.

## 3. Dashboard flow change

Currently the user pastes a URL, then optionally pastes a transcript in a second step. Change to a single-step form: URL + transcript in the same card, one "Generate quiz" button that inserts the video row and calls `generateQuiz` in one go. Transcript is required for MVP (with a note that the Chrome extension will capture it automatically later).

After success, navigate to `/videos/$id` where the generated MCQs and detected tags are shown.

## 4. Video page — render MCQs + tags

`src/routes/_authenticated/videos.$id.tsx`:
- Show the video's tags as badges at the top.
- Each question renders as an inline MCQ: 4 clickable choices, user picks one, immediate feedback (green/red), reveal `answer` + `talking_point`.
- "Remember this" toggle stays as-is (creates/removes a `cards` row).

## 5. Review flow — tag filter

`src/routes/_authenticated/review.tsx`:
- Add a tag filter bar at the top: "All" plus one chip per tag the user has. Selecting one (or multi-select) filters the due queue by joining `cards → questions → videos → video_tags`.
- Card presentation becomes an MCQ too (same 4-choice UI as the video page). "Got it" = picked correct on first try; "Missed it" = picked wrong. Feeds the existing SM-2 update unchanged.

## 6. Landing page

Add one line to the "the loop" section mentioning smart categorization / tag-based study sessions, so the marketing matches the feature. No redesign.

## Out of scope

- Editing/renaming tags in a settings UI (auto-managed for now; can add later).
- Re-tagging old videos when the taxonomy shifts.
- Weekly/monthly review "sessions" as a scheduled concept — the tag filter on `/review` covers the "study just business this week" use case for MVP.
- Fetching transcripts automatically from a YouTube URL (still the Chrome extension's job).

## Technical notes

- Lovable AI Gateway helper goes in `src/lib/ai-gateway.server.ts` per the `ai-sdk-lovable-gateway` knowledge; `LOVABLE_API_KEY` already exists in secrets.
- Model call happens inside `generateQuiz` handler (server-only), returns `{ ok, question_count, tags: [...] }` to the client.
- Structured-output schemas stay constraint-free; limits ("~5–8 questions", "1–4 tags", "sometimes include a plausible distractor") live in the prompt and are clamped in code after parsing.
- Guarded with `NoObjectGeneratedError.isInstance(err)` fallback so a malformed response degrades to an error toast instead of a 500.
- Tag call runs even if the question call partially fails, so the video still gets categorized.
