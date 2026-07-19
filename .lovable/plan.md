# YouTube University — Build Plan

Turn YouTube videos into active-recall quizzes with SM-2 spaced repetition. Full loop working end-to-end with placeholder questions; AI hook left as a clearly marked TODO.

## Stack notes
- Frontend: TanStack Start (project's React stack) + shadcn/ui + Tailwind.
- Backend: Lovable Cloud (Supabase) for Auth, Postgres w/ RLS, and one Edge Function `generate_quiz`.
- Auth: email + password. Google sign-in not requested — skipping.

## Database (migration)

Tables, all with RLS + grants to `authenticated`:

- **videos**: `id uuid pk`, `user_id uuid → auth.users`, `youtube_url text`, `video_id text` (YouTube ID), `title text`, `channel text`, `transcript text null`, `created_at timestamptz default now()`
- **questions**: `id uuid pk`, `video_id uuid → videos on delete cascade`, `question_text text`, `answer text`, `talking_point text`
- **cards**: `id uuid pk`, `user_id uuid → auth.users`, `question_id uuid → questions on delete cascade`, `ease_factor numeric default 2.5`, `interval int default 0`, `next_review_date date`, `status text check in ('new','learning','review') default 'new'`, `created_at timestamptz default now()`, unique(user_id, question_id)
- **reviews**: `id uuid pk`, `card_id uuid → cards on delete cascade`, `reviewed_at timestamptz default now()`, `result text check in ('got_it','missed_it')`

RLS: `user_id = auth.uid()` on videos/cards; questions/reviews scoped through their parent (`EXISTS` join to owning video/card).

## Routes

Public:
- `/` — landing page (headline, loop explanation, "Create free account" CTA, "Log in" link, Chrome extension section with placeholder download button)
- `/auth` — login + signup tabs (email/password)

Protected (`_authenticated/`):
- `/dashboard` — paste-URL input + Generate quiz button; "X cards due today" + Start review button; list of processed videos
- `/videos/$id` — video's questions, each with a "Remember this" toggle (creates/removes a card)
- `/review` — one-at-a-time card review, reveal answer, Got it / Missed it, SM-2 update + reviews row insert; empty state "You're all caught up"

## Paste-URL flow

Client parses YouTube ID from URL, inserts `videos` row (title/channel left blank or "Untitled" for MVP), shows info message: "For best results, use the Chrome extension on the YouTube page — it captures the transcript automatically. Or paste a transcript below to generate placeholder questions now." Optional transcript textarea → calls `generate_quiz` edge function.

## Edge function: `generate_quiz`

Verifies JWT, checks `video_id` belongs to the caller, then:
- Updates `videos.transcript`
- **TODO: real AI call here** — for MVP, inserts 3 placeholder questions (`"Placeholder question 1 about this video"` etc.)
- Returns created questions

Callable by both web app and future Chrome extension with the user's JWT.

## Review + SM-2

Cards where `next_review_date <= today` and `user_id = auth.uid()`.
- **Missed it**: interval = 1, ease_factor = max(1.3, ef - 0.2), status = 'learning'
- **Got it**: if interval=0 → 1; if 1 → 6; else round(interval * ef). ef += 0.1 (capped). status = 'review'.
- `next_review_date = today + interval days`; insert `reviews` row.

## "Save to Remember"

On `/videos/$id`, each question has a toggle. Toggling ON inserts a `cards` row (defaults: ef 2.5, interval 0, next_review_date = today, status 'new'). Toggling OFF deletes the card. Only toggled questions enter the review queue.

## Landing page design

Clean, simple, light theme. Hero with headline + subhead + primary CTA. Three-step "the loop" section (Watch → Get quizzed → Remember). Chrome extension callout card near the bottom with placeholder "Get the Chrome extension" button (non-functional link for now).

## Out of scope for MVP
- Real AI question generation (stub returns 3 placeholders; TODO marked)
- Real transcript fetching from a pasted URL (documented limitation; extension handles it)
- Actual Chrome extension build (landing page CTA only)
- Fetching real video title/channel from YouTube (fields left blank/derived from URL)
