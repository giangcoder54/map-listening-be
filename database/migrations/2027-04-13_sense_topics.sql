-- The topic of a word belongs to its meaning, not to the video it is said in (web docs/thiet-ke-chu-de.md, CD01).
--   lex_sense_topics            a meaning and its topics (nutritious = food, health). No row = a general word (focus).
--   lex_senses.topics_checked   someone on the team saved its topics in the admin: lexicon_sync.mjs then leaves them alone.
-- The topics themselves are data: made on local, carried by database/tools/lexicon_sync.mjs.
-- Rollback: rollback/2027-04-13_sense_topics.down.sql
BEGIN;
CREATE TABLE IF NOT EXISTS lex_sense_topics (
	sense_id uuid NOT NULL REFERENCES lex_senses(id) ON DELETE CASCADE,
	topic text NOT NULL REFERENCES video_topics(code) ON UPDATE CASCADE ON DELETE CASCADE,
	PRIMARY KEY (sense_id, topic)
);
CREATE INDEX IF NOT EXISTS lex_sense_topics_topic_idx ON lex_sense_topics (topic);
ALTER TABLE lex_senses ADD COLUMN IF NOT EXISTS topics_checked boolean NOT NULL DEFAULT false;
COMMIT;
