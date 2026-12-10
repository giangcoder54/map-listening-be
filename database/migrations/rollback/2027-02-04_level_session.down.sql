-- Undo 2027-02-04_level_session.sql
ALTER TABLE plan_sessions DROP COLUMN IF EXISTS start_state, DROP COLUMN IF EXISTS feel;
DELETE FROM schema_migrations WHERE name = '2027-02-04_level_session.sql';
