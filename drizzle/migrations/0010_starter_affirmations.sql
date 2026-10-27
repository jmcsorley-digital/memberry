CREATE OR REPLACE FUNCTION public.default_affirmations()
RETURNS TABLE(text text, category text) LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  VALUES
  ('I am becoming the person I keep promising myself I''ll be.', 'growth'),
  ('I learn something every day, and it compounds.', 'growth'),
  ('I do the work even when no one is watching.', 'discipline'),
  ('Small actions, done daily, are building my future.', 'discipline'),
  ('I trust myself to figure it out.', 'confidence'),
  ('My voice and ideas are worth sharing.', 'confidence'),
  ('I can slow down and still move forward.', 'calm'),
  ('I respond with intention, not reaction.', 'calm'),
  ('Opportunities find me because I am prepared.', 'abundance'),
  ('I am grateful for what I have and open to more.', 'abundance'),
  ('Today, I choose progress over perfection.', 'general'),
  ('I am capable of hard things.', 'general')
$$;

INSERT INTO public.affirmations (user_id, text, category, source)
SELECT p.user_id, d.text, d.category, 'starter'
FROM public.profiles p CROSS JOIN public.default_affirmations() d
WHERE NOT EXISTS (SELECT 1 FROM public.affirmations a WHERE a.user_id = p.user_id);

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
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.affirmations WHERE user_id = NEW.id) THEN
      INSERT INTO public.affirmations (user_id, text, category, source)
      SELECT NEW.id, d.text, d.category, 'starter' FROM public.default_affirmations() d;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
EXCEPTION WHEN others THEN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;