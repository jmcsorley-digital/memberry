ALTER TABLE public.motivation_clips ADD COLUMN IF NOT EXISTS video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL;
ALTER TABLE public.motivation_clips ALTER COLUMN url SET DEFAULT '';
ALTER TABLE public.motivation_clips ALTER COLUMN platform SET DEFAULT 'note';