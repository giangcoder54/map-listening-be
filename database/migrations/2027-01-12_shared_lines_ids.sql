-- =====================================================================
-- Shared lines per video, step 5: the same id for the same line on every machine.
--
-- 2027-01-08..11 make the sentence lines on each database by themselves. With random ids the server and local
-- held the same line under two ids, and database/tools/content_sync.mjs (which matches rows by id) sent every
-- line again. From here:
--   a sentence line's id      = md5(video, start_ms when the line was made)
--   a line translation's id   = md5(line id, language)
-- Existing lines and translations are renamed once; new ones get their id from a trigger, whoever inserts them
-- (migration, trigger, app, plain SQL). An id given with the row is kept. Caption lines keep random ids.
-- An id never changes after that: editing a line's start keeps its id.
--
-- Run after 2027-01-11. Safe to run again: it does nothing once the functions below exist.
-- =====================================================================

SELECT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'video_line_id') AS applied \gset
\if :applied
\echo '2027-01-12_shared_lines_ids: already applied'
\else

BEGIN;

CREATE FUNCTION video_line_id(vid uuid, start_ms integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT md5('video_line:' || vid || ':' || start_ms)::uuid $$;

CREATE FUNCTION video_line_translation_id(line uuid, lang text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT md5('video_line_translation:' || line || ':' || lang)::uuid $$;

-- Existing rows. Two lines of one video starting at the same ms: the later ones (by text) take a numbered key
CREATE TEMP TABLE _ids ON COMMIT DROP AS
SELECT id AS old_id,
	CASE WHEN k = 1 THEN video_line_id(source_video_id, start_ms)
		ELSE md5('video_line:' || source_video_id || ':' || start_ms || ':' || k)::uuid END AS new_id
FROM (SELECT id, source_video_id, start_ms,
		row_number() OVER (PARTITION BY source_video_id, start_ms ORDER BY text, end_ms, id) AS k
	FROM video_lines WHERE kind = 'sentence') x;
DELETE FROM _ids WHERE old_id = new_id;
CREATE UNIQUE INDEX ON _ids (old_id);
ANALYZE _ids;

ALTER TABLE il_sentences DROP CONSTRAINT il_sentences_line_id_fkey;
ALTER TABLE video_line_translations DROP CONSTRAINT video_line_translations_line_id_fkey;
ALTER TABLE listening_clip_lines DROP CONSTRAINT listening_clip_lines_line_id_fkey;

UPDATE video_lines v SET id = m.new_id FROM _ids m WHERE v.id = m.old_id;
UPDATE video_line_translations t SET line_id = m.new_id FROM _ids m WHERE t.line_id = m.old_id;
UPDATE listening_clip_lines c SET line_id = m.new_id FROM _ids m WHERE c.line_id = m.old_id;
UPDATE il_sentences s SET line_id = m.new_id FROM _ids m WHERE s.line_id = m.old_id;
UPDATE video_line_translations t SET id = video_line_translation_id(t.line_id, t.languages_code)
FROM video_lines v WHERE v.id = t.line_id AND v.kind = 'sentence' AND t.id <> video_line_translation_id(t.line_id, t.languages_code);

ALTER TABLE il_sentences ADD CONSTRAINT il_sentences_line_id_fkey
	FOREIGN KEY (line_id) REFERENCES video_lines(id) ON DELETE SET NULL;
ALTER TABLE video_line_translations ADD CONSTRAINT video_line_translations_line_id_fkey
	FOREIGN KEY (line_id) REFERENCES video_lines(id) ON DELETE CASCADE;
ALTER TABLE listening_clip_lines ADD CONSTRAINT listening_clip_lines_line_id_fkey
	FOREIGN KEY (line_id) REFERENCES video_lines(id) ON DELETE CASCADE;

-- New rows. No column default: an id that arrives empty is made here
CREATE FUNCTION video_line_new_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.id IS NULL THEN
		IF NEW.kind = 'sentence' THEN NEW.id := video_line_id(NEW.source_video_id, NEW.start_ms); END IF;
		-- a caption, or the id is held by a line made at this start and moved or kept beside this one
		IF NEW.id IS NULL OR EXISTS (SELECT 1 FROM video_lines WHERE id = NEW.id) THEN NEW.id := gen_random_uuid(); END IF;
	END IF;
	RETURN NEW;
END $$;
ALTER TABLE video_lines ALTER COLUMN id DROP DEFAULT;
CREATE TRIGGER video_lines_new_id BEFORE INSERT ON video_lines FOR EACH ROW EXECUTE FUNCTION video_line_new_id();

CREATE FUNCTION video_line_translation_new_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.id IS NULL THEN NEW.id := video_line_translation_id(NEW.line_id, NEW.languages_code); END IF;
	RETURN NEW;
END $$;
ALTER TABLE video_line_translations ALTER COLUMN id DROP DEFAULT;
CREATE TRIGGER video_line_translations_new_id BEFORE INSERT ON video_line_translations FOR EACH ROW EXECUTE FUNCTION video_line_translation_new_id();

COMMIT;
\endif

-- Down:
-- DROP TRIGGER video_lines_new_id ON video_lines; DROP TRIGGER video_line_translations_new_id ON video_line_translations;
-- DROP FUNCTION video_line_new_id(); DROP FUNCTION video_line_translation_new_id();
-- DROP FUNCTION video_line_id(uuid, integer); DROP FUNCTION video_line_translation_id(uuid, text);
-- ALTER TABLE video_lines ALTER COLUMN id SET DEFAULT gen_random_uuid();
-- ALTER TABLE video_line_translations ALTER COLUMN id SET DEFAULT gen_random_uuid();
-- (renamed ids stay: nothing outside these tables holds them)
