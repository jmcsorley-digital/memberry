ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_goal integer NOT NULL DEFAULT 10 CHECK (daily_goal IN (5, 10, 20)),
  ADD COLUMN IF NOT EXISTS session_done_on date,
  ADD COLUMN IF NOT EXISTS session_progress integer NOT NULL DEFAULT 0 CHECK (session_progress >= 0),
  ADD COLUMN IF NOT EXISTS session_day date,
  ADD COLUMN IF NOT EXISTS last_reminder_on date;