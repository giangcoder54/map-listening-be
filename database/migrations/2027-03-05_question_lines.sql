-- One way for every question to say where its answer is spoken (web docs/transcript-architecture-spec.md):
--   question_lines   (source, source_id) -> the shared sentence lines that hold the answer
--   ensure_lines()   cuts the sentences of a stretch of a video (only the stretch a question uses), from the video's transcript
-- Extensive answer times, Intensive gist sentences and test-question quotes keep working: triggers turn them into rows,
-- so every old way of writing stays in step. Safe to run twice.
BEGIN;

CREATE TABLE IF NOT EXISTS question_lines (
	source    text NOT NULL CHECK (source IN ('el_question', 'il_gist', 'test_question')),
	source_id uuid NOT NULL,
	line_id   uuid NOT NULL REFERENCES video_lines(id) ON DELETE RESTRICT,
	PRIMARY KEY (source, source_id, line_id)
);
CREATE INDEX IF NOT EXISTS question_lines_line ON question_lines (line_id);

-- Videos whose sentence lines were cut only where a question needed them
CREATE TABLE IF NOT EXISTS video_lines_partial (source_video_id uuid PRIMARY KEY REFERENCES source_videos(id) ON DELETE CASCADE);

-- Shared lines carry the accent and speed of the sentence too, so no reader needs the old copy
CREATE OR REPLACE VIEW il_sentences_v AS
SELECT s.id,
    s.lesson_id,
    s.n,
    s.part,
    COALESCE(vl.start_ms, s.start_ms) AS start_ms,
    COALESCE(vl.end_ms, s.end_ms) AS end_ms,
    COALESCE(vl.text, s.text) AS text,
        CASE
            WHEN t.source_hash::text = md5(vl.text) THEN t.text
            ELSE NULL::text
        END AS sub,
    s.traps,
    s.key_words,
    s.line_id,
    t.text AS sub_any,
    t.id IS NOT NULL AND t.source_hash::text <> md5(vl.text) AS sub_stale,
    s.accent,
    s.wpm
   FROM il_sentences s
     LEFT JOIN video_lines vl ON vl.id = s.line_id
     LEFT JOIN video_line_translations t ON t.line_id = vl.id AND t.languages_code::text = 'vi-VN'::text;

-- The words of a text, for comparing a quote with a line
CREATE OR REPLACE FUNCTION qwords(t text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
	SELECT coalesce(array_remove(regexp_split_to_array(btrim(regexp_replace(lower(replace(replace(coalesce(t, ''), '’', ''), '''', '')), '[^a-z0-9]+', ' ', 'g')), ' '), ''), '{}'::text[]) $$;

-- The sentences of a video that touch [from_ms, to_ms], cut from its transcript. A cue already cut, or said by a hand-made
-- sentence, is left alone, so it can run again and again. Returns how many cues it cut.
CREATE OR REPLACE FUNCTION ensure_lines(vid uuid, from_ms integer DEFAULT 0, to_ms integer DEFAULT 2147483647) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE tr jsonb; c jsonb; cs integer; ce integer; ct text; added integer := 0; had boolean;
BEGIN
	SELECT transcript INTO tr FROM source_videos WHERE id = vid;
	IF tr IS NULL OR jsonb_typeof(tr) <> 'array' THEN RETURN 0; END IF;
	had := EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = vid AND kind = 'sentence');
	FOR c IN SELECT x FROM jsonb_array_elements(tr) x LOOP
		IF NOT (c->>'start' ~ '^[0-9]+$' AND c->>'end' ~ '^[0-9]+$') THEN CONTINUE; END IF;
		cs := (c->>'start')::integer; ce := (c->>'end')::integer; ct := btrim(regexp_replace(coalesce(c->>'text', ''), '\s+', ' ', 'g'));
		IF ct = '' OR ce <= cs OR ce <= from_ms OR cs >= to_ms THEN CONTINUE; END IF;
		IF EXISTS (SELECT 1 FROM video_lines h WHERE h.source_video_id = vid AND h.kind = 'sentence'
			AND (h.src_start_ms = cs OR (h.origin <> 'asr' AND (cs + ce) / 2 >= h.start_ms AND (cs + ce) / 2 < h.end_ms))) THEN CONTINUE; END IF;
		INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified, src_start_ms)
		SELECT vid, 'sentence', p.start_ms, p.end_ms, p.text, 'asr', false, cs FROM line_cut(ct, cs, ce) p;
		added := added + 1;
	END LOOP;
	IF added > 0 AND NOT had AND (from_ms > 0 OR to_ms < 2147483647) THEN
		INSERT INTO video_lines_partial VALUES (vid) ON CONFLICT DO NOTHING;
	END IF;
	RETURN added;
END $$;

-- A question's lines. mirror: also write the old column the rest of the code still reads (answer times, gist numbers, quote)
CREATE OR REPLACE FUNCTION set_question_lines(src text, qid uuid, ids uuid[], mirror boolean DEFAULT true) RETURNS void LANGUAGE plpgsql AS $$
DECLARE a integer; b integer;
BEGIN
	IF src NOT IN ('el_question', 'il_gist', 'test_question') THEN RAISE EXCEPTION 'bad source %', src; END IF;
	DELETE FROM question_lines WHERE source = src AND source_id = qid;
	IF coalesce(cardinality(ids), 0) = 0 THEN RETURN; END IF;
	IF mirror THEN
		PERFORM set_config('gl.qlines', '1', true);
		SELECT min(start_ms), max(end_ms) INTO a, b FROM video_lines WHERE id = ANY(ids);
		IF src = 'el_question' THEN UPDATE el_questions SET answer_start = a, answer_end = b WHERE id = qid;
		ELSIF src = 'test_question' THEN UPDATE test_questions SET heard = (SELECT string_agg(text, ' ' ORDER BY start_ms) FROM video_lines WHERE id = ANY(ids)) WHERE id = qid;
		ELSE UPDATE il_lessons SET gist_sentences = (SELECT array_agg(s.n ORDER BY s.n) FROM il_sentences s WHERE s.lesson_id = qid AND s.line_id = ANY(ids)) WHERE id = qid;
		END IF;
		PERFORM set_config('gl.qlines', '', true);
	END IF;
	INSERT INTO question_lines (source, source_id, line_id) SELECT DISTINCT src, qid, x FROM unnest(ids) x;
END $$;

-- Extensive: the lines the answer times touch. A line only brushed by the end of the answer (under a third of it) is left out,
-- unless the explanation quotes it
CREATE OR REPLACE FUNCTION el_question_lines(qid uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE q record; quote text[]; keep uuid[] := '{}'; r record; ov numeric; w text[]; best uuid; bestov numeric := -1;
BEGIN
	SELECT x.answer_start AS s, coalesce(x.answer_end, x.answer_start + 1) AS e, x.explain, l.source_video_id AS v INTO q
	FROM el_questions x JOIN el_lessons l ON l.id = x.lesson_id WHERE x.id = qid;
	IF NOT FOUND OR q.s IS NULL OR q.e <= q.s THEN DELETE FROM question_lines WHERE source = 'el_question' AND source_id = qid; RETURN; END IF;
	PERFORM ensure_lines(q.v, q.s, q.e);
	SELECT coalesce(array_agg(z.w), '{}') INTO quote FROM (SELECT unnest(qwords(m[1])) AS w FROM regexp_matches(coalesce(q.explain, ''), '[“"]([^”"]+)[”"]', 'g') m) z;
	FOR r IN SELECT id, start_ms, end_ms, text FROM video_lines WHERE source_video_id = q.v AND kind = 'sentence' AND end_ms > q.s AND start_ms < q.e ORDER BY start_ms LOOP
		ov := (least(r.end_ms, q.e) - greatest(r.start_ms, q.s))::numeric / greatest(1, r.end_ms - r.start_ms);
		IF ov > bestov THEN bestov := ov; best := r.id; END IF;
		w := qwords(r.text);
		IF ov >= 0.3 OR (cardinality(quote) > 0 AND cardinality(w) > 0 AND (SELECT count(*) FROM unnest(w) x WHERE x = ANY(quote))::numeric / cardinality(w) >= 0.7) THEN keep := keep || r.id; END IF;
	END LOOP;
	IF cardinality(keep) = 0 AND best IS NOT NULL THEN keep := ARRAY[best]; END IF;
	PERFORM set_question_lines('el_question', qid, keep, false);
END $$;

-- Intensive: the lines of the ticked gist sentences
CREATE OR REPLACE FUNCTION il_gist_lines(lid uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE ids uuid[];
BEGIN
	SELECT array_agg(s.line_id ORDER BY s.n) INTO ids FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
	WHERE l.id = lid AND s.n = ANY(l.gist_sentences) AND s.line_id IS NOT NULL;
	PERFORM set_question_lines('il_gist', lid, coalesce(ids, '{}'), false);
END $$;

-- Test question: the fewest lines (up to 6) whose words hold the quote
CREATE OR REPLACE FUNCTION test_question_lines(qid uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE q record; ids uuid[]; txt text[]; h text; n integer; sz integer; i integer; hit uuid[];
BEGIN
	SELECT x.source_video_id AS v, x.start_ms AS s, x.end_ms AS e, x.heard INTO q FROM test_questions x WHERE x.id = qid;
	IF NOT FOUND THEN DELETE FROM question_lines WHERE source = 'test_question' AND source_id = qid; RETURN; END IF;
	h := array_to_string(qwords(q.heard), ' ');
	IF h = '' THEN DELETE FROM question_lines WHERE source = 'test_question' AND source_id = qid; RETURN; END IF;
	PERFORM ensure_lines(q.v, q.s, q.e);
	SELECT array_agg(id ORDER BY start_ms), array_agg(array_to_string(qwords(text), ' ') ORDER BY start_ms) INTO ids, txt
	FROM video_lines WHERE source_video_id = q.v AND kind = 'sentence' AND end_ms > q.s AND start_ms < q.e;
	n := coalesce(cardinality(ids), 0);
	<<size>> FOR sz IN 1 .. 6 LOOP
		FOR i IN 1 .. n - sz + 1 LOOP
			IF position(' ' || h || ' ' IN ' ' || array_to_string(txt[i:i + sz - 1], ' ') || ' ') > 0 THEN hit := ids[i:i + sz - 1]; EXIT size; END IF;
		END LOOP;
	END LOOP;
	PERFORM set_question_lines('test_question', qid, coalesce(hit, '{}'), false);
END $$;

CREATE OR REPLACE FUNCTION question_lines_trg() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF current_setting('gl.qlines', true) = '1' THEN RETURN NULL; END IF;
	IF TG_TABLE_NAME = 'el_questions' THEN
		IF TG_OP = 'DELETE' THEN DELETE FROM question_lines WHERE source = 'el_question' AND source_id = OLD.id; ELSE PERFORM el_question_lines(NEW.id); END IF;
	ELSIF TG_TABLE_NAME = 'test_questions' THEN
		IF TG_OP = 'DELETE' THEN DELETE FROM question_lines WHERE source = 'test_question' AND source_id = OLD.id; ELSE PERFORM test_question_lines(NEW.id); END IF;
	ELSIF TG_TABLE_NAME = 'il_lessons' THEN
		IF TG_OP = 'DELETE' THEN DELETE FROM question_lines WHERE source = 'il_gist' AND source_id = OLD.id; ELSE PERFORM il_gist_lines(NEW.id); END IF;
	ELSE
		PERFORM il_gist_lines(NEW.lesson_id);
	END IF;
	RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS el_questions_lines ON el_questions;
CREATE TRIGGER el_questions_lines AFTER INSERT OR UPDATE OF answer_start, answer_end, explain OR DELETE ON el_questions FOR EACH ROW EXECUTE FUNCTION question_lines_trg();
DROP TRIGGER IF EXISTS test_questions_lines ON test_questions;
CREATE TRIGGER test_questions_lines AFTER INSERT OR UPDATE OF heard, start_ms, end_ms, source_video_id OR DELETE ON test_questions FOR EACH ROW EXECUTE FUNCTION question_lines_trg();
DROP TRIGGER IF EXISTS il_lessons_gist_lines ON il_lessons;
CREATE TRIGGER il_lessons_gist_lines AFTER INSERT OR UPDATE OF gist_sentences OR DELETE ON il_lessons FOR EACH ROW EXECUTE FUNCTION question_lines_trg();
DROP TRIGGER IF EXISTS il_sentences_gist_lines ON il_sentences;
CREATE TRIGGER il_sentences_gist_lines AFTER INSERT OR UPDATE OF line_id, n ON il_sentences FOR EACH ROW EXECUTE FUNCTION question_lines_trg();

-- A line that holds an answer is never deleted by the clean-ups
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;
CREATE OR REPLACE FUNCTION public.video_lines_transcript_changed()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM el_line_subs s JOIN el_lessons l ON l.id = s.lesson_id WHERE l.source_video_id = NEW.id)
		OR EXISTS (SELECT 1 FROM question_lines k JOIN video_lines vl ON vl.id = k.line_id WHERE vl.source_video_id = NEW.id) THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
		AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
	PERFORM video_lines_fill(NEW.id);
	RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.video_lines_fill(vid uuid)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE tr jsonb; c jsonb; cs integer; ce integer; ct text; added integer := 0;
BEGIN
	-- a video whose lines were made only where questions needed them: the rest is filled now
	IF EXISTS (SELECT 1 FROM video_lines_partial WHERE source_video_id = vid) THEN
		added := ensure_lines(vid, 0, 2147483647);
		DELETE FROM video_lines_partial WHERE source_video_id = vid;
		RETURN added;
	END IF;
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
END $function$;

-- Trap items take the time of the shared line (what Intensive plays), not the old copy
CREATE OR REPLACE FUNCTION public.learn_index_sync()
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
DECLARE
	n_added integer;
	n_updated integer;
	n_off integer;
BEGIN
	PERFORM pg_advisory_xact_lock(hashtext('learn_index_sync'));
	UPDATE listening_clips SET level9 = clip_level9(difficulty, transcript, start_time, end_time) WHERE level9 IS NULL;

	DROP TABLE IF EXISTS _learn_src;
	CREATE TEMP TABLE _learn_src ON COMMIT DROP AS
	-- Extensive questions
	SELECT 'el_question'::text AS source, q.id AS source_id, ''::text AS source_key, l.source_video_id AS video,
		coalesce(g.start_ms, l.start_ms) AS start_ms, coalesce(g.end_ms, l.end_ms) AS end_ms,
		LEAST(9, GREATEST(1, l.level))::smallint AS level, NULL::text AS accent, NULL::smallint AS wpm, l.topic AS topic, NULL::uuid AS skill_id,
		CASE q.kind WHEN 'detail' THEN 'M3' WHEN 'why' THEN 'M3' WHEN 'inference' THEN 'M6' WHEN 'attitude' THEN 'M6' ELSE 'M1' END AS family,
		CASE WHEN l.preview_questions THEN 'F5' ELSE 'F4' END AS format,
		md5(q.options::text || '|' || q.answer::text) AS hash
	FROM el_questions q JOIN el_lessons l ON l.id = q.lesson_id LEFT JOIN el_segments g ON g.id = q.segment_id
	WHERE l.status = 'published'
	UNION ALL
	-- Intensive: the gist question of a passage
	SELECT 'il_gist', l.id, '', l.source_video_id, l.start_ms, l.end_ms, coalesce(l.level9, 5)::smallint, l.accent, NULL::smallint, l.topic, NULL::uuid,
		'M1', 'F4', md5(l.gist_options::text || '|' || l.gist_answer::text)
	FROM il_lessons l WHERE l.status = 'published'
	UNION ALL
	-- Intensive: each trap whose rule belongs to a family
	SELECT * FROM (
		SELECT DISTINCT ON (s.id, lower(trim(t->>'text')))
			'il_trap'::text, s.id, lower(trim(t->>'text')), l.source_video_id, s.start_ms, s.end_ms, coalesce(l.level9, 5)::smallint,
			coalesce(s.accent, l.accent), s.wpm, l.topic, sk.id, sk.diag_family, 'F1'::text, md5(lower(trim(t->>'text')))
		FROM il_sentences_v s JOIN il_lessons l ON l.id = s.lesson_id
		CROSS JOIN LATERAL jsonb_array_elements(s.traps) t
		JOIN listening_skills sk ON sk.slug = t->>'skill' AND sk.diag_family IS NOT NULL
		WHERE l.status = 'published' AND coalesce(trim(t->>'text'), '') <> ''
		ORDER BY s.id, lower(trim(t->>'text'))
	) traps
	UNION ALL
	-- Clips of rule lessons and the practice bank
	SELECT 'clip', c.id, '', c.source_video_id, round(c.start_time * 1000)::int, round(c.end_time * 1000)::int, c.level9,
		c.accent::text, clip_wpm(c.transcript, c.start_time, c.end_time), NULL, sk.id, sk.diag_family,
		CASE WHEN EXISTS (SELECT 1 FROM listening_clip_questions cq WHERE cq.clip_id = c.id) THEN 'F4' WHEN c.answer_format IN ('choice', 'bank') THEN 'F2' ELSE 'F3' END,
		md5(coalesce(c.answer, '') || '|' || coalesce(c.focus_text, '') || '|' || coalesce(c.choices::text, ''))
	FROM listening_clips c
	JOIN listening_lessons ls ON ls.id = c.lesson_id AND ls.status = 'published' AND ls.kind IN ('pattern', 'mixed', 'bank')
	JOIN listening_skills sk ON sk.id = ls.skill_id AND sk.diag_family IS NOT NULL
	WHERE c.status = 'published' AND c.source_video_id IS NOT NULL AND c.start_time IS NOT NULL AND c.end_time > c.start_time
		AND NOT EXISTS (SELECT 1 FROM practice_hidden_clips h WHERE h.clip_id = c.id);

	INSERT INTO learn_passages (source_video_id, start_ms, end_ms, level, accent, wpm, topic, pool)
	SELECT DISTINCT ON (s.video, s.start_ms, s.end_ms) s.video, s.start_ms, s.end_ms, s.level, s.accent, s.wpm, s.topic,
		CASE WHEN EXISTS (SELECT 1 FROM learn_passages p WHERE p.source_video_id = s.video AND p.pool = 'test') THEN 'test' ELSE 'practice' END
	FROM _learn_src s
	ORDER BY s.video, s.start_ms, s.end_ms, s.wpm NULLS LAST, s.topic NULLS LAST
	ON CONFLICT (source_video_id, start_ms, end_ms) DO NOTHING;

	WITH up AS (
		INSERT INTO learn_items AS i (passage_id, source, source_id, source_key, family, skill_id, format, level, b, answer_hash)
		SELECT p.id, s.source, s.source_id, s.source_key, s.family, s.skill_id, s.format, s.level, (s.level - 5) * 0.5, s.hash
		FROM _learn_src s JOIN learn_passages p ON p.source_video_id = s.video AND p.start_ms = s.start_ms AND p.end_ms = s.end_ms
		ON CONFLICT (source, source_id, source_key) DO UPDATE SET
			passage_id = EXCLUDED.passage_id,
			family = CASE WHEN i.reviewed THEN i.family ELSE EXCLUDED.family END,
			skill_id = CASE WHEN i.reviewed THEN i.skill_id ELSE EXCLUDED.skill_id END,
			format = EXCLUDED.format,
			level = CASE WHEN i.level_locked THEN i.level ELSE EXCLUDED.level END,
			-- a new answer is a new question: what was measured about the old one is dropped
			b = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN CASE WHEN i.level_locked THEN (i.level - 5) * 0.5 ELSE EXCLUDED.b END
				WHEN i.uses = 0 AND i.level <> EXCLUDED.level AND NOT i.level_locked THEN EXCLUDED.b ELSE i.b END,
			checked_uses = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN NULL ELSE i.checked_uses END,
			uses = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN 0 ELSE i.uses END,
			correct = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN 0 ELSE i.correct END,
			answer_hash = EXCLUDED.answer_hash,
			active = true,
			date_updated = now()
		WHERE NOT i.active OR i.passage_id <> EXCLUDED.passage_id OR i.format <> EXCLUDED.format OR (NOT i.level_locked AND i.level <> EXCLUDED.level)
			OR i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash
			OR (NOT i.reviewed AND (i.family <> EXCLUDED.family OR i.skill_id IS DISTINCT FROM EXCLUDED.skill_id))
		RETURNING (xmax = 0) AS inserted
	)
	SELECT count(*) FILTER (WHERE inserted), count(*) FILTER (WHERE NOT inserted) INTO n_added, n_updated FROM up;

	UPDATE learn_items i SET active = false, date_updated = now()
	WHERE i.active AND i.state <> 'draft'
		AND CASE WHEN i.source = 'test_question'
			-- test questions are written straight into the index (they are never a published lesson): off only when deleted
			THEN NOT EXISTS (SELECT 1 FROM test_questions t WHERE t.id = i.source_id)
			ELSE NOT EXISTS (SELECT 1 FROM _learn_src s WHERE s.source = i.source AND s.source_id = i.source_id AND s.source_key = i.source_key)
		END;
	GET DIAGNOSTICS n_off = ROW_COUNT;

	RETURN jsonb_build_object('added', n_added, 'updated', n_updated, 'off', n_off);
END $function$;

COMMIT;
