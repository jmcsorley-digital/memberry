CREATE TABLE public.map_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  slug text NOT NULL,
  color_key int NOT NULL DEFAULT 1,
  summary text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_domains TO authenticated;
GRANT ALL ON public.map_domains TO service_role;
ALTER TABLE public.map_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own map domains" ON public.map_domains FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.map_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  domain_id uuid NOT NULL REFERENCES public.map_domains(id) ON DELETE CASCADE,
  label text NOT NULL,
  slug text NOT NULL,
  summary text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (domain_id, slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_skills TO authenticated;
GRANT ALL ON public.map_skills TO service_role;
ALTER TABLE public.map_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own map skills" ON public.map_skills FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX map_skills_domain_idx ON public.map_skills(domain_id);

CREATE TABLE public.map_skill_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  skill_id uuid NOT NULL REFERENCES public.map_skills(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  question_id uuid REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX map_skill_links_unique ON public.map_skill_links(skill_id, video_id, COALESCE(question_id, '00000000-0000-0000-0000-000000000000'::uuid));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_skill_links TO authenticated;
GRANT ALL ON public.map_skill_links TO service_role;
ALTER TABLE public.map_skill_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own map skill links" ON public.map_skill_links FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.map_skills s WHERE s.id = skill_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.map_skills s WHERE s.id = skill_id AND s.user_id = auth.uid()));
CREATE INDEX map_skill_links_skill_idx ON public.map_skill_links(skill_id);
CREATE INDEX map_skill_links_video_idx ON public.map_skill_links(video_id);

CREATE TABLE public.map_domain_tags (
  domain_id uuid NOT NULL REFERENCES public.map_domains(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (domain_id, tag_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_domain_tags TO authenticated;
GRANT ALL ON public.map_domain_tags TO service_role;
ALTER TABLE public.map_domain_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own map domain tags" ON public.map_domain_tags FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.map_domains d WHERE d.id = domain_id AND d.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.map_domains d WHERE d.id = domain_id AND d.user_id = auth.uid()));

CREATE TRIGGER update_map_domains_updated_at BEFORE UPDATE ON public.map_domains FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_map_skills_updated_at BEFORE UPDATE ON public.map_skills FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();