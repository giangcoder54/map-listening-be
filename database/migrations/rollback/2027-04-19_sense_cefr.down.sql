-- Undo 2027-04-19_sense_cefr.sql. Levels given to meanings since then are lost: dump lex_senses (id, cefr, cefr_source, cefr_reviewed) first.
-- intj stays interj (same thing, both were shown as "thán từ").
BEGIN;
DROP INDEX lex_occurrences_sense;
ALTER TABLE lex_occurrences DROP CONSTRAINT lex_occurrences_sense_id_fkey,
	ADD CONSTRAINT lex_occurrences_sense_id_fkey FOREIGN KEY (sense_id) REFERENCES lex_senses (id) ON DELETE SET NULL;
ALTER TABLE lex_suggestions DROP CONSTRAINT lex_suggestions_sense_id_fkey,
	ADD CONSTRAINT lex_suggestions_sense_id_fkey FOREIGN KEY (sense_id) REFERENCES lex_senses (id) ON DELETE CASCADE;
ALTER TABLE lex_senses DROP CONSTRAINT lex_senses_id_entry_key, DROP CONSTRAINT lex_senses_pos_check,
	DROP COLUMN cefr, DROP COLUMN cefr_source, DROP COLUMN cefr_reviewed;
ALTER TABLE lex_entries DROP CONSTRAINT lex_entries_cefr_check;
COMMENT ON COLUMN lex_entries.cefr IS NULL;
COMMIT;
