-- Level system, step 4: the week and session the planner writes (lib/planner.ts), the weekly test and the
-- level history (web repo docs/level-db-design.md 3.7-3.9). Test tables have no code yet. Safe to run again.
-- Rollback: rollback/2027-02-03_level_plan_test.down.sql

CREATE TABLE IF NOT EXISTS plan_weeks (
	id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	user_id         uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	week_start      date NOT NULL,                  -- Monday, Vietnam time
	level           smallint NOT NULL,
	focus           text NOT NULL,                  -- family
	review_families text[] NOT NULL DEFAULT '{}',
	own_family      text,                           -- weakest family outside the level's list
	formats         text[] NOT NULL DEFAULT '{}',   -- main format of sessions 1-4
	locked          boolean NOT NULL DEFAULT false, -- last week's test was skipped: no new lessons
	unlocked_at     timestamptz,
	date_created    timestamptz NOT NULL DEFAULT now(),
	UNIQUE (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS plan_sessions (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	week_id      uuid NOT NULL REFERENCES plan_weeks(id) ON DELETE CASCADE,
	user_id      uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	n            smallint NOT NULL,
	minutes      smallint NOT NULL,
	stages       jsonb NOT NULL DEFAULT '[]'::jsonb,
	position     smallint NOT NULL DEFAULT 0,
	status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'dropped')),
	date_created timestamptz NOT NULL DEFAULT now(),
	last_at      timestamptz NOT NULL DEFAULT now(),
	finished_at  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS plan_sessions_one_active ON plan_sessions (user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS plan_sessions_user ON plan_sessions (user_id, date_created DESC);
CREATE INDEX IF NOT EXISTS plan_sessions_week ON plan_sessions (week_id);

CREATE TABLE IF NOT EXISTS test_windows (
	id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	week_start date NOT NULL UNIQUE,
	opens_at   timestamptz NOT NULL,
	closes_at  timestamptz NOT NULL CHECK (closes_at > opens_at)
);

-- The entry test stays in diag_attempts
CREATE TABLE IF NOT EXISTS test_attempts (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	user_id      uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	window_id    uuid REFERENCES test_windows(id) ON DELETE SET NULL,
	kind         text NOT NULL CHECK (kind IN ('weekly', 'extra', 'skip')),
	level        smallint NOT NULL,
	items        jsonb NOT NULL DEFAULT '[]'::jsonb,
	answers      jsonb NOT NULL DEFAULT '{}'::jsonb,
	result       jsonb,
	percent      real,
	passed       boolean,
	rank_percent real,
	started_at   timestamptz,
	submitted_at timestamptz,
	date_created timestamptz NOT NULL DEFAULT now(),
	UNIQUE (user_id, window_id, kind)
);
CREATE INDEX IF NOT EXISTS test_attempts_user ON test_attempts (user_id, date_created DESC);
CREATE INDEX IF NOT EXISTS test_attempts_window ON test_attempts (window_id, level);

CREATE TABLE IF NOT EXISTS test_blueprints (
	id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	level     smallint NOT NULL REFERENCES listen_levels(level) ON DELETE CASCADE,
	family    text NOT NULL REFERENCES diag_groups(code) ON DELETE CASCADE,
	format    text NOT NULL,
	questions smallint NOT NULL CHECK (questions > 0),
	listens   smallint NOT NULL DEFAULT 1,
	UNIQUE (level, family, format)
);

CREATE TABLE IF NOT EXISTS level_history (
	id           bigserial PRIMARY KEY,
	user_id      uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	from_level   smallint,
	to_level     smallint NOT NULL,
	reason       text NOT NULL CHECK (reason IN ('entry', 'test', 'moved_down', 'retake')),
	attempt_id   uuid,
	date_created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS level_history_user ON level_history (user_id, date_created DESC);
