-- One place for what a video says (docs/DOT-1-NGHIEM-THU-TRANSCRIPT.md, step 1 of 2: new paths, data moved).
--   video_lines (kind sentence) + video_line_translations = the words, times and translations of a video. Nothing else is edited.
--   listening_clips.transcript / cues = a clip's own words with its [answer]; its caption lines are BUILT from them here.
--   test_questions.heard = a quote of the linked lines, kept right by the database when a line changes.
--   source_videos.transcript = the import. Lines are made from it (ensure_lines); no learner screen reads it.
-- Step 2 (2027-04-15) drops the copies.
BEGIN;

-- 1. Find or make the line of a sentence. Writers used to insert il_sentences.text and a trigger did this
CREATE OR REPLACE FUNCTION line_at(vid uuid, from_ms integer, to_ms integer, words text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE found uuid; said text := btrim(regexp_replace(coalesce(words, ''), '\s+', ' ', 'g'));
BEGIN
	IF vid IS NULL OR said = '' OR from_ms IS NULL OR to_ms IS NULL OR to_ms <= from_ms THEN
		RAISE EXCEPTION 'line_at: video, words and a time range are needed' USING ERRCODE = '23514';
	END IF;
	SELECT id INTO found FROM video_lines WHERE source_video_id = vid AND kind = 'sentence' AND abs(start_ms - from_ms) <= 300 AND qwords(text) = qwords(said)
	ORDER BY abs(start_ms - from_ms) LIMIT 1;
	IF found IS NOT NULL THEN RETURN found; END IF;
	INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified) VALUES (vid, 'sentence', from_ms, to_ms, said, 'manual', true) RETURNING id INTO found;
	-- the imported lines it replaces, unless something uses them
	DELETE FROM video_lines vl WHERE vl.source_video_id = vid AND vl.kind = 'sentence' AND vl.origin = 'asr' AND vl.id <> found
		AND (vl.start_ms + vl.end_ms) / 2 >= from_ms AND (vl.start_ms + vl.end_ms) / 2 < to_ms
		AND NOT EXISTS (SELECT 1 FROM il_sentences x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM question_lines x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM lex_occurrences x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM diag_items x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines x WHERE x.line_id = vl.id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id AND t.origin = 'human');
	RETURN found;
END $$;

-- 2. Intensive reads the line only: same columns, no fallback to the sentence's own copy
CREATE OR REPLACE VIEW il_sentences_v AS
SELECT s.id, s.lesson_id, s.n, s.part, vl.start_ms, vl.end_ms, vl.text,
	CASE WHEN t.source_hash::text = md5(vl.text) THEN t.text END AS sub,
	s.traps, s.key_words, s.line_id, t.text AS sub_any,
	t.id IS NOT NULL AND t.source_hash::text <> md5(vl.text) AS sub_stale,
	s.accent, s.wpm, s.dictate_alone, s.dictate_run
FROM il_sentences s JOIN video_lines vl ON vl.id = s.line_id
LEFT JOIN video_line_translations t ON t.line_id = vl.id AND t.languages_code::text = 'vi-VN';

-- The sentence kept with a learner's answer: the line, not the old copy
CREATE OR REPLACE FUNCTION il_result_answer_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' OR NEW.typed IS DISTINCT FROM OLD.typed OR NEW.slow_typed IS DISTINCT FROM OLD.slow_typed THEN
		SELECT line->>'text' INTO NEW.answer_text
		FROM il_attempt_versions av JOIN il_delivered_versions v ON v.hash = av.version_hash
		CROSS JOIN LATERAL jsonb_array_elements(v.content->'sentences') AS lines(line)
		WHERE av.attempt_id = NEW.attempt_id AND line->>'id' = NEW.sentence_id::text;
		IF NOT FOUND THEN
			SELECT vl.text INTO NEW.answer_text FROM il_sentences s JOIN video_lines vl ON vl.id = s.line_id WHERE s.id = NEW.sentence_id;
		END IF;
	END IF;
	RETURN NEW;
END $$;

-- A deleted sentence takes its line only when nothing uses it (word examples were missing from the list)
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM lex_occurrences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;

-- 3. A new import: lines that a question, a word or a clip uses are kept and the video is marked for a person to look at
CREATE OR REPLACE FUNCTION video_lines_transcript_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE blocked_constraint text;
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)
				OR EXISTS (SELECT 1 FROM question_lines q WHERE q.line_id = vl.id) OR EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM il_lessons l WHERE l.source_video_id = NEW.id AND l.status = 'published')
		OR EXISTS (SELECT 1 FROM el_lessons l WHERE l.source_video_id = NEW.id AND l.status = 'published')
		OR EXISTS (SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = NEW.id AND u.pool = 'test') THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	BEGIN
		DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
			AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
		PERFORM video_lines_fill(NEW.id);
	EXCEPTION WHEN check_violation THEN
		GET STACKED DIAGNOSTICS blocked_constraint = CONSTRAINT_NAME;
		IF blocked_constraint IS DISTINCT FROM 'published_transcript_review' THEN RAISE; END IF;
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
	END;
	RETURN NEW;
END $$;

-- 4. Clips. Words without the [answer] marks and the ">>" of a new speaker
CREATE OR REPLACE FUNCTION clip_said(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
	SELECT btrim(regexp_replace(translate(replace(coalesce(t, ''), '>>', ''), '[]', ''), '\s+', ' ', 'g')) $$;
CREATE OR REPLACE FUNCTION clip_key(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT array_to_string(qwords(clip_said(t)), '') $$;

-- What a clip shows, line by line: its cues, else its transcript as one line
CREATE OR REPLACE FUNCTION clip_items(cid uuid) RETURNS TABLE (sort integer, start_ms integer, end_ms integer, said text) LANGUAGE sql STABLE AS $$
	WITH c AS (SELECT * FROM listening_clips WHERE id = cid),
	x AS (
		SELECT e.o AS o, round((e.v->>'start')::numeric * 1000)::int AS s, clip_said(e.v->>'text') AS t, round(c.end_time::numeric * 1000)::int AS z
		FROM c CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.cues) = 'array' THEN c.cues ELSE '[]'::jsonb END) WITH ORDINALITY e(v, o)
		UNION ALL
		SELECT 1, round(c.start_time::numeric * 1000)::int, clip_said(c.transcript), round(c.end_time::numeric * 1000)::int
		FROM c WHERE jsonb_typeof(c.cues) IS DISTINCT FROM 'array' OR jsonb_array_length(c.cues) = 0
	)
	SELECT (row_number() OVER (ORDER BY o) - 1)::int, greatest(coalesce(s, 0), 0), greatest(coalesce(lead(s) OVER (ORDER BY o), z, 0), coalesce(s, 0) + 100), t FROM x WHERE t <> '' $$;

-- The clip's caption lines follow its words. A line of the same video with the same words within 4 s is shared (its translation too).
-- `again`: also rebuild when the words are right but cut differently. Returns whether it rebuilt
CREATE OR REPLACE FUNCTION clip_lines_sync(cid uuid, again boolean DEFAULT false) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE vid uuid; have text; want text; elsewhere boolean; r record; line uuid;
BEGIN
	SELECT source_video_id INTO vid FROM listening_clips WHERE id = cid;
	IF vid IS NULL THEN RETURN false; END IF;
	SELECT string_agg(clip_key(i.said), '|' ORDER BY i.sort) INTO want FROM clip_items(cid) i;
	IF replace(coalesce(want, ''), '|', '') = '' THEN RETURN false; END IF;
	SELECT string_agg(clip_key(v.text), '|' ORDER BY l.sort), bool_or(v.source_video_id <> vid) INTO have, elsewhere
	FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id WHERE l.clip_id = cid;
	IF NOT coalesce(elsewhere, false) AND (have = want OR (NOT again AND replace(have, '|', '') = replace(want, '|', ''))) THEN RETURN false; END IF;
	DELETE FROM listening_clip_lines WHERE clip_id = cid;
	FOR r IN SELECT * FROM clip_items(cid) ORDER BY sort LOOP
		SELECT v.id INTO line FROM video_lines v WHERE v.source_video_id = vid AND v.kind = 'caption' AND abs(v.start_ms - r.start_ms) <= 4000 AND clip_key(v.text) = clip_key(r.said)
		ORDER BY abs(v.start_ms - r.start_ms), v.id LIMIT 1;
		IF line IS NULL THEN
			INSERT INTO video_lines (source_video_id, start_ms, end_ms, text, origin) VALUES (vid, r.start_ms, r.end_ms, r.said, 'edit') RETURNING id INTO line;
		END IF;
		INSERT INTO listening_clip_lines (clip_id, line_id, sort, partial) VALUES (cid, line, r.sort, false);
	END LOOP;
	RETURN true;
END $$;

CREATE OR REPLACE FUNCTION clip_words_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF jsonb_typeof(NEW.cues) = 'array' AND jsonb_array_length(NEW.cues) > 0
		AND clip_key(NEW.transcript) <> (SELECT coalesce(string_agg(clip_key(e.v->>'text'), '' ORDER BY e.o), '') FROM jsonb_array_elements(NEW.cues) WITH ORDINALITY e(v, o)) THEN
		RAISE EXCEPTION 'Lời thoại của clip khác các dòng phụ đề của nó' USING ERRCODE = '23514', CONSTRAINT = 'clip_words_match';
	END IF;
	RETURN NEW;
END $$;
CREATE TRIGGER listening_clips_words_check BEFORE INSERT OR UPDATE OF transcript, cues ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_words_check();

CREATE OR REPLACE FUNCTION clip_lines_trg() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM clip_lines_sync(NEW.id); RETURN NULL; END $$;
CREATE TRIGGER listening_clips_lines AFTER INSERT OR UPDATE OF transcript, cues, source_video_id ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_lines_trg();

-- 5. The quote of a test question follows its lines
CREATE OR REPLACE FUNCTION test_heard_follow() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM set_config('gl.qlines', '1', true);
	UPDATE test_questions q SET heard = j.said
	FROM (SELECT k.source_id, string_agg(v.text, ' ' ORDER BY v.start_ms) AS said FROM question_lines k JOIN video_lines v ON v.id = k.line_id
		WHERE k.source = 'test_question' AND k.source_id IN (SELECT source_id FROM question_lines WHERE source = 'test_question' AND line_id = NEW.id) GROUP BY 1) j
	WHERE q.id = j.source_id AND position(' ' || array_to_string(qwords(q.heard), ' ') || ' ' IN ' ' || array_to_string(qwords(j.said), ' ') || ' ') = 0;
	PERFORM set_config('gl.qlines', '', true);
	RETURN NULL;
END $$;
CREATE TRIGGER video_lines_test_heard AFTER UPDATE OF text ON video_lines FOR EACH ROW WHEN (NEW.kind = 'sentence' AND NEW.text IS DISTINCT FROM OLD.text) EXECUTE FUNCTION test_heard_follow();

-- 6. Translations written beside a word's clip go to the shared line. Where the line already has one, that one is what learners see: it stays
INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
SELECT DISTINCT ON (o.line_id) o.line_id, 'vi-VN', btrim(o.line_tr), md5(v.text), 'ai'
FROM lex_occurrences o JOIN video_lines v ON v.id = o.line_id WHERE btrim(coalesce(o.line_tr, '')) <> '' ORDER BY o.line_id, o.id
ON CONFLICT (line_id, languages_code) DO NOTHING;

COMMIT;
