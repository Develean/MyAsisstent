-- Supabase Postgres Migration: Atomic Hourly & Daily AI Rate Limiting
-- Eliminates check-then-increment TOCTOU race conditions and enforces BOTH
-- hourly and daily quotas in a single row-locked transaction.

CREATE OR REPLACE FUNCTION public.consume_ai_rate_limit(
  p_user_id UUID,
  p_hourly_limit INTEGER DEFAULT 5,
  p_daily_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
  allowed BOOLEAN,
  limit_reason TEXT,
  hourly_count INTEGER,
  daily_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMP WITH TIME ZONE := NOW();
  v_row ai_user_limits%ROWTYPE;
  v_next_hourly INTEGER;
  v_next_daily INTEGER;
  v_hour_reset TIMESTAMP WITH TIME ZONE;
  v_day_reset TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Ensure a row exists for this user, then lock it exclusively for this transaction
  INSERT INTO ai_user_limits (user_id, hourly_count, daily_count, last_hour_reset, last_day_reset)
  VALUES (p_user_id, 0, 0, v_now, v_now)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT *
  INTO v_row
  FROM ai_user_limits
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_row.last_hour_reset IS NULL OR (v_now - v_row.last_hour_reset) >= INTERVAL '1 hour' THEN
    v_next_hourly := 0;
    v_hour_reset := v_now;
  ELSE
    v_next_hourly := v_row.hourly_count;
    v_hour_reset := v_row.last_hour_reset;
  END IF;

  IF v_row.last_day_reset IS NULL OR (v_now - v_row.last_day_reset) >= INTERVAL '24 hours' THEN
    v_next_daily := 0;
    v_day_reset := v_now;
  ELSE
    v_next_daily := v_row.daily_count;
    v_day_reset := v_row.last_day_reset;
  END IF;

  IF v_next_hourly >= p_hourly_limit THEN
    UPDATE ai_user_limits
    SET hourly_count = v_next_hourly,
        daily_count = v_next_daily,
        last_hour_reset = v_hour_reset,
        last_day_reset = v_day_reset
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT FALSE, 'hourly'::TEXT, v_next_hourly, v_next_daily;
    RETURN;
  END IF;

  IF v_next_daily >= p_daily_limit THEN
    UPDATE ai_user_limits
    SET hourly_count = v_next_hourly,
        daily_count = v_next_daily,
        last_hour_reset = v_hour_reset,
        last_day_reset = v_day_reset
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT FALSE, 'daily'::TEXT, v_next_hourly, v_next_daily;
    RETURN;
  END IF;

  v_next_hourly := v_next_hourly + 1;
  v_next_daily := v_next_daily + 1;

  UPDATE ai_user_limits
  SET hourly_count = v_next_hourly,
      daily_count = v_next_daily,
      last_hour_reset = v_hour_reset,
      last_day_reset = v_day_reset
  WHERE user_id = p_user_id;

  RETURN QUERY SELECT TRUE, 'ok'::TEXT, v_next_hourly, v_next_daily;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_rate_limit(UUID, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_ai_rate_limit(UUID, INTEGER, INTEGER) TO authenticated;

