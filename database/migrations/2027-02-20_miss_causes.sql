-- Why a learner missed something (web docs/archive/one-daily-path-plan.md 6): the step a missed meaning question was found at
-- after a replay (lost = with the sentence again, decode = only with its subtitle, shown = had to be shown), and the
-- labels a learner puts on Intensive misses. Read by the planner: a run of "decode" moves the next week's focus
-- to a sound skill, and adds a few of its questions to the mixed stage this week.
CREATE TABLE IF NOT EXISTS miss_causes (
	id bigserial PRIMARY KEY,
	user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	-- where it was said: 'session' | 'el' | 'il', and which answer (one row per answer, a changed label overwrites)
	source text NOT NULL,
	ref text NOT NULL,
	cause text NOT NULL CHECK (cause IN ('lost', 'decode', 'vocab', 'shown')),
	-- the skill it points at (diag_groups code); null = a sound skill not known, the weakest one is meant
	family text,
	created_at timestamptz NOT NULL DEFAULT now(),
	UNIQUE (user_id, source, ref)
);
CREATE INDEX IF NOT EXISTS miss_causes_recent ON miss_causes (user_id, created_at);
