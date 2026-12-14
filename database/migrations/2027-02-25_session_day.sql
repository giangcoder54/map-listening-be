-- A session belongs to its day (web repo docs/level-week-model.md 2): unfinished past 0h Vietnam time it is
-- 'missed' and can be bought back within its week. Safe to run again.
-- Rollback: rollback/2027-02-25_session_day.down.sql
ALTER TABLE plan_sessions ADD COLUMN IF NOT EXISTS day date;
UPDATE plan_sessions SET day = (date_created AT TIME ZONE 'Asia/Ho_Chi_Minh')::date WHERE day IS NULL;
ALTER TABLE plan_sessions ALTER COLUMN day SET DEFAULT ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
ALTER TABLE plan_sessions ALTER COLUMN day SET NOT NULL;
ALTER TABLE plan_sessions DROP CONSTRAINT IF EXISTS plan_sessions_status_check;
ALTER TABLE plan_sessions ADD CONSTRAINT plan_sessions_status_check CHECK (status IN ('active', 'finished', 'dropped', 'missed'));
