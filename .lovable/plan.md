
## AI chat with your videos ("Learn") + agent tools

Three surfaces, one shared retrieval + chat backend:

1. **Learn** — new sidebar item. Global threaded chat over the whole library.
2. **Ask about this video** — chat panel on the video/quiz page (`/videos/$id`), auto-scoped to that video.
3. **Video Agent** — new item under Tools. Same chat UI but with approval-gated tools that mutate a video (retag, regenerate questions, add specific questions, reprocess transcript).

All three use threaded conversations persisted in the DB. Retrieval uses transcript chunk embeddings so we only send the ~most relevant slices to the model, not full transcripts. Answers cite chunks and label any content that came from outside the transcripts.

### Retrieval design (keeps token cost low)

- On video creation / transcript update, split the transcript into ~800-char chunks with ~150-char overlap, timestamps preserved when available.
- Embed each chunk with `openai/text-embedding-3-small` (1536 dims, cheapest quality model in the catalog). Store in a new `video_chunks` table with `pgvector`.
- At chat time: embed the user's question, run cosine similarity via a `match_video_chunks` SQL function. Global chat searches all the user's chunks; video chat filters to one `video_id`.
- Send top-K (default 6, ~5k tokens max) chunks to the model along with the user question and short chat history. Cap total context; drop oldest turns first.
- Backfill job: one-time server function that embeds every existing video for the signed-in user, in batches, with progress feedback on the Learn page ("Indexing 12 / 47 videos…").
- New videos auto-embed at the end of `add-video-flow` (added as a 4th step: Fetch → Questions → Tags → Index).

### Chat model + grounding rules

- Model: `google/gemini-3.6-flash` (fast, cheap, already used in the app for other AI calls).
- System prompt tells the model to answer primarily from the provided transcript excerpts and to explicitly mark any statement that goes beyond them as "outside the videos".
- Response returns a small `sources` array of chunk refs; UI renders them as cards under the assistant message with video title + timestamp deep link.

### Database (one migration)

- `chat_threads` — id, user_id, scope ('global' | 'video' | 'agent'), video_id nullable, title, created_at, updated_at.
- `chat_messages` — id, thread_id, role, parts (jsonb — AI SDK `UIMessage` parts), created_at.
- `video_chunks` — id, user_id, video_id, chunk_index, content, start_seconds nullable, embedding vector(1536).
- `match_video_chunks(user_id, video_id nullable, query_embedding, match_count)` SECURITY DEFINER SQL function returning ranked chunks.
- Enable `pgvector`; HNSW index on embedding.
- RLS on all three tables scoped to `auth.uid()`; GRANTs for `authenticated` + `service_role`.

### Backend (server functions, all `requireSupabaseAuth`)

`src/lib/chat.functions.ts`
- `listThreads({ scope, video_id? })`, `createThread({ scope, video_id? })`, `renameThread`, `deleteThread`, `getThreadMessages`.

`src/routes/api/chat.ts` (streaming server route)
- Accepts `{ thread_id, messages }`. Loads thread, verifies ownership, runs retrieval scoped by `thread.scope`/`thread.video_id`, calls `streamText` with tools disabled (Learn + video chat) or enabled (Agent), persists the final assistant message in `onFinish` using `toUIMessageStreamResponse({ originalMessages, onFinish })`.

`src/lib/embeddings.functions.ts`
- `indexVideo({ video_id })` — chunks + embeds one video (skip if already indexed at same transcript length).
- `backfillIndex()` — enumerates the user's videos and calls `indexVideo` in small batches; returns progress.
- Wire `indexVideo` into `add-video-flow` after tag generation.

`src/lib/video-agent.functions.ts` (tools for the Agent bot only)
- `agent_regenerate_tags({ video_id })`, `agent_add_questions({ video_id, count })`, `agent_add_specific_question({ video_id, hint })`, `agent_reprocess_transcript({ video_id })`, `agent_delete_question({ question_id })`.
- Each is a thin wrapper around existing `quiz.functions.ts` logic.
- All defined with the AI SDK `tool()` API and `needsApproval: true` so the chat UI renders an Approve/Deny step before execution (per your answer).

### Frontend

Install AI Elements: `conversation`, `message`, `prompt-input`, `tool`, `shimmer`, plus `react-markdown` for rendering.

New route files:
- `src/routes/_authenticated/learn.tsx` — layout with thread list + `<Outlet />`; index redirects to newest thread or creates one.
- `src/routes/_authenticated/learn.$threadId.tsx` — global chat page (per `chat-agent-ui-contract`: real route per thread).
- `src/routes/_authenticated/agent.tsx` + `src/routes/_authenticated/agent.$threadId.tsx` — Video Agent chat with tool approval UI.

Reused component `<ChatWindow scope thread videoId?>`:
- `useChat` from `@ai-sdk/react` with `DefaultChatTransport({ api: '/api/chat', body: { thread_id }})`, keyed by threadId.
- Renders `message.parts` with markdown, `<Tool>` collapsed by default for tool parts, source cards for retrieved chunks.
- Composer stays focused after send/switch.
- Optimistic user message + "Thinking…" shimmer while `status === 'submitted'`.

Video page (`/videos/$id`):
- Add a right-side / below-video "Ask about this video" panel using the same `<ChatWindow scope='video' videoId={id}>`. Auto-creates one video thread per user+video on first message.

Sidebar (`src/components/app-sidebar.tsx`):
- Add **Learn** to the main nav (BookOpen icon).
- Add **Video Agent** under Tools.

### Cost controls

- Embeddings: 1536-dim small model, chunked once per transcript, hashed by transcript length to skip re-embed.
- Chat: retrieval-limited context (top 6 chunks + last 8 turns), Gemini Flash 3.6.
- Backfill runs in batches of 5 videos with a progress bar and can be paused.

### Out of scope for this pass

- Reranking, hybrid full-text + vector, multi-modal video frame search.
- Cross-user knowledge sharing.
- Voice input on chat.
