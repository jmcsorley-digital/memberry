ALTER TABLE public.map_skills ADD COLUMN IF NOT EXISTS tag_id uuid REFERENCES public.tags(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS map_skills_tag_idx ON public.map_skills(tag_id);
COMMENT ON COLUMN public.map_skills.tag_id IS 'Topic (Library tag) this concept belongs to; null rows are legacy creator-grouped skills.';