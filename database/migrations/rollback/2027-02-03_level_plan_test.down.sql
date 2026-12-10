-- Undo 2027-02-03_level_plan_test.sql (plans, tests and level history are lost)
DROP TABLE IF EXISTS level_history, test_blueprints, test_attempts, test_windows, plan_sessions, plan_weeks;
DELETE FROM schema_migrations WHERE name = '2027-02-03_level_plan_test.sql';
