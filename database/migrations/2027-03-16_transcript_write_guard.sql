-- Protect the published source across SQL imports, Directus Items and editor routes.
CREATE OR REPLACE FUNCTION guard_published_transcript_line() RETURNS trigger LANGUAGE plpgsql AS $$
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
END $$;

CREATE OR REPLACE TRIGGER guard_published_transcript_line_write
BEFORE UPDATE OF text, start_ms, end_ms, kind, source_video_id OR DELETE ON video_lines
FOR EACH ROW EXECUTE FUNCTION guard_published_transcript_line();

CREATE OR REPLACE FUNCTION video_lines_transcript_changed() RETURNS trigger LANGUAGE plpgsql AS $$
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
END $$;

