CREATE TABLE public.ai_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_usage_user_created_at
  ON public.ai_usage (user_id, created_at DESC);

REVOKE ALL ON public.ai_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_usage TO service_role;

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_ai_quota(
  p_user_id UUID,
  p_endpoint TEXT,
  p_hourly_limit INTEGER DEFAULT 30,
  p_daily_limit INTEGER DEFAULT 200
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hourly INTEGER;
  v_daily INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id::text));

  SELECT
    COUNT(*) FILTER (WHERE created_at >= now() - interval '1 hour'),
    COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')
  INTO v_hourly, v_daily
  FROM public.ai_usage
  WHERE user_id = p_user_id
    AND created_at >= now() - interval '24 hours';

  IF v_hourly >= p_hourly_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'hourly',
      'hourly_count', v_hourly,
      'daily_count', v_daily
    );
  END IF;

  IF v_daily >= p_daily_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'daily',
      'hourly_count', v_hourly,
      'daily_count', v_daily
    );
  END IF;

  INSERT INTO public.ai_usage (user_id, endpoint)
  VALUES (p_user_id, p_endpoint);

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', NULL,
    'hourly_count', v_hourly + 1,
    'daily_count', v_daily + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_quota(UUID, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(UUID, TEXT, INTEGER, INTEGER) TO service_role;

-- Tighten anon grants: every existing table in public is strictly user-scoped via authenticated RLS policies.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;