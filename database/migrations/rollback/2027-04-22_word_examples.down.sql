BEGIN;
DROP TABLE IF EXISTS lex_example_checks;
DELETE FROM lex_occurrences WHERE owner_type = 'example';
DROP INDEX IF EXISTS lex_occurrences_example_once;
ALTER TABLE lex_occurrences DROP CONSTRAINT IF EXISTS lex_occurrences_example;
ALTER TABLE lex_occurrences DROP CONSTRAINT lex_occurrences_owner_type_check;
ALTER TABLE lex_occurrences ADD CONSTRAINT lex_occurrences_owner_type_check
	CHECK (owner_type IN ('el_lesson', 'il_sentence', 'll_clip', 'word'));
COMMIT;
