-- Level system: what a session needs for its end screen (v1/level routes). Needs 2027-02-03. Safe to run again.
-- Rollback: rollback/2027-02-04_level_session.down.sql
ALTER TABLE plan_sessions ADD COLUMN IF NOT EXISTS start_state jsonb;  -- { "bar": 62, "skill": 58 } before the first answer
ALTER TABLE plan_sessions ADD COLUMN IF NOT EXISTS feel text CHECK (feel IN ('easy', 'ok', 'hard'));
