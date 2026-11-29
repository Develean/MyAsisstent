-- Supabase Postgres Migration: AI Rate Limiting & Circuit Breaker State

CREATE TABLE IF NOT EXISTS ai_user_limits (
  user_id UUID PRIMARY KEY,
  hourly_count INTEGER NOT NULL DEFAULT 0,
  daily_count INTEGER NOT NULL DEFAULT 0,
  last_hour_reset TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_day_reset TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_global_circuit_breaker (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  circuit_open_until TIMESTAMP WITH TIME ZONE,
  minute_count INTEGER NOT NULL DEFAULT 0,
  day_count INTEGER NOT NULL DEFAULT 0,
  last_minute_reset TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_day_reset TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed initial circuit breaker row if not exists
INSERT INTO ai_global_circuit_breaker (id, minute_count, day_count)
VALUES (1, 0, 0)
ON CONFLICT (id) DO NOTHING;

