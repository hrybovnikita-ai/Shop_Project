-- Cross-device session metadata (preserves existing session rows).
ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS session_id UUID,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS ip TEXT,
  ADD COLUMN IF NOT EXISTS device_name TEXT,
  ADD COLUMN IF NOT EXISTS remember BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE sessions
SET session_id = gen_random_uuid()
WHERE session_id IS NULL;

ALTER TABLE sessions
  ALTER COLUMN session_id SET DEFAULT gen_random_uuid(),
  ALTER COLUMN session_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS sessions_session_id_uidx ON sessions(session_id);
CREATE INDEX IF NOT EXISTS sessions_user_id_last_seen_idx ON sessions(user_id, last_seen_at DESC);
