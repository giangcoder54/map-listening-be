-- =====================================================================
-- Shared lines per video, step 2: Extensive (docs/shared-transcript-spec.md, phase 2, English only).
--
-- Every video with an Extensive lesson gets its transcript (source_videos.transcript, already rewritten
-- into short lines) as video_lines kind='sentence', origin 'asr'. Where an Intensive sentence already
-- covers that time, the Intensive sentence is the line (it was checked by ear). A line over the standard
-- (more than 18 words or 7 s) is cut in two after a comma or before and/but/so/because/which/that...,
-- the time shared by number of words.
--
--   video_lines.src_start_ms   start of the transcript line it was copied from. Both halves of a cut line
--                              carry it: el_line_subs (keyed by that start) is what the subtitle job maps.
--   video_lines_outdated       videos whose transcript changed after their lines were hand-edited or
--                              translated: lines kept, listed for the team (the Transcript tab shows it)
--
-- Translations are not touched here: el_line_subs and il_sentences.sub stay as they are.
-- =====================================================================

-- Applied once: a second run would put back older functions, so it does nothing
SELECT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'line_cut') AS applied \gset
\if :applied
\echo '2027-01-09_shared_lines_el: already applied'
\else

BEGIN;

ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS src_start_ms integer;

CREATE TABLE IF NOT EXISTS video_lines_outdated (
	source_video_id uuid PRIMARY KEY REFERENCES source_videos(id) ON DELETE CASCADE,
	date_created timestamptz NOT NULL DEFAULT now()
);

-- One line cut to the standard: pieces of at most 18 words and 7 s, cut at the best place near the middle.
-- A line with no good place to cut is kept whole.
CREATE OR REPLACE FUNCTION line_cut(t text, s integer, e integer) RETURNS TABLE (text text, start_ms integer, end_ms integer)
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
	w text[] := regexp_split_to_array(btrim(regexp_replace(t, '\s+', ' ', 'g')), ' ');
	n integer := coalesce(array_length(w, 1), 0);
	best integer := NULL; best_score numeric := NULL; sc numeric; k integer; nxt text; at integer;
BEGIN
	IF n = 0 OR btrim(t) = '' THEN RETURN; END IF;
	IF n <= 18 AND e - s <= 7000 THEN
		text := array_to_string(w, ' '); start_ms := s; end_ms := e; RETURN NEXT; RETURN;
	END IF;
	-- cut after word k: k and n-k both at least 3 words
	FOR k IN 3 .. n - 3 LOOP
		nxt := lower(regexp_replace(w[k + 1], '[^A-Za-z'']', '', 'g'));
		sc := NULL;
		IF w[k] ~ '[.?!]["'')”’]?$' THEN sc := 0;
		ELSIF w[k] ~ '[,;:]["'')”’]?$' OR w[k] ~ '[—–-]$' THEN sc := 1;
		ELSIF nxt IN ('but', 'so', 'because', 'which', 'although', 'though', 'unless', 'whereas') THEN sc := 2;
		ELSIF nxt IN ('that', 'when', 'while', 'if', 'who', 'where', 'until', 'since', 'before', 'after') THEN sc := 2.5;
		ELSIF nxt IN ('and', 'or') THEN sc := 3;
		END IF;
		IF sc IS NOT NULL THEN
			sc := sc + abs(k - n / 2.0) / n * 4;   -- near the middle is better
			IF best_score IS NULL OR sc < best_score THEN best := k; best_score := sc; END IF;
		END IF;
	END LOOP;
	IF best IS NULL THEN
		text := array_to_string(w, ' '); start_ms := s; end_ms := e; RETURN NEXT; RETURN;
	END IF;
	at := s + round((e - s) * best::numeric / n)::integer;
	RETURN QUERY SELECT * FROM line_cut(array_to_string(w[1:best], ' '), s, at);
	RETURN QUERY SELECT * FROM line_cut(array_to_string(w[best + 1:n], ' '), at, e);
END $$;

-- A video's transcript as shared lines, around the sentences it already has (Intensive). Nothing happens when
-- its transcript lines are already there. Returns the number of lines written.
CREATE OR REPLACE FUNCTION video_lines_fill(vid uuid) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE tr jsonb; c jsonb; cs integer; ce integer; ct text; added integer := 0;
BEGIN
	IF EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = vid AND kind = 'sentence' AND origin IN ('asr', 'edit') AND src_start_ms IS NOT NULL) THEN RETURN 0; END IF;
	SELECT transcript INTO tr FROM source_videos WHERE id = vid;
	IF tr IS NULL OR jsonb_typeof(tr) <> 'array' THEN RETURN 0; END IF;
	FOR c IN SELECT x FROM jsonb_array_elements(tr) x LOOP
		IF NOT (c->>'start' ~ '^[0-9]+$' AND c->>'end' ~ '^[0-9]+$') THEN CONTINUE; END IF;
		cs := (c->>'start')::integer; ce := (c->>'end')::integer; ct := btrim(regexp_replace(coalesce(c->>'text', ''), '\s+', ' ', 'g'));
		IF ct = '' OR ce <= cs THEN CONTINUE; END IF;
		-- an Intensive sentence already says this part (its middle falls in one)
		IF EXISTS (SELECT 1 FROM video_lines h WHERE h.source_video_id = vid AND h.kind = 'sentence' AND h.origin = 'manual'
			AND (cs + ce) / 2 >= h.start_ms AND (cs + ce) / 2 < h.end_ms) THEN CONTINUE; END IF;
		INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified, src_start_ms)
		SELECT vid, 'sentence', p.start_ms, p.end_ms, p.text, 'asr', false, cs FROM line_cut(ct, cs, ce) p;
		added := added + 1;
	END LOOP;
	RETURN added;
END $$;

-- A new Extensive lesson (or one moved to another video): its video gets its lines
CREATE OR REPLACE FUNCTION el_lesson_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM video_lines_fill(NEW.source_video_id);
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS el_lessons_lines ON el_lessons;
CREATE TRIGGER el_lessons_lines AFTER INSERT OR UPDATE OF source_video_id ON el_lessons FOR EACH ROW EXECUTE FUNCTION el_lesson_lines();

-- The transcript of a video with lines changed (ASR rewrite, library edit): lines nobody touched are cut again;
-- lines edited by hand or translated are kept and the video is listed in video_lines_outdated
CREATE OR REPLACE FUNCTION video_lines_transcript_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM el_line_subs s JOIN el_lessons l ON l.id = s.lesson_id WHERE l.source_video_id = NEW.id) THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
		AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
	PERFORM video_lines_fill(NEW.id);
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS source_videos_lines ON source_videos;
CREATE TRIGGER source_videos_lines AFTER UPDATE OF transcript ON source_videos FOR EACH ROW EXECUTE FUNCTION video_lines_transcript_changed();

-- Intensive sentences, now that Extensive reads the same lines:
--   a new sentence takes the video's line when it is the same words at about the same time;
--   a new line pushes out the transcript lines it covers (not edited, not translated, not used by Intensive);
--   a deleted sentence leaves its line when the video has an Extensive lesson (its subtitles need it).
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
				AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id);
		END IF;
	ELSIF TG_OP = 'UPDATE' AND (NEW.text, NEW.start_ms, NEW.end_ms) IS DISTINCT FROM (OLD.text, OLD.start_ms, OLD.end_ms) THEN
		UPDATE video_lines SET text = NEW.text, start_ms = NEW.start_ms, end_ms = NEW.end_ms, date_updated = now(),
			origin = CASE WHEN origin = 'asr' THEN 'edit' ELSE origin END
		WHERE id = NEW.line_id;
	END IF;
	RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;

-- Existing Extensive videos
SELECT count(*) AS videos, sum(video_lines_fill(v)) AS lines_copied FROM (SELECT DISTINCT source_video_id AS v FROM el_lessons) x;

COMMIT;
\endif

-- Down:
-- DROP TRIGGER IF EXISTS source_videos_lines ON source_videos; DROP FUNCTION IF EXISTS video_lines_transcript_changed();
-- DROP TRIGGER IF EXISTS el_lessons_lines ON el_lessons; DROP FUNCTION IF EXISTS el_lesson_lines();
-- DELETE FROM video_lines WHERE kind = 'sentence' AND origin IN ('asr', 'edit') AND id NOT IN (SELECT line_id FROM il_sentences WHERE line_id IS NOT NULL);
-- DROP FUNCTION IF EXISTS video_lines_fill(uuid); DROP FUNCTION IF EXISTS line_cut(text, integer, integer);
-- DROP TABLE IF EXISTS video_lines_outdated; ALTER TABLE video_lines DROP COLUMN IF EXISTS src_start_ms;
-- (then re-run the il_sentence_line functions of 2027-01-08_shared_lines.sql)
