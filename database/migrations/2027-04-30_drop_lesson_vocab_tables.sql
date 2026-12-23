-- The lessons' old lists. Every item has its place in the shared store (lesson_items); nothing reads these tables.
BEGIN;
DO $$ BEGIN
	IF to_regclass('el_vocab') IS NULL THEN RETURN; END IF;
	IF EXISTS (SELECT 1 FROM el_vocab v WHERE NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.el_lesson_id = v.lesson_id AND o.n = v.n AND o.sense_id IS NOT NULL))
		OR EXISTS (SELECT 1 FROM il_vocab v WHERE NOT EXISTS (SELECT 1 FROM lesson_items i WHERE i.id = v.id)) THEN
		RAISE EXCEPTION 'an item of el_vocab or il_vocab has no place in the shared store yet';
	END IF;
END $$;
DELETE FROM il_translations WHERE key LIKE 'vocab:%';
DELETE FROM el_translations WHERE key LIKE 'vocab:%';
DROP TABLE IF EXISTS el_vocab;
DROP TABLE IF EXISTS il_vocab;
COMMIT;
