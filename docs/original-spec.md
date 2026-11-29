# Memberry

Build a web application called YouTube University. It turns YouTube videos into 

active-recall quizzes with spaced repetition, so people actually retain what they watch.

TECH: React frontend with Supabase for auth, database, and edge functions.

=== LANDING PAGE (public) ===

A clean marketing landing page for logged-out visitors:

- Headline explaining the product: turn passive YouTube watching into knowledge you keep

- Short explanation of the loop: watch, get quizzed on the key points, remember what 

  matters through spaced repetition

- A primary "Create free account" call to action (email + password signup)

- A "Log in" link for existing users

- A section that recommends installing the Chrome extension for capturing videos 

  directly from YouTube, with a placeholder download button/link labeled 

  "Get the Chrome extension"

=== AUTH ===

Email and password signup and login via Supabase Auth. After login, send users to 

the dashboard. Protect all app routes so only logged-in users reach them.

=== DASHBOARD (logged in) ===

The home screen after login. It shows:

- A "Paste a YouTube URL" input with a "Generate quiz" button, so users can add a 

  video directly from the web app without the extension

- A count of cards due for review today, with a "Start review" button if any are due

- A list of videos the user has already processed (title, channel, date added), each 

  linking to its questions

=== PASTE-URL FLOW ===

When a user pastes a YouTube URL and clicks "Generate quiz":

- Save a videos row for that user

- For the MVP, transcript retrieval from a pasted URL is a known limitation: the 

  reliable transcript capture happens in the Chrome extension via DOM scraping. So on 

  the web app, after saving the video, show a message telling the user that for best 

  results they should use the Chrome extension on the YouTube page, OR accept a 

  transcript passed in. Build an edge function stub named `generate_quiz` that accepts 

  { video_id, transcript } and is ready to call an AI provider later. For now, if a 

  transcript is provided, have `generate_quiz` create 3 placeholder question rows tied 

  to the video so the rest of the app is testable end to end. Leave a clearly marked 

  TODO where the real AI call will go.

=== REVIEW FLOW ===

A review screen that pulls the user's cards where next_review_date is today or earlier:

- Show one question at a time

- User reveals the answer and self-grades: "Got it" or "Missed it"

- On grade, update that card's spaced-repetition schedule using the SM-2 algorithm 

  (ease factor, interval, next review date), and log a reviews row

- When the queue is empty, show a "You're all caught up" state

=== SPACED REPETITION ===

Implement the SM-2 algorithm for scheduling. A "Missed it" resets the card to a short 

interval; "Got it" grows the interval based on the card's ease factor. Store all 

scheduling state on the cards table.

=== "SAVE TO REMEMBER" ===

After a quiz, questions the user missed should be reviewable individually with a 

"Remember this" toggle. Only questions the user chooses to remember become active 

cards in the review queue. Questions not marked stay as generated questions but 

don't get scheduled.

=== DATABASE SCHEMA ===

- videos: id, user_id, youtube_url, video_id (the YouTube ID), title, channel, 

  transcript (text, nullable), created_at

- questions: id, video_id, question_text, answer, talking_point

- cards: id, user_id, question_id, ease_factor (default 2.5), interval (default 0), 

  next_review_date, status (new/learning/review), created_at

- reviews: id, card_id, reviewed_at, result (got_it/missed_it)

Enable row level security on all tables so users only see their own data.

=== EDGE FUNCTIONS ===

- generate_quiz: accepts { video_id, transcript }, creates question rows (placeholder 

  for now, AI later). This same function will be called by the Chrome extension, so it 

  must be callable by an authenticated user and validate that the video belongs to them.

Keep the design clean and simple. Build the full loop working end to end with 

placeholder questions so everything is testable before AI is added.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://memberry.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6ce0e6ea-136a-479c-9475-c45ed0a83e5d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
