-- How many goes a lesson has had (finished or not), kept on the lesson like plays (2027-01-14). The "For you"
-- lists counted every learner's goes of every lesson on every visit.
-- starts = il_attempts / el_attempts rows, kept by triggers (start, delete, move, any writer).
-- A counter, not content: database/tools/content_sync.mjs does not send it.
-- Apply before the extension that reads it. Safe to run again: it recounts.

BEGIN;

ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS starts integer NOT NULL DEFAULT 0;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS starts integer NOT NULL DEFAULT 0;

-- TG_ARGV[0] = the lessons table
CREATE OR REPLACE FUNCTION lesson_starts_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'UPDATE' AND NEW.lesson_id = OLD.lesson_id THEN RETURN NULL; END IF;
	IF TG_OP <> 'INSERT' THEN
		EXECUTE format('UPDATE %I SET starts = greatest(starts - 1, 0) WHERE id = $1', TG_ARGV[0]) USING OLD.lesson_id;
	END IF;
	IF TG_OP <> 'DELETE' THEN
		EXECUTE format('UPDATE %I SET starts = starts + 1 WHERE id = $1', TG_ARGV[0]) USING NEW.lesson_id;
	END IF;
	RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS il_attempts_starts ON il_attempts;
CREATE TRIGGER il_attempts_starts AFTER INSERT OR DELETE OR UPDATE OF lesson_id ON il_attempts
	FOR EACH ROW EXECUTE FUNCTION lesson_starts_count('il_lessons');
DROP TRIGGER IF EXISTS el_attempts_starts ON el_attempts;
CREATE TRIGGER el_attempts_starts AFTER INSERT OR DELETE OR UPDATE OF lesson_id ON el_attempts
	FOR EACH ROW EXECUTE FUNCTION lesson_starts_count('el_lessons');

UPDATE il_lessons l SET starts = c.n FROM (
	SELECT x.id, count(a.id)::int AS n FROM il_lessons x LEFT JOIN il_attempts a ON a.lesson_id = x.id GROUP BY x.id
) c WHERE c.id = l.id AND l.starts <> c.n;
UPDATE el_lessons l SET starts = c.n FROM (
	SELECT x.id, count(a.id)::int AS n FROM el_lessons x LEFT JOIN el_attempts a ON a.lesson_id = x.id GROUP BY x.id
) c WHERE c.id = l.id AND l.starts <> c.n;

COMMIT;

-- Down:
-- DROP TRIGGER il_attempts_starts ON il_attempts; DROP TRIGGER el_attempts_starts ON el_attempts;
-- DROP FUNCTION lesson_starts_count();
-- ALTER TABLE il_lessons DROP COLUMN starts; ALTER TABLE el_lessons DROP COLUMN starts;
