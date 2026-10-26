# Multi-source ingestion (YouTube + PDF), then FSRS + analytics

Two phases, shipped in order. YouTube keeps working the same way during and after the change.

## Phase 1 — Sources: YouTube + PDF

**What you'll see**
- "Add YouTube video" becomes **"Add source"** with two tabs: YouTube link, or upload a PDF (drag and drop, up to 20 MB).
- The same progress screen: "Reading document", "Generating questions", "Tagging", then straight into the quiz.
- Library shows videos and PDFs together, with a type badge and a filter (All / Videos / PDFs). PDFs show a first-page-style document card instead of a thumbnail.
- Opening a PDF source shows the quiz, summary, flashcards, workbook, tags and the "Learn" chat, just like a video. Instead of an embedded player, you get an embedded PDF viewer.
- Questions and chat answers from PDFs cite the page number ("p. 12"), and you can click to jump to it.
- Quiz length scales with the document's size (about one question per ~600 words of real content, still 4–25).
- Learning Map, Learn chat, review filters and deletion all include PDFs.

**How it works (plain terms)**
- Every item you add becomes a "source" (video or PDF). Everything else (questions, flashcards, workbooks, chat, map) attaches to the source instead of only to videos.
- Your existing videos are moved over automatically. Nothing is lost.
- PDF text is read on the server. Scanned PDFs with no text show a clear message (image text reading can come later).

## Phase 2 — FSRS scheduling + analytics

**What you'll see**
- Review switches from "Got it / Missed it" to four buttons: **Again / Hard / Good / Easy**, each showing when you'll see the card next (e.g. "10m", "3d", "12d").
- Keyboard shortcuts: Space to reveal, 1–4 to grade, Z to undo the last grade.
- A new **Progress** page:
  - A daily activity heatmap for the last year
  - Retention rate (how often you remember cards when they come due)
  - A forecast of cards due over the next 30 days
  - Mastery by tag and by source
- Settings: a "target retention" slider (80–95%, default 90%) that controls how often cards come back.
- Existing cards switch over smoothly, using their current history.

## Technical details

Phase 1
- New `sources` table (id, user_id, kind 'youtube'|'pdf', title, author/channel, youtube_url, external_id, storage_path, page_count, content text, created_at), with grants and owner RLS. Backfill from `videos` with the same ids.
- Add nullable `source_id` to questions, flashcard_decks, workbooks, video_chunks, chat_threads, map_skill_links, video_tags (or a new `source_tags`), affirmations; backfill from `video_id`; switch the code to `source_id`; mark the `video_id` columns and `videos` table deprecated (nothing is dropped).
- `video_chunks` gains `page` (nullable); new `match_source_chunks` function.
- Private storage bucket `sources` with per-user folder RLS.
- PDF text extraction in a server function using `unpdf` (works on the Worker runtime), keeping page boundaries as `[[p.N]]` markers for citations.
- Shared pipeline in `quiz.functions.ts`: `startGeneration` takes `{ kind, url | storage_path }`; prompts say "the author" / document title instead of channel when the source is a PDF.
- Route `/videos/$id` becomes `/sources/$id`, with redirects from the old path; the Chrome extension keeps posting YouTube URLs unchanged.
- Cascade delete covers storage files.

Phase 2
- Add `ts-fsrs` package. Add `stability`, `difficulty`, `reps`, `lapses`, `last_review`, `due_at` (timestamp) and `state` to `cards`; seed from ease_factor/interval. Keep SM-2 columns (deprecated).
- `reviews` gains `rating` (1–4), `elapsed_days` and `scheduled_days`; old `result` still written for compatibility.
- `profiles.target_retention` (default 0.9).
- New `/progress` page with heatmap, retention, forecast and by-tag mastery, from SQL views over `reviews` and `cards`.
- Unit tests for FSRS scheduling outputs, the PDF question-count rule, and the SM-2 to FSRS migration mapping.
