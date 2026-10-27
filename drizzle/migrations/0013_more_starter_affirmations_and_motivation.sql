CREATE OR REPLACE FUNCTION public.default_affirmations_more()
 RETURNS TABLE(text text, category text) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $f$ VALUES
('I get a little better every time I try.', 'growth'),
('I am curious, and curiosity takes me far.', 'growth'),
('I welcome feedback because it helps me grow.', 'growth'),
('Every lesson I learn makes the next one easier.', 'growth'),
('I am allowed to outgrow old versions of myself.', 'growth'),
('I choose what matters over what is easy.', 'discipline'),
('I build habits that make my goals inevitable.', 'discipline'),
('I can do this for just ten minutes, and ten minutes is enough to start.', 'discipline'),
('I honor my plans, even on low-energy days.', 'discipline'),
('I focus on the next right action.', 'discipline'),
('I am proud of how far I have come.', 'confidence'),
('I belong in the rooms I walk into.', 'confidence'),
('I can handle whatever today brings.', 'confidence'),
('I speak to myself with respect.', 'confidence'),
('My effort is real, and it shows.', 'confidence'),
('I breathe in calm and breathe out tension.', 'calm'),
('I let go of what I can''t control.', 'calm'),
('I am safe to take things one step at a time.', 'calm'),
('Quiet moments help me think clearly.', 'calm'),
('I give myself permission to pause.', 'calm'),
('I notice the good that is already here.', 'abundance'),
('I attract people who lift me up.', 'abundance'),
('What I learn, I can share, and sharing makes it grow.', 'abundance'),
('I have more resources than I realize.', 'abundance'),
('Good things are on their way to me.', 'abundance'),
('I am worthy of rest, joy, and success.', 'general'),
('I am exactly where I need to be to begin.', 'general'),
('I can start again at any moment.', 'general'),
('My best is enough, and it changes day to day.', 'general'),
('I am building a life I''m excited to live.', 'general')
$f$;

CREATE OR REPLACE FUNCTION public.default_motivation_more()
 RETURNS TABLE(takeaway text, theme text) LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $f$ VALUES
('Decide the first five minutes. The rest gets easier.', 'discipline'),
('Make it easy to start: open the notes before you think about it.', 'discipline'),
('You don''t rise to your goals. You fall to your systems. Build a better one today.', 'discipline'),
('Do it now, then reward yourself after.', 'discipline'),
('Write tomorrow''s first task before you stop today.', 'discipline'),
('Pick one tab. Close the rest.', 'focus'),
('Single-task for the next 25 minutes. Everything else can wait.', 'focus'),
('If it takes two minutes, do it now.', 'focus'),
('Name the one outcome that would make today a win.', 'focus'),
('Clear your desk, clear your head, then begin.', 'focus'),
('Send the message you''ve been putting off.', 'courage'),
('Being bad at something is the first step to being good at it.', 'courage'),
('Raise your hand. Curiosity is braver than silence.', 'courage'),
('Try the hard version once. You''ll learn what you''re capable of.', 'courage'),
('Fear says stop. Growth says go a little further.', 'courage'),
('Same time tomorrow. That''s how habits are born.', 'consistency'),
('Quick review today saves hours of relearning later.', 'consistency'),
('Keep the streak small enough that you can''t say no.', 'consistency'),
('Consistency beats intensity. Show up again.', 'consistency'),
('A little every day adds up to a lot.', 'consistency'),
('Compare yourself to who you were last month, not to anyone else.', 'perspective'),
('Struggle means you''re learning, not failing.', 'perspective'),
('Zoom out. This one hard moment is a small part of a long story.', 'perspective'),
('What would this look like if it were easy?', 'perspective'),
('Celebrate the small win. It''s proof you''re moving.', 'perspective'),
('Sleep on it. Your brain keeps learning while you rest.', 'rest'),
('Take a walk. Ideas often show up between the steps.', 'rest'),
('Drink some water, stretch, then try again.', 'rest'),
('Teach someone one thing you learned today.', 'growth'),
('Turn today''s mistake into tomorrow''s flashcard.', 'growth')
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
      SELECT NEW.id, d.text, d.category, 'starter' FROM (SELECT * FROM public.default_affirmations() UNION ALL SELECT * FROM public.default_affirmations_more()) d;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.motivation_clips WHERE user_id = NEW.id) THEN
      INSERT INTO public.motivation_clips (user_id, takeaway, tags, url, platform)
      SELECT NEW.id, d.takeaway, ARRAY[d.theme], '', 'starter' FROM (SELECT * FROM public.default_motivation() UNION ALL SELECT * FROM public.default_motivation_more()) d;
    END IF;
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NEW;
EXCEPTION WHEN others THEN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;