-- Undo 2027-04-14. The moved word translations stay: they are the shared line's now.
BEGIN;
DROP TRIGGER IF EXISTS video_lines_test_heard ON video_lines;
DROP FUNCTION IF EXISTS test_heard_follow();
DROP TRIGGER IF EXISTS listening_clips_lines ON listening_clips;
DROP TRIGGER IF EXISTS listening_clips_words_check ON listening_clips;
DROP FUNCTION IF EXISTS clip_lines_trg();
DROP FUNCTION IF EXISTS clip_words_check();
DROP FUNCTION IF EXISTS clip_lines_sync(uuid, boolean);
DROP FUNCTION IF EXISTS clip_items(uuid);
DROP FUNCTION IF EXISTS clip_key(text);
DROP FUNCTION IF EXISTS clip_said(text);
DROP FUNCTION IF EXISTS line_at(uuid, integer, integer, text);
CREATE OR REPLACE VIEW il_sentences_v AS
 SELECT s.id,
    s.lesson_id,
    s.n,
    s.part,
    COALESCE(vl.start_ms, s.start_ms) AS start_ms,
    COALESCE(vl.end_ms, s.end_ms) AS end_ms,
    COALESCE(vl.text, s.text) AS text,
        CASE
            WHEN ((t.source_hash)::text = md5(vl.text)) THEN t.text
            ELSE NULL::text
        END AS sub,
    s.traps,
    s.key_words,
    s.line_id,
    t.text AS sub_any,
    ((t.id IS NOT NULL) AND ((t.source_hash)::text <> md5(vl.text))) AS sub_stale,
    s.accent,
    s.wpm,
    s.dictate_alone,
    s.dictate_run
   FROM ((il_sentences s
     LEFT JOIN video_lines vl ON ((vl.id = s.line_id)))
     LEFT JOIN video_line_translations t ON (((t.line_id = vl.id) AND ((t.languages_code)::text = 'vi-VN'::text))));
CREATE OR REPLACE FUNCTION public.il_result_answer_text()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'INSERT' OR NEW.typed IS DISTINCT FROM OLD.typed OR NEW.slow_typed IS DISTINCT FROM OLD.slow_typed THEN
        SELECT line->>'text' INTO NEW.answer_text
        FROM il_attempt_versions av
        JOIN il_delivered_versions v ON v.hash = av.version_hash
        CROSS JOIN LATERAL jsonb_array_elements(v.content->'sentences') AS lines(line)
        WHERE av.attempt_id = NEW.attempt_id AND line->>'id' = NEW.sentence_id::text;
        IF NOT FOUND THEN
            SELECT text INTO NEW.answer_text FROM il_sentences WHERE id = NEW.sentence_id;
        END IF;
    END IF;
    RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.il_sentence_line_drop()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $function$
;
CREATE OR REPLACE FUNCTION public.video_lines_transcript_changed()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
	blocked_constraint text;
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM el_line_subs s JOIN el_lessons l ON l.id = s.lesson_id WHERE l.source_video_id = NEW.id)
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
END $function$
;
COMMIT;
