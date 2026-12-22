-- Undo 2027-04-18_clip_end_and_line_merge.sql (functions only; lines taken out: normalize/data-1B-2-2026-12-22.down.sql)
BEGIN;
CREATE OR REPLACE FUNCTION public.guard_published_transcript_line()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    review text := current_setting('guidelingo.transcript_review_id', true);
    target record;
BEGIN
    IF OLD.kind <> 'sentence' THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
    END IF;
    IF TG_OP = 'UPDATE' AND (NEW.text, NEW.start_ms, NEW.end_ms, NEW.kind, NEW.source_video_id)
        IS NOT DISTINCT FROM (OLD.text, OLD.start_ms, OLD.end_ms, OLD.kind, OLD.source_video_id) THEN RETURN NEW; END IF;

    SELECT OLD.source_video_id AS video, OLD.start_ms AS starts, OLD.end_ms AS ends INTO target;
    IF TG_OP = 'UPDATE' THEN
        SELECT NEW.source_video_id AS video, NEW.start_ms AS starts, NEW.end_ms AS ends INTO target;
    END IF;
    IF NOT (
        EXISTS (SELECT 1 FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
                WHERE s.line_id = OLD.id AND l.status NOT IN ('draft', 'retired'))
        OR EXISTS (SELECT 1 FROM el_lessons l WHERE l.status NOT IN ('draft', 'retired') AND
            ((l.source_video_id = OLD.source_video_id AND l.start_ms < OLD.end_ms AND l.end_ms > OLD.start_ms)
             OR (l.source_video_id = target.video AND l.start_ms < target.ends AND l.end_ms > target.starts)))
        OR EXISTS (SELECT 1 FROM question_lines q
            LEFT JOIN il_lessons il ON q.source = 'il_gist' AND il.id = q.source_id
            LEFT JOIN el_questions eq ON q.source = 'el_question' AND eq.id = q.source_id
            LEFT JOIN el_lessons el ON el.id = eq.lesson_id
            LEFT JOIN learn_items i ON q.source = 'test_question' AND i.source = 'test_question' AND i.source_id = q.source_id
            WHERE q.line_id = OLD.id AND (il.status NOT IN ('draft', 'retired') OR el.status NOT IN ('draft', 'retired') OR i.state IN ('practice', 'test', 'trial')))
        OR EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.id)
        OR EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.id)
    ) THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.kind = OLD.kind AND NEW.source_video_id = OLD.source_video_id
        AND EXISTS (SELECT 1 FROM transcript_line_reviews r WHERE r.id::text = review AND r.line_id = OLD.id
            AND r.resolved_at IS NULL
            AND r.draft->'expected' = jsonb_build_object('text', OLD.text, 'start_ms', OLD.start_ms, 'end_ms', OLD.end_ms)
            AND r.draft->'next' = jsonb_build_object('text', NEW.text, 'start_ms', NEW.start_ms, 'end_ms', NEW.end_ms)) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Dòng đang dùng cần được duyệt trong Transcript'
        USING ERRCODE = '23514', CONSTRAINT = 'published_transcript_review';
END $function$
;
CREATE OR REPLACE FUNCTION public.clip_words_check()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF jsonb_typeof(NEW.cues) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.cues) e(v) WHERE jsonb_typeof(e.v->'start_ms') IS DISTINCT FROM 'number' OR (e.v->>'start_ms') !~ '^[0-9]+$' OR e.v ? 'start') THEN
		RAISE EXCEPTION 'Mốc của dòng phụ đề phải là start_ms, số nguyên mili giây' USING ERRCODE = '23514', CONSTRAINT = 'clip_cues_ms';
	END IF;
	IF jsonb_typeof(NEW.cues) = 'array' AND jsonb_array_length(NEW.cues) > 0
		AND clip_key(NEW.transcript) <> (SELECT coalesce(string_agg(clip_key(e.v->>'text'), '' ORDER BY e.o), '') FROM jsonb_array_elements(NEW.cues) WITH ORDINALITY e(v, o)) THEN
		RAISE EXCEPTION 'Lời thoại của clip khác các dòng phụ đề của nó' USING ERRCODE = '23514', CONSTRAINT = 'clip_words_match';
	END IF;
	RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.clip_lines_sync(cid uuid, again boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
DECLARE vid uuid; have text; want text; elsewhere boolean; moved boolean; old uuid[]; r record; line uuid;
BEGIN
	SELECT source_video_id INTO vid FROM listening_clips WHERE id = cid;
	IF vid IS NULL THEN RETURN false; END IF;
	SELECT string_agg(clip_key(i.said), '|' ORDER BY i.sort) INTO want FROM clip_items(cid) i;
	IF replace(coalesce(want, ''), '|', '') = '' THEN RETURN false; END IF;
	SELECT string_agg(clip_key(v.text), '|' ORDER BY l.sort), bool_or(v.source_video_id <> vid), array_agg(v.id) INTO have, elsewhere, old
	FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id WHERE l.clip_id = cid;
	-- The same words said at another moment of the video are another line. Cut the same way: every line is compared; else the first
	SELECT bool_or(abs(v.start_ms - i.start_ms) > 4000) INTO moved FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id JOIN clip_items(cid) i ON i.sort = l.sort
	WHERE l.clip_id = cid AND (have = want OR l.sort = 0);
	IF NOT coalesce(elsewhere, false) AND NOT coalesce(moved, false) AND (have = want OR (NOT again AND replace(have, '|', '') = replace(want, '|', ''))) THEN RETURN false; END IF;
	DELETE FROM listening_clip_lines WHERE clip_id = cid;
	FOR r IN SELECT * FROM clip_items(cid) ORDER BY sort LOOP
		SELECT v.id INTO line FROM video_lines v WHERE v.source_video_id = vid AND v.kind = 'caption' AND abs(v.start_ms - r.start_ms) <= 4000 AND clip_key(v.text) = clip_key(r.said)
		ORDER BY abs(v.start_ms - r.start_ms), v.id LIMIT 1;
		IF line IS NULL THEN
			INSERT INTO video_lines (source_video_id, start_ms, end_ms, text, origin) VALUES (vid, r.start_ms, r.end_ms, r.said, 'edit') RETURNING id INTO line;
			-- Same words: the clip keeps the translation it had
			INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
				SELECT DISTINCT ON (t.languages_code) line, t.languages_code, t.text, md5(r.said), t.origin FROM video_line_translations t JOIN video_lines v ON v.id = t.line_id
				WHERE v.id = ANY(old) AND v.source_video_id = vid AND v.text = r.said AND t.source_hash = md5(v.text) ORDER BY t.languages_code, t.line_id;
		END IF;
		INSERT INTO listening_clip_lines (clip_id, line_id, sort, partial) VALUES (cid, line, r.sort, false);
	END LOOP;
	RETURN true;
END $function$
;
CREATE OR REPLACE FUNCTION public.ensure_lines(vid uuid, from_ms integer DEFAULT 0, to_ms integer DEFAULT 2147483647)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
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
END $function$
;
DROP TRIGGER listening_clips_words_check ON listening_clips;
CREATE TRIGGER listening_clips_words_check BEFORE INSERT OR UPDATE OF transcript, cues ON public.listening_clips FOR EACH ROW EXECUTE FUNCTION clip_words_check();
DROP TRIGGER listening_clips_lines ON listening_clips;
CREATE TRIGGER listening_clips_lines AFTER INSERT OR UPDATE OF transcript, cues, source_video_id, start_ms ON public.listening_clips FOR EACH ROW EXECUTE FUNCTION clip_lines_trg();
DROP FUNCTION line_merge(uuid, uuid[], text);
DROP FUNCTION line_merge_ok(uuid, uuid[]);
DROP FUNCTION line_words_key(text);
COMMIT;
