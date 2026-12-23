-- More videos for one meaning of a word (web docs/ke-hoach-hoc-tap.md, step 4; admin "Câu ở video khác").
--   lex_occurrences owner_type 'example'   a sentence of another video that says the word in this meaning, listened to and
--     accepted by a person. owner_id = the line. Used when an old word is reviewed; new words are still taught only at the
--     'el_lesson' and 'word' places, which have the usage notes.
--   lex_example_checks   the sentences suggested for a meaning and what a person decided; a refused one never comes back
-- Rollback: rollback/2027-04-22_word_examples.down.sql
BEGIN;
ALTER TABLE lex_occurrences DROP CONSTRAINT lex_occurrences_owner_type_check;
ALTER TABLE lex_occurrences ADD CONSTRAINT lex_occurrences_owner_type_check
	CHECK (owner_type IN ('el_lesson', 'il_sentence', 'll_clip', 'word', 'example'));
ALTER TABLE lex_occurrences ADD CONSTRAINT lex_occurrences_example
	CHECK (owner_type <> 'example' OR (sense_id IS NOT NULL AND line_id IS NOT NULL AND source_video_id IS NOT NULL AND owner_id = line_id));
CREATE UNIQUE INDEX IF NOT EXISTS lex_occurrences_example_once ON lex_occurrences (sense_id, line_id) WHERE owner_type = 'example';

CREATE TABLE IF NOT EXISTS lex_example_checks (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	sense_id     uuid NOT NULL REFERENCES lex_senses(id) ON DELETE CASCADE,
	line_id      uuid NOT NULL REFERENCES video_lines(id) ON DELETE CASCADE,
	verdict      text CHECK (verdict IN ('use', 'no')),
	-- 'read' = refused from the text alone (another meaning), 'heard' = a person listened
	checked_how  text CHECK (checked_how IN ('read', 'heard')),
	checked_by   uuid,
	checked_at   timestamptz,
	date_created timestamptz NOT NULL DEFAULT now(),
	UNIQUE (sense_id, line_id),
	CHECK ((verdict IS NULL) = (checked_at IS NULL)),
	CHECK (verdict IS DISTINCT FROM 'use' OR checked_how = 'heard')
);
CREATE INDEX IF NOT EXISTS lex_example_checks_line ON lex_example_checks (line_id);
COMMIT;
