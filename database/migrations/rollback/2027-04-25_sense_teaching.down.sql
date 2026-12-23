-- Undo of 2027-04-25_sense_teaching.sql. Loses the pronunciations kept per meaning, the stop-teaching marks and which meaning a
-- merged one belongs to: undo the content batches first (database/content/*.undo.sql). Places already given to other
-- meanings stay, because a session may point at them.
BEGIN;
DROP FUNCTION IF EXISTS ensure_sense_places(uuid);
DROP INDEX IF EXISTS lex_senses_merged;
ALTER TABLE lex_senses DROP CONSTRAINT IF EXISTS lex_senses_merged_check, DROP COLUMN IF EXISTS merged_into, DROP COLUMN IF EXISTS teach,
	DROP COLUMN IF EXISTS ipa_source, DROP COLUMN IF EXISTS ipa_variants, DROP COLUMN IF EXISTS ipa_us;
ALTER TABLE lex_entries DROP COLUMN IF EXISTS ipa_source, DROP COLUMN IF EXISTS ipa_variants;
COMMIT;
