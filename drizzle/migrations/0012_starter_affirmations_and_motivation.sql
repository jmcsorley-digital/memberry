CREATE OR REPLACE FUNCTION public.default_affirmations()
 RETURNS TABLE(text text, category text) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $f$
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
  ('I am capable of hard things.', 'general'),
  ('Mistakes are how I learn, not who I am.', 'growth'),
  ('I keep my promises to myself, one small one at a time.', 'discipline'),
  ('I show up as myself, and that is enough.', 'confidence'),
  ('I can rest without earning it first.', 'calm'),
  ('There is enough room for my success and others'' too.', 'abundance'),
  ('I am patient with myself while I grow.', 'growth'),
  ('I finish what I start, even when it''s messy.', 'discipline'),
  ('I deserve the good things I am working toward.', 'general')
$f$;

CREATE OR REPLACE FUNCTION public.default_motivation()
 RETURNS TABLE(takeaway text, theme text) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $f$
  VALUES
  ('You don''t need to see the whole path. Just take the next small step.', 'discipline'),
  ('Start before you feel ready. Readiness shows up once you''re moving.', 'courage'),
  ('Ten focused minutes beat an hour of waiting for the perfect mood.', 'focus'),
  ('Do the boring part first. Momentum lives on the other side of it.', 'discipline'),
  ('Missed a day? Don''t miss two. Pick it back up today.', 'consistency'),
  ('One page, one card, one rep. Small counts.', 'consistency'),
  ('Put your phone in another room and give this one thing your full attention.', 'focus'),
  ('The version of you a year from now is built by what you do this week.', 'perspective'),
  ('Ask the question you''re afraid sounds obvious. It usually isn''t.', 'courage'),
  ('Progress feels slow from the inside. Look back at where you started.', 'perspective'),
  ('Rest is part of the work. Recover, then come back stronger.', 'rest'),
  ('Close one open loop today, even a small one.', 'focus'),
  ('Ship it at good enough. You can make it great on the next pass.', 'courage'),
  ('Show up on the days it feels hard. Those are the days that count most.', 'consistency'),
  ('Learn it well enough to explain it to a friend.', 'growth'),
  ('A hard problem is just a few easy problems stacked together. Find the first one.', 'perspective'),
  ('Protect your mornings for the work that matters most to you.', 'discipline'),
  ('Step away for five minutes. Fresh eyes solve stuck problems.', 'rest'),
  ('Every expert was once a beginner who kept going.', 'growth'),
  ('Choose one thing to get better at this week, and practice it on purpose.', 'growth')
$f$;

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
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.motivation_clips WHERE user_id = NEW.id) THEN
      INSERT INTO public.motivation_clips (user_id, takeaway, tags, url, platform)
      SELECT NEW.id, d.takeaway, ARRAY[d.theme], '', 'starter' FROM public.default_motivation() d;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
EXCEPTION WHEN others THEN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;