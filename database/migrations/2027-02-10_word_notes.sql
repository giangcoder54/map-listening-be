-- How a new word is used, shown after the learner guesses it: what it means in the very sentence they heard (note)
-- and the words it often goes with (usage: [{"en": "...", "tr": "..."}]). One row per place and language.
BEGIN;
CREATE TABLE IF NOT EXISTS lex_notes (
  occurrence_id uuid NOT NULL REFERENCES lex_occurrences(id) ON DELETE CASCADE,
  lang          text NOT NULL,
  note          text,
  usage         jsonb NOT NULL DEFAULT '[]',
  date_updated  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (occurrence_id, lang)
);
COMMIT;
