ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS privacy_version text,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  tv text := left(NULLIF(NEW.raw_user_meta_data->>'terms_version', ''), 40);
  pv text := left(NULLIF(NEW.raw_user_meta_data->>'privacy_version', ''), 40);
BEGIN
  INSERT INTO public.profiles (user_id, terms_version, privacy_version, terms_accepted_at)
  VALUES (NEW.id, tv, pv, CASE WHEN tv IS NOT NULL THEN now() ELSE NULL END)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN others THEN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;