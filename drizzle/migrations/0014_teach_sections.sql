CREATE TABLE public.teach_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  position integer NOT NULL,
  title text NOT NULL,
  prompt text NOT NULL,
  hint text NOT NULL DEFAULT '',
  passages jsonb NOT NULL DEFAULT '[]'::jsonb,
  content_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, content_version, position)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teach_sections TO authenticated;
GRANT ALL ON public.teach_sections TO service_role;
ALTER TABLE public.teach_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage teach sections" ON public.teach_sections FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX teach_sections_user_video ON public.teach_sections(user_id, video_id);

CREATE TABLE public.teach_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  section_id uuid NOT NULL REFERENCES public.teach_sections(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted')),
  answer text NOT NULL DEFAULT '',
  feedback jsonb,
  used_hint boolean NOT NULL DEFAULT false,
  used_source boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teach_attempts TO authenticated;
GRANT ALL ON public.teach_attempts TO service_role;
ALTER TABLE public.teach_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage teach attempts" ON public.teach_attempts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE UNIQUE INDEX teach_attempts_one_draft ON public.teach_attempts(section_id) WHERE status = 'draft';
CREATE INDEX teach_attempts_user_video ON public.teach_attempts(user_id, video_id);
CREATE TRIGGER teach_attempts_updated BEFORE UPDATE ON public.teach_attempts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();