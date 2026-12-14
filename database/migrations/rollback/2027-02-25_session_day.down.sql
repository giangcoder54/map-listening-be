UPDATE plan_sessions SET status = 'dropped' WHERE status = 'missed';
ALTER TABLE plan_sessions DROP CONSTRAINT IF EXISTS plan_sessions_status_check;
ALTER TABLE plan_sessions ADD CONSTRAINT plan_sessions_status_check CHECK (status IN ('active', 'finished', 'dropped'));
ALTER TABLE plan_sessions DROP COLUMN IF EXISTS day;
