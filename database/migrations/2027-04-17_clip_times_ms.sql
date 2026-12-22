-- Phase 1C: a clip's times are whole milliseconds, like every other table (listening_clips.start_ms, end_ms and cues[].start_ms).
-- They were seconds: real start_time / end_time and cues[].start. Same moments, same lines: checked at the end.
BEGIN;
CREATE TEMP TABLE before_1c ON COMMIT DROP AS SELECT c.id, round(c.start_time * 1000)::int AS s, round(c.end_time * 1000)::int AS e, clip_wpm(c.transcript, c.start_time, c.end_time) AS w,
	(SELECT string_agg(i.sort || ':' || i.start_ms || ':' || i.said, '|' ORDER BY i.sort) FROM clip_items(c.id) i) AS items FROM listening_clips c;
DROP TRIGGER listening_clips_words_check ON listening_clips;
DROP TRIGGER listening_clips_lines ON listening_clips;
ALTER TABLE listening_clips ADD COLUMN start_ms integer, ADD COLUMN end_ms integer;
UPDATE listening_clips SET start_ms = round(start_time * 1000)::int, end_ms = round(end_time * 1000)::int,
	cues = CASE WHEN jsonb_typeof(cues) = 'array' THEN (SELECT coalesce(jsonb_agg((e.v - 'start') || jsonb_build_object('start_ms', greatest(0, round((e.v->>'start')::numeric * 1000)::int)) ORDER BY e.o), '[]'::jsonb) FROM jsonb_array_elements(cues) WITH ORDINALITY e(v, o)) ELSE cues END;
ALTER TABLE listening_clips DROP COLUMN start_time, DROP COLUMN end_time;
ALTER TABLE listening_clips ADD CONSTRAINT listening_clips_times CHECK (start_ms >= 0 AND end_ms > start_ms);
DROP FUNCTION clip_level9(smallint, text, real, real);
DROP FUNCTION clip_wpm(text, real, real);
CREATE FUNCTION clip_wpm(transcript text, start_ms integer, end_ms integer) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE WHEN coalesce(trim(transcript), '') = '' OR end_ms IS NULL OR end_ms - coalesce(start_ms, 0) < 1000 THEN NULL
		ELSE LEAST(400, GREATEST(40, round(array_length(regexp_split_to_array(trim(transcript), '\s+'), 1) * 60000.0 / (end_ms - coalesce(start_ms, 0)))))::smallint END
$$;
CREATE FUNCTION clip_level9(difficulty smallint, transcript text, start_ms integer, end_ms integer) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
	SELECT LEAST(9, GREATEST(1, CASE difficulty WHEN 1 THEN 3 WHEN 3 THEN 7 ELSE 5 END
		+ CASE WHEN clip_wpm(transcript, start_ms, end_ms) <= 130 THEN -1 WHEN clip_wpm(transcript, start_ms, end_ms) >= 190 THEN 1 ELSE 0 END))::smallint
$$;
CREATE OR REPLACE FUNCTION clip_items(cid uuid) RETURNS TABLE(sort integer, start_ms integer, end_ms integer, said text) LANGUAGE sql STABLE AS $$
	WITH c AS (SELECT * FROM listening_clips WHERE id = cid),
	x AS (
		SELECT e.o AS o, (e.v->>'start_ms')::int AS s, clip_said(e.v->>'text') AS t, c.end_ms AS z
		FROM c CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.cues) = 'array' THEN c.cues ELSE '[]'::jsonb END) WITH ORDINALITY e(v, o)
		UNION ALL
		SELECT 1, c.start_ms, clip_said(c.transcript), c.end_ms
		FROM c WHERE jsonb_typeof(c.cues) IS DISTINCT FROM 'array' OR jsonb_array_length(c.cues) = 0
	)
	SELECT (row_number() OVER (ORDER BY o) - 1)::int, greatest(coalesce(s, 0), 0), greatest(coalesce(lead(s) OVER (ORDER BY o), z, 0), coalesce(s, 0) + 100), t FROM x WHERE t <> ''
$$;
CREATE OR REPLACE FUNCTION clip_words_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF jsonb_typeof(NEW.cues) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.cues) e(v) WHERE jsonb_typeof(e.v->'start_ms') IS DISTINCT FROM 'number' OR (e.v->>'start_ms') !~ '^[0-9]+$' OR e.v ? 'start') THEN
		RAISE EXCEPTION 'Mốc của dòng phụ đề phải là start_ms, số nguyên mili giây' USING ERRCODE = '23514', CONSTRAINT = 'clip_cues_ms';
	END IF;
	IF jsonb_typeof(NEW.cues) = 'array' AND jsonb_array_length(NEW.cues) > 0
		AND clip_key(NEW.transcript) <> (SELECT coalesce(string_agg(clip_key(e.v->>'text'), '' ORDER BY e.o), '') FROM jsonb_array_elements(NEW.cues) WITH ORDINALITY e(v, o)) THEN
		RAISE EXCEPTION 'Lời thoại của clip khác các dòng phụ đề của nó' USING ERRCODE = '23514', CONSTRAINT = 'clip_words_match';
	END IF;
	RETURN NEW;
END $$;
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
	UPDATE listening_clips SET level9 = clip_level9(difficulty, transcript, start_ms, end_ms) WHERE level9 IS NULL;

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
	SELECT 'clip', c.id, '', c.source_video_id, c.start_ms, c.end_ms, c.level9,
		c.accent::text, clip_wpm(c.transcript, c.start_ms, c.end_ms), NULL, sk.id, sk.diag_family,
		CASE WHEN EXISTS (SELECT 1 FROM listening_clip_questions cq WHERE cq.clip_id = c.id) THEN 'F4' WHEN c.answer_format IN ('choice', 'bank') THEN 'F2' ELSE 'F3' END,
		md5(coalesce(c.answer, '') || '|' || coalesce(c.focus_text, '') || '|' || coalesce(c.choices::text, ''))
	FROM listening_clips c
	JOIN listening_lessons ls ON ls.id = c.lesson_id AND ls.status = 'published' AND ls.kind IN ('pattern', 'mixed', 'bank')
	JOIN listening_skills sk ON sk.id = ls.skill_id AND sk.diag_family IS NOT NULL
	WHERE c.status = 'published' AND c.source_video_id IS NOT NULL AND c.start_ms IS NOT NULL AND c.end_ms > c.start_ms
		/* distribution is applied at selection */;

	INSERT INTO learn_passages (source_video_id, start_ms, end_ms, level, accent, wpm, topic, pool)
	SELECT DISTINCT ON (s.video, s.start_ms, s.end_ms) s.video, s.start_ms, s.end_ms, s.level, s.accent, s.wpm, s.topic,
		CASE WHEN EXISTS (SELECT 1 FROM learn_passages p WHERE p.source_video_id = s.video AND p.pool = 'test') THEN 'test' ELSE 'practice' END
	FROM _learn_src s
	ORDER BY s.video, s.start_ms, s.end_ms, s.wpm NULLS LAST, s.topic NULLS LAST
	ON CONFLICT (source_video_id, start_ms, end_ms) DO NOTHING;

	-- The topic follows its lesson, else its video (effective_topic): worked out again each time, for every passage
	UPDATE learn_passages p SET topic = n.topic
	FROM (
		SELECT q.id, coalesce(l.topic, effective_topic(t.topic, ct.apply_all, ct.topic, t.ai_topic)) AS topic
		FROM learn_passages q JOIN source_videos v ON v.id = q.source_video_id
		LEFT JOIN video_tags t ON t.source_video_id = v.id
		LEFT JOIN channel_tags ct ON ct.channel_name = v.channel_name
		LEFT JOIN (SELECT video, start_ms, end_ms, min(topic) AS topic FROM _learn_src WHERE topic IS NOT NULL GROUP BY 1, 2, 3) l
			ON l.video = q.source_video_id AND l.start_ms = q.start_ms AND l.end_ms = q.end_ms
	) n
	WHERE n.id = p.id AND p.topic IS DISTINCT FROM n.topic;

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
CREATE TRIGGER listening_clips_words_check BEFORE INSERT OR UPDATE OF transcript, cues ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_words_check();
CREATE TRIGGER listening_clips_lines AFTER INSERT OR UPDATE OF transcript, cues, source_video_id, start_ms ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_lines_trg();
UPDATE directus_fields SET field = 'start_ms' WHERE collection = 'listening_clips' AND field = 'start_time';
UPDATE directus_fields SET field = 'end_ms' WHERE collection = 'listening_clips' AND field = 'end_time';
DO $$ DECLARE a int; b int; w int; BEGIN
	SELECT count(*) FILTER (WHERE c.start_ms IS DISTINCT FROM o.s OR c.end_ms IS DISTINCT FROM o.e),
		count(*) FILTER (WHERE o.items IS DISTINCT FROM (SELECT string_agg(i.sort || ':' || i.start_ms || ':' || i.said, '|' ORDER BY i.sort) FROM clip_items(c.id) i)),
		count(*) FILTER (WHERE abs(coalesce(clip_wpm(c.transcript, c.start_ms, c.end_ms), 0) - coalesce(o.w, 0)) > 1) INTO a, b, w FROM listening_clips c JOIN before_1c o ON o.id = c.id;
	IF a > 0 OR b > 0 OR w > 0 THEN RAISE EXCEPTION 'clip times changed: % times, % lines, % speeds', a, b, w; END IF;
END $$;
COMMIT;
