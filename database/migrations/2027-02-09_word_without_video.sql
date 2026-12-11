-- A word of the "new words" stage does not need a video: owner_type 'word' (owner_id = the entry), heard as its
-- example sentence read aloud by the browser.
BEGIN;
ALTER TABLE lex_occurrences DROP CONSTRAINT IF EXISTS lex_occurrences_owner_type_check;
ALTER TABLE lex_occurrences ADD CONSTRAINT lex_occurrences_owner_type_check CHECK (owner_type IN ('el_lesson', 'il_sentence', 'll_clip', 'word'));
COMMIT;
