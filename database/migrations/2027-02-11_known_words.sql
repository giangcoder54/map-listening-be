-- "I know this word": a new word the learner skips. It is never taught to them again and never joins their review.
BEGIN;
CREATE TABLE IF NOT EXISTS lex_known (
  user_id      uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
  entry_id     uuid NOT NULL REFERENCES lex_entries(id) ON DELETE CASCADE,
  date_created timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, entry_id)
);
COMMIT;
