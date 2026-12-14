-- Weekly test and question stats (extensions/custom/src/lib/level/itemStats.ts, levelTest.ts). Safe to run again.
-- Rollback: rollback/2027-02-28_answer_log.down.sql
--
-- learn_answer_log: one row per counted answer. Handing in a lesson or a test only adds rows here; the question's
-- own numbers (learn_items.uses, correct, b) are worked out from it once a night, so learners never wait on each other.
CREATE TABLE IF NOT EXISTS learn_answer_log (
	id bigserial PRIMARY KEY,
	item_id uuid NOT NULL REFERENCES learn_items(id) ON DELETE CASCADE,
	-- the learner's skill just before this answer
	theta real NOT NULL,
	is_right boolean NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	processed_at timestamptz
);
CREATE INDEX IF NOT EXISTS learn_answer_log_todo ON learn_answer_log (item_id, id) WHERE processed_at IS NULL;
CREATE INDEX IF NOT EXISTS learn_answer_log_old ON learn_answer_log (processed_at) WHERE processed_at IS NOT NULL;

-- A test handed in by the server after its time ran out (page closed): no finishing reward, not ranked
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS auto_closed boolean NOT NULL DEFAULT false;
