-- A level per meaning, and the word store's links made strict. No meaning gets a level here: they come in reviewed batches
-- (docs/chuan-du-lieu-tu-vung.md). lex_entries.cefr stays what decides who is taught a word until then.
-- Rollback: rollback/2027-04-19_sense_cefr.down.sql
BEGIN;
ALTER TABLE lex_senses ADD COLUMN cefr text, ADD COLUMN cefr_source text, ADD COLUMN cefr_reviewed boolean NOT NULL DEFAULT false,
	ADD CONSTRAINT lex_senses_cefr_check CHECK (cefr IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
	-- a level always says where it comes from
	ADD CONSTRAINT lex_senses_cefr_source_check CHECK ((cefr IS NULL) = (cefr_source IS NULL) AND (cefr IS NOT NULL OR NOT cefr_reviewed));
COMMENT ON COLUMN lex_senses.cefr IS 'Level of this meaning. NULL = not assessed; never copied from the word';
COMMENT ON COLUMN lex_entries.cefr IS 'Who is taught this word (NULL = nobody). Not the level of each of its meanings: lex_senses.cefr';
ALTER TABLE lex_entries ADD CONSTRAINT lex_entries_cefr_check CHECK (cefr IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2'));
-- One name per part of speech: intj was the same as interj
UPDATE lex_senses SET pos = 'interj' WHERE pos = 'intj';
ALTER TABLE lex_senses ADD CONSTRAINT lex_senses_pos_check CHECK (pos IN ('noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'interj', 'num', 'phrase', 'proverb'));
-- A place and a suggestion point at a meaning of their own word, never of another
ALTER TABLE lex_senses ADD CONSTRAINT lex_senses_id_entry_key UNIQUE (id, entry_id);
ALTER TABLE lex_occurrences DROP CONSTRAINT lex_occurrences_sense_id_fkey,
	ADD CONSTRAINT lex_occurrences_sense_id_fkey FOREIGN KEY (sense_id, entry_id) REFERENCES lex_senses (id, entry_id) ON DELETE SET NULL (sense_id);
ALTER TABLE lex_suggestions DROP CONSTRAINT lex_suggestions_sense_id_fkey,
	ADD CONSTRAINT lex_suggestions_sense_id_fkey FOREIGN KEY (sense_id, entry_id) REFERENCES lex_senses (id, entry_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS lex_occurrences_sense ON lex_occurrences (sense_id) WHERE sense_id IS NOT NULL;
COMMIT;
