# Text, Markdown and TXT sources

Add three new ways to bring content in, all feeding the same automatic Study Pack (quiz, tags, summary, flashcards, workbook). YouTube and PDF keep working as they do now.

## What you'll see
- The Add source window has three tabs, usable with keyboard (arrow keys / Tab) and on phones:
  - **YouTube link**: unchanged.
  - **Upload file**: drop or choose a file. The supported formats are listed under the drop zone: "PDF (up to 20 MB), Markdown .md / .markdown and plain text .txt (up to 2 MB)".
  - **Paste text**: a large text box for notes, copied articles, transcripts or AI explanations, plus an optional **Title** and an optional **Source link**. The link is saved for reference only. Memberry never opens it.
- A live character counter on Paste text shows "12,340 / 100,000".
- Clear messages instead of silent cuts:
  - "This file is empty."
  - "This doesn't look like a text file." (binary or unreadable)
  - "Text files must be 2 MB or smaller."
  - "This is 134,000 characters; the limit is 100,000. Split it into smaller parts."
  - "That file type isn't supported yet. Use PDF, Markdown or TXT."
- Library and dashboard cards get "Text" and "Markdown" badges with a document-style card, alongside "Video" and "PDF".
- On the source page, text and Markdown sources show a readable copy of the content (headings, lists, tables and code blocks kept). Images and embedded content are not loaded, and links show as plain text with the address visible. If you added a source link, it appears as "Original: example.com" and opens in a new tab only when you click it.
- Wording: places that only talked about videos now read "Turn what you're learning into what you remember." (dashboard header, workbook page description, Add source description, sign-in/landing tagline where it refers to watching only).

## Limits (adjustable in one place)
- Text and Markdown files: 2 MB per file.
- Pasted or file text: 100,000 characters.
- PDF: existing 20 MB limit unchanged.

## Safety
- Files are read as text in the browser and checked for being real UTF-8 text before anything is sent. No AI is used to read them.
- The server checks size, length and emptiness again before saving.
- Markdown is shown without any HTML, scripts, images or iframes.
- AI prompts wrap the imported content as study material and tell the model to ignore any instructions inside it.
- Stored privately per user, same as existing sources; deleting a source removes everything, as today.
- Retry and per-step "Try again" work the same for all inputs.

## Not included
Audio, uploaded video, transcription, website fetching, OCR, or other document formats.

## Verification
- Unit tests for the validation rules: empty, binary bytes, over 2 MB, over 100,000 characters, accepted extensions, title fallback.
- Browser run while signed in: paste text, upload a .md file and a .txt file, confirm the Study Pack finishes and the source page shows the content; then a quick check that a YouTube link and a PDF still import.

## Technical details
- Migration: add `source_url text` to `videos`. Text sources use `kind` = `text` or `markdown`, `video_id` = `text:<uuid>` / `md:<uuid>`, content in `transcript`, `youtube_url` = '', no storage file.
- New `src/lib/text-source.ts` (shared, browser-safe): limits constants, `validateTextInput`, `looksBinary` (NUL bytes / invalid UTF-8 via `TextDecoder('utf-8', { fatal: true })`), `titleFromContent`.
- New `ingestText` server function in `sources.functions.ts` (auth middleware, zod, re-validates, inserts row, returns `video_id`). `source_url` must be http(s) or is rejected; never fetched.
- `AddVideoFlow`: modes `youtube | file | text`; file mode routes `.pdf` to existing `runPdf`, `.md/.markdown/.txt` to `ingestText`. Then the same `runQuestionsAndTags` pipeline. Topbar/dashboard `mode: "pdf"` maps to `file`.
- `isPdfSource` gains a `sourceType(video_id)` helper for badges.
- Source page: `react-markdown` (already installed) with `skipHtml`, `disallowedElements: ['img','iframe']`, custom link renderer printing text + URL; `remark-gfm` added for tables.
- Prompts in quiz/summary/flashcards/workbook: content delimited and labelled as untrusted study material; PDF-style "the author" attribution for text sources.
