CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL,
  slug text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own categories" ON public.categories FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.tags ADD COLUMN category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.default_category_labels() RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT ARRAY['Business','Marketing & sales','Technology','Science','Health & fitness','Learning & study','Personal development','Finance','Arts & culture','History & society','Language','Spirituality','Other']
$$;

INSERT INTO public.categories (user_id, label, slug, sort_order)
SELECT p.user_id, l.label,
  trim(both '-' from regexp_replace(replace(lower(l.label), '&', ' and '), '[^a-z0-9]+', '-', 'g')), l.ord::int - 1
FROM public.profiles p CROSS JOIN unnest(public.default_category_labels()) WITH ORDINALITY AS l(label, ord)
ON CONFLICT (user_id, slug) DO NOTHING;

INSERT INTO public.categories (user_id, label, slug, sort_order)
SELECT DISTINCT v.user_id, v.category,
  trim(both '-' from regexp_replace(replace(lower(v.category), '&', ' and '), '[^a-z0-9]+', '-', 'g')), 100
FROM public.videos v WHERE v.category IS NOT NULL AND v.category <> ''
ON CONFLICT (user_id, slug) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  tv text := left(NULLIF(NEW.raw_user_meta_data->>'terms_version', ''), 40);
  pv text := left(NULLIF(NEW.raw_user_meta_data->>'privacy_version', ''), 40);
  el boolean := coalesce(NEW.raw_user_meta_data->>'eligible_us_18', '') = 'true';
BEGIN
  INSERT INTO public.profiles (user_id, terms_version, privacy_version, terms_accepted_at, eligibility_confirmed_at)
  VALUES (NEW.id, tv, pv, CASE WHEN tv IS NOT NULL THEN now() ELSE NULL END, CASE WHEN el THEN now() ELSE NULL END)
  ON CONFLICT (user_id) DO NOTHING;
  BEGIN
    INSERT INTO public.categories (user_id, label, slug, sort_order)
    SELECT NEW.id, l.label, trim(both '-' from regexp_replace(replace(lower(l.label), '&', ' and '), '[^a-z0-9]+', '-', 'g')), l.ord::int - 1
    FROM unnest(public.default_category_labels()) WITH ORDINALITY AS l(label, ord)
    ON CONFLICT (user_id, slug) DO NOTHING;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
EXCEPTION WHEN others THEN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;