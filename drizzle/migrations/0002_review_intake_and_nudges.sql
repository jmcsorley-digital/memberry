ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS new_cards_per_day integer NOT NULL DEFAULT 10;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_nudge_at timestamptz;
UPDATE public.cards SET due_at = (next_review_date::timestamp AT TIME ZONE 'UTC') WHERE due_at IS NULL;