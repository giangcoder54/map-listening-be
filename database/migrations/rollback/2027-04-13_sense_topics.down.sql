-- Undo 2027-04-13_sense_topics.sql. The topics of words are lost; run lexicon_sync's file again after re-applying.
BEGIN;
DROP TABLE IF EXISTS lex_sense_topics;
ALTER TABLE lex_senses DROP COLUMN IF EXISTS topics_checked;
COMMIT;
