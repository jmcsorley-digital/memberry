ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'youtube';
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS storage_path text;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS page_count integer;
COMMENT ON TABLE public.videos IS 'Learning sources: YouTube videos (kind=youtube) and uploaded PDFs (kind=pdf).';

ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS stability double precision;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS difficulty double precision;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS reps integer NOT NULL DEFAULT 0;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS lapses integer NOT NULL DEFAULT 0;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS fsrs_state integer NOT NULL DEFAULT 0;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS last_review timestamptz;
ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS due_at timestamptz;
UPDATE public.cards SET due_at = next_review_date::timestamptz WHERE due_at IS NULL;
COMMENT ON COLUMN public.cards.ease_factor IS 'DEPRECATED: SM-2 field, replaced by FSRS stability/difficulty';

ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS rating integer;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS scheduled_days integer;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS target_retention numeric NOT NULL DEFAULT 0.9;

CREATE POLICY "Users read own source files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'sources' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users upload own source files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'sources' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users delete own source files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'sources' AND (storage.foldername(name))[1] = auth.uid()::text);