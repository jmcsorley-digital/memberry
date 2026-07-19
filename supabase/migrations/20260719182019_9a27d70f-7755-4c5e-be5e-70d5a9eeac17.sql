ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS theme_preference text NOT NULL DEFAULT 'system';

DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_theme_preference_check
    CHECK (theme_preference IN ('light','dark','system'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;