-- =====================================================================
-- Shared lines per video, step 3: subtitles (docs/shared-transcript-spec.md).
--
-- One translation per line and language, in video_line_translations (fresh while source_hash = md5(line text);
-- a stale one is hidden from learners). Moved here:
--   il_sentences.sub                      -> vi-VN of the sentence's line
--   il_translations key 's<n>:sub'        -> that language of the line
--   el_line_subs (lesson, lang, start_ms) -> that language of the video's line starting there
-- Intensive wins where both features subtitled the same line.
--
-- il_sentences_v.sub is now the fresh vi-VN of the line (sub_any: also a stale one, for the team).
-- The old columns stay until the clean-up phase; while il_write.py / el_write.py still write them, triggers
-- copy each write to the line (never over a translation a person wrote: origin 'human').
-- Run after 2027-01-09_shared_lines_el.sql.
-- =====================================================================

-- Applied once: a second run would put back older functions and subtitles, so it does nothing
SELECT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'line_sub_put') AS applied \gset
\if :applied
\echo '2027-01-10_shared_subs: already applied'
\else

BEGIN;

CREATE OR REPLACE FUNCTION line_sub_put(line uuid, lang text, sub text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
	IF line IS NULL OR btrim(coalesce(sub, '')) = '' THEN RETURN; END IF;
	INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
	SELECT vl.id, lang, btrim(sub), md5(vl.text), 'ai' FROM video_lines vl
	WHERE vl.id = line AND EXISTS (SELECT 1 FROM languages g WHERE g.code = lang)
	ON CONFLICT (line_id, languages_code) DO UPDATE SET text = EXCLUDED.text, source_hash = EXCLUDED.source_hash, date_updated = now()
		WHERE video_line_translations.origin <> 'human';
END $$;

-- Existing subtitles
SELECT count(line_sub_put(s.line_id, 'vi-VN', s.sub)) AS il_vi FROM il_sentences s WHERE btrim(coalesce(s.sub, '')) <> '';
SELECT count(line_sub_put(s.line_id, t.lang, t.text)) AS il_other FROM il_translations t
	JOIN il_sentences s ON s.lesson_id = t.lesson_id AND t.key = 's' || s.n || ':sub';
INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
SELECT DISTINCT ON (vl.id, s.lang) vl.id, s.lang, btrim(s.text), md5(vl.text), 'ai'
FROM el_line_subs s
JOIN el_lessons l ON l.id = s.lesson_id
JOIN video_lines vl ON vl.source_video_id = l.source_video_id AND vl.kind = 'sentence' AND vl.start_ms = s.start_ms
JOIN languages g ON g.code = s.lang
WHERE btrim(s.text) <> ''
ORDER BY vl.id, s.lang, l.date_created
ON CONFLICT (line_id, languages_code) DO NOTHING;

-- The view reads the line's translation
DROP VIEW IF EXISTS il_sentences_v;
CREATE VIEW il_sentences_v AS
SELECT s.id, s.lesson_id, s.n, s.part,
	coalesce(vl.start_ms, s.start_ms) AS start_ms,
	coalesce(vl.end_ms, s.end_ms) AS end_ms,
	coalesce(vl.text, s.text) AS text,
	CASE WHEN t.source_hash = md5(vl.text) THEN t.text END AS sub,
	s.traps, s.key_words, s.line_id,
	t.text AS sub_any,
	(t.id IS NOT NULL AND t.source_hash <> md5(vl.text)) AS sub_stale
FROM il_sentences s
LEFT JOIN video_lines vl ON vl.id = s.line_id
LEFT JOIN video_line_translations t ON t.line_id = vl.id AND t.languages_code = 'vi-VN';

-- Writes of the old columns (tools) reach the line. Named to run after il_sentences_line (BEFORE) has set line_id.
CREATE OR REPLACE FUNCTION il_sentence_sub() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' OR NEW.sub IS DISTINCT FROM OLD.sub THEN PERFORM line_sub_put(NEW.line_id, 'vi-VN', NEW.sub); END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS il_sentences_sub ON il_sentences;
CREATE TRIGGER il_sentences_sub AFTER INSERT OR UPDATE OF sub ON il_sentences FOR EACH ROW EXECUTE FUNCTION il_sentence_sub();

CREATE OR REPLACE FUNCTION el_line_sub_copy() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM line_sub_put(vl.id, NEW.lang, NEW.text) FROM el_lessons l
	JOIN video_lines vl ON vl.source_video_id = l.source_video_id AND vl.kind = 'sentence' AND vl.start_ms = NEW.start_ms
	WHERE l.id = NEW.lesson_id;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS el_line_subs_copy ON el_line_subs;
CREATE TRIGGER el_line_subs_copy AFTER INSERT OR UPDATE ON el_line_subs FOR EACH ROW EXECUTE FUNCTION el_line_sub_copy();

-- A new Intensive line takes the place of the transcript lines it covers even when they carry a machine
-- subtitle (the sentence brings its own); lines a person edited or translated stay.
CREATE OR REPLACE FUNCTION il_sentence_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE vid uuid; k text := lower(regexp_replace(NEW.text, '[^A-Za-z0-9'' ]', '', 'g'));
BEGIN
	IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
	SELECT source_video_id INTO vid FROM il_lessons WHERE id = NEW.lesson_id;
	IF NEW.line_id IS NULL OR NOT EXISTS (SELECT 1 FROM video_lines WHERE id = NEW.line_id) THEN
		SELECT id INTO NEW.line_id FROM video_lines
		WHERE source_video_id = vid AND kind = 'sentence' AND abs(start_ms - NEW.start_ms) <= 300
			AND lower(regexp_replace(text, '[^A-Za-z0-9'' ]', '', 'g')) = k
		ORDER BY abs(start_ms - NEW.start_ms) LIMIT 1;
		IF NEW.line_id IS NULL THEN
			INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified)
			VALUES (vid, 'sentence', NEW.start_ms, NEW.end_ms, NEW.text, 'manual', true)
			RETURNING id INTO NEW.line_id;
			DELETE FROM video_lines vl WHERE vl.source_video_id = vid AND vl.kind = 'sentence' AND vl.origin = 'asr' AND vl.id <> NEW.line_id
				AND (vl.start_ms + vl.end_ms) / 2 >= NEW.start_ms AND (vl.start_ms + vl.end_ms) / 2 < NEW.end_ms
				AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id)
				AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id AND t.origin = 'human');
		END IF;
	ELSIF TG_OP = 'UPDATE' AND (NEW.text, NEW.start_ms, NEW.end_ms) IS DISTINCT FROM (OLD.text, OLD.start_ms, OLD.end_ms) THEN
		UPDATE video_lines SET text = NEW.text, start_ms = NEW.start_ms, end_ms = NEW.end_ms, date_updated = now(),
			origin = CASE WHEN origin = 'asr' THEN 'edit' ELSE origin END
		WHERE id = NEW.line_id;
	END IF;
	RETURN NEW;
END $$;

COMMIT;
\endif

-- Down: DROP TRIGGER el_line_subs_copy ON el_line_subs; DROP FUNCTION el_line_sub_copy();
-- DROP TRIGGER il_sentences_sub ON il_sentences; DROP FUNCTION il_sentence_sub(); DROP FUNCTION line_sub_put(uuid, text, text);
-- DELETE FROM video_line_translations t USING video_lines vl WHERE vl.id = t.line_id AND vl.kind = 'sentence';
-- re-create il_sentences_v from 2027-01-08 and il_sentence_line() from 2027-01-09.
