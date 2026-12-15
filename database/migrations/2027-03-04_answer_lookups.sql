-- The words a learner looks up in the answer box of a question (web docs/answer-box-spec.md), to see which questions
-- need key words. One row per learner, question and word. Safe to run twice.
BEGIN;
CREATE TABLE IF NOT EXISTS answer_lookups (
	user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	item_id uuid NOT NULL REFERENCES learn_items(id) ON DELETE CASCADE,
	word text NOT NULL,
	missed boolean NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (user_id, item_id, word)
);
CREATE INDEX IF NOT EXISTS answer_lookups_item ON answer_lookups (item_id);
COMMIT;
