
-- Extensions
CREATE EXTENSION IF NOT EXISTS vector;

-- chat_threads
CREATE TABLE public.chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('global', 'video', 'agent')),
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_threads_user_updated_idx ON public.chat_threads (user_id, updated_at DESC);
CREATE INDEX chat_threads_video_idx ON public.chat_threads (video_id) WHERE video_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_threads TO authenticated;
GRANT ALL ON public.chat_threads TO service_role;
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own threads" ON public.chat_threads FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER chat_threads_updated_at BEFORE UPDATE ON public.chat_threads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- chat_messages (parts jsonb = AI SDK UIMessage parts)
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_thread_idx ON public.chat_messages (thread_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own messages" ON public.chat_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- video_chunks
CREATE TABLE public.video_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  chunk_index int NOT NULL,
  content text NOT NULL,
  transcript_length int NOT NULL DEFAULT 0,
  embedding vector(1536) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, chunk_index)
);
CREATE INDEX video_chunks_user_idx ON public.video_chunks (user_id);
CREATE INDEX video_chunks_video_idx ON public.video_chunks (video_id);
CREATE INDEX video_chunks_embedding_idx
  ON public.video_chunks USING hnsw (embedding vector_cosine_ops);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_chunks TO authenticated;
GRANT ALL ON public.video_chunks TO service_role;
ALTER TABLE public.video_chunks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own chunks" ON public.video_chunks FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Search function: returns top matches for a user, optionally scoped to a video.
CREATE OR REPLACE FUNCTION public.match_video_chunks(
  p_user_id uuid,
  p_video_id uuid,
  query_embedding vector(1536),
  match_count int DEFAULT 6
)
RETURNS TABLE (
  id uuid,
  video_id uuid,
  chunk_index int,
  content text,
  similarity float
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    vc.id,
    vc.video_id,
    vc.chunk_index,
    vc.content,
    1 - (vc.embedding <=> query_embedding) AS similarity
  FROM public.video_chunks vc
  WHERE vc.user_id = p_user_id
    AND (p_video_id IS NULL OR vc.video_id = p_video_id)
  ORDER BY vc.embedding <=> query_embedding
  LIMIT match_count;
$$;

GRANT EXECUTE ON FUNCTION public.match_video_chunks(uuid, uuid, vector, int) TO authenticated;
