ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS category_source text NOT NULL DEFAULT 'ai',
  ADD COLUMN IF NOT EXISTS classified_at timestamptz,
  ADD COLUMN IF NOT EXISTS classification_error text;
ALTER TABLE public.video_tags
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';
-- Existing links came from earlier automatic tagging or manual picks; we cannot tell them apart, so keep them as manual (never auto-removed).
CREATE INDEX IF NOT EXISTS videos_user_category_idx ON public.videos (user_id, category);