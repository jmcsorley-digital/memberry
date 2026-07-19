
-- Extend questions with MCQ fields (nullable to keep any legacy rows valid)
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS choices jsonb,
  ADD COLUMN IF NOT EXISTS correct_index integer,
  ADD COLUMN IF NOT EXISTS distractor_kind text;

-- Tags (per user)
CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  slug text NOT NULL,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;

ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own tags" ON public.tags
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Video-tag links
CREATE TABLE IF NOT EXISTS public.video_tags (
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, tag_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_tags TO authenticated;
GRANT ALL ON public.video_tags TO service_role;

ALTER TABLE public.video_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "video_tags via own video and tag" ON public.video_tags
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.videos v WHERE v.id = video_tags.video_id AND v.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = video_tags.tag_id AND t.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.videos v WHERE v.id = video_tags.video_id AND v.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = video_tags.tag_id AND t.user_id = auth.uid())
  );
