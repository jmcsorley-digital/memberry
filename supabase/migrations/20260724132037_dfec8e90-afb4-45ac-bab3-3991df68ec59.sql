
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
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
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
