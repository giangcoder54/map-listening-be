-- How many times a lesson was finished, kept on the lesson. The lesson cards counted every learner's finished
-- attempts of every lesson on every visit, so the lobby slowed down as the history grew.
-- plays = il_attempts / el_attempts rows with finished_at, kept by triggers (finish, delete, any writer).
-- A counter, not content: database/tools/content_sync.mjs does not send it.
-- Safe to run again: it recounts.

BEGIN;

ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS plays integer NOT NULL DEFAULT 0;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS plays integer NOT NULL DEFAULT 0;

-- TG_ARGV[0] = the lessons table
CREATE OR REPLACE FUNCTION lesson_plays_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP <> 'INSERT' AND OLD.finished_at IS NOT NULL
		AND (TG_OP = 'DELETE' OR NEW.finished_at IS NULL OR NEW.lesson_id <> OLD.lesson_id) THEN
		EXECUTE format('UPDATE %I SET plays = greatest(plays - 1, 0) WHERE id = $1', TG_ARGV[0]) USING OLD.lesson_id;
	END IF;
	IF TG_OP <> 'DELETE' AND NEW.finished_at IS NOT NULL
		AND (TG_OP = 'INSERT' OR OLD.finished_at IS NULL OR NEW.lesson_id <> OLD.lesson_id) THEN
		EXECUTE format('UPDATE %I SET plays = plays + 1 WHERE id = $1', TG_ARGV[0]) USING NEW.lesson_id;
	END IF;
	RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS il_attempts_plays ON il_attempts;
CREATE TRIGGER il_attempts_plays AFTER INSERT OR DELETE OR UPDATE OF finished_at, lesson_id ON il_attempts
	FOR EACH ROW EXECUTE FUNCTION lesson_plays_count('il_lessons');
DROP TRIGGER IF EXISTS el_attempts_plays ON el_attempts;
CREATE TRIGGER el_attempts_plays AFTER INSERT OR DELETE OR UPDATE OF finished_at, lesson_id ON el_attempts
	FOR EACH ROW EXECUTE FUNCTION lesson_plays_count('el_lessons');

UPDATE il_lessons l SET plays = c.n FROM (
	SELECT x.id, count(a.id)::int AS n FROM il_lessons x LEFT JOIN il_attempts a ON a.lesson_id = x.id AND a.finished_at IS NOT NULL GROUP BY x.id
) c WHERE c.id = l.id AND l.plays <> c.n;
UPDATE el_lessons l SET plays = c.n FROM (
	SELECT x.id, count(a.id)::int AS n FROM el_lessons x LEFT JOIN el_attempts a ON a.lesson_id = x.id AND a.finished_at IS NOT NULL GROUP BY x.id
) c WHERE c.id = l.id AND l.plays <> c.n;

COMMIT;

-- Down:
-- DROP TRIGGER il_attempts_plays ON il_attempts; DROP TRIGGER el_attempts_plays ON el_attempts;
-- DROP FUNCTION lesson_plays_count();
-- ALTER TABLE il_lessons DROP COLUMN plays; ALTER TABLE el_lessons DROP COLUMN plays;
