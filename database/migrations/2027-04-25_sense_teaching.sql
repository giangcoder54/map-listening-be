-- What a meaning needs of its own to be taught (web docs/chuan-du-lieu-tu-vung.md):
--   ipa_us, ipa_variants, ipa_source   on the word: how it is read; on a meaning: only when that meaning is read differently
--                                      (address, delegate), else empty = the word's. ipa_source: wiktionary-us:<page version>,
--                                      wiktionary: (accent not said there), wiktionary-uk: (read the same in American English); not checked
--                                      when it is empty, 'claude', 'by-word' (put together from each word) or from-uk: (worked out from British)
--   teach                              false = a rare or old meaning: kept in the store, never taught and never a wrong answer
--   merged_into                        this meaning says the same as that one. The row and everything a learner did with it stay;
--                                      the kept meaning counts as learnt too
-- A word's other meanings are taught as well: ensure_sense_places() gives each one a place of its own (owner_type 'word', n = the
-- meaning's number; the word's first place keeps n empty), when it has a level of its own and an example sentence.
-- Rollback: rollback/2027-04-25_sense_teaching.down.sql
BEGIN;
ALTER TABLE lex_entries ADD COLUMN IF NOT EXISTS ipa_variants text[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS ipa_source text;
ALTER TABLE lex_senses ADD COLUMN IF NOT EXISTS ipa_us text, ADD COLUMN IF NOT EXISTS ipa_variants text[] NOT NULL DEFAULT '{}',
	ADD COLUMN IF NOT EXISTS ipa_source text, ADD COLUMN IF NOT EXISTS teach boolean NOT NULL DEFAULT true,
	ADD COLUMN IF NOT EXISTS merged_into uuid REFERENCES lex_senses(id) ON DELETE RESTRICT;
ALTER TABLE lex_senses DROP CONSTRAINT IF EXISTS lex_senses_merged_check;
ALTER TABLE lex_senses ADD CONSTRAINT lex_senses_merged_check CHECK (merged_into IS NULL OR (merged_into <> id AND NOT teach));
CREATE INDEX IF NOT EXISTS lex_senses_merged ON lex_senses (merged_into) WHERE merged_into IS NOT NULL;

CREATE OR REPLACE FUNCTION ensure_sense_places(p_entry uuid) RETURNS integer LANGUAGE sql AS $$
	WITH added AS (
		INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, n, surface)
		SELECT e.id, s.id, 'word', e.id, s.ord, e.lemma
		FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id
		WHERE e.id = p_entry AND e.cefr IS NOT NULL AND s.cefr IS NOT NULL AND s.teach AND s.merged_into IS NULL AND coalesce(s.example_en, '') <> ''
			AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type IN ('el_lesson', 'word'))
		ON CONFLICT DO NOTHING RETURNING 1
	) SELECT count(*)::int FROM added
$$;
COMMIT;
