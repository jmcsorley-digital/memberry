CREATE TABLE public.affirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  text text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  source text NOT NULL DEFAULT 'custom',
  video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  is_favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affirmations TO authenticated;
GRANT ALL ON public.affirmations TO service_role;
ALTER TABLE public.affirmations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own affirmations" ON public.affirmations FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX affirmations_user_idx ON public.affirmations(user_id);

CREATE TABLE public.motivation_clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  url text NOT NULL,
  platform text NOT NULL DEFAULT 'other',
  title text,
  creator text,
  takeaway text,
  tags text[] NOT NULL DEFAULT '{}',
  is_favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.motivation_clips TO authenticated;
GRANT ALL ON public.motivation_clips TO service_role;
ALTER TABLE public.motivation_clips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own motivation clips" ON public.motivation_clips FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX motivation_clips_user_idx ON public.motivation_clips(user_id);