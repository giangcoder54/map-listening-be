-- Keep the pool claim after an individual clip/lesson is removed: prior exposure still counts.
CREATE TABLE IF NOT EXISTS video_content_pool (
    video_id uuid PRIMARY KEY REFERENCES source_videos(id) ON DELETE CASCADE,
    pool text NOT NULL CHECK (pool IN ('practice', 'test'))
);

-- This view also exposes historical conflicts for rehearsal; applying the migration does not relabel them.
CREATE OR REPLACE VIEW video_content_pool_uses AS
SELECT source_video_id AS video_id, pool, 'learn_passages'::text AS source FROM learn_passages
UNION ALL SELECT source_video_id, 'practice', 'il_lessons' FROM il_lessons
UNION ALL SELECT source_video_id, 'practice', 'el_lessons' FROM el_lessons
UNION ALL SELECT source_video_id, 'practice', 'listening_clips' FROM listening_clips
UNION ALL SELECT source_video_id, 'practice', 'lex_occurrences' FROM lex_occurrences
UNION ALL SELECT v.source_video_id, 'practice', 'lex_occurrences.line_id' FROM lex_occurrences o JOIN video_lines v ON v.id = o.line_id
UNION ALL SELECT passage_video_id, 'test', 'diag_forms' FROM diag_forms
UNION ALL SELECT v.source_video_id, 'test', 'diag_items' FROM diag_items d JOIN video_lines v ON v.id = d.line_id
UNION ALL SELECT v.source_video_id, 'test', 'diag_question_lines' FROM diag_question_lines d JOIN video_lines v ON v.id = d.line_id
UNION ALL SELECT l.source_video_id, 'test', 'diag_questions.il_lesson_id' FROM diag_questions q JOIN il_lessons l ON l.id = q.il_lesson_id
UNION ALL SELECT l.source_video_id, 'test', 'diag_items.il_sentence_id' FROM diag_items d JOIN il_sentences s ON s.id = d.il_sentence_id JOIN il_lessons l ON l.id = s.lesson_id;

CREATE OR REPLACE FUNCTION claim_video_content_pool(video uuid, requested_pool text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF video IS NULL THEN RETURN; END IF;
    -- Unique-index arbitration prevents opposite claims from concurrent imports, even across different tables.
    INSERT INTO video_content_pool AS existing (video_id, pool) VALUES (video, requested_pool)
    ON CONFLICT (video_id) DO UPDATE SET pool = EXCLUDED.pool WHERE existing.pool = EXCLUDED.pool;
    IF NOT FOUND OR EXISTS (
        SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = video AND u.pool <> requested_pool
    ) THEN
        RAISE EXCEPTION 'Video đã được dùng cho nguồn %', CASE requested_pool WHEN 'test' THEN 'luyện' ELSE 'thi' END
            USING ERRCODE = '23514', CONSTRAINT = 'video_content_pool_split';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION enforce_video_content_pool() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    wanted text := CASE WHEN TG_ARGV[0] = 'row_pool' THEN to_jsonb(NEW)->>'pool' ELSE TG_ARGV[0] END;
    row_json jsonb := to_jsonb(NEW);
    field text;
    ref uuid;
    video uuid;
BEGIN
    IF TG_TABLE_NAME = 'learn_passages' AND TG_OP = 'INSERT' THEN
        -- Index rebuild inserts the same key with ON CONFLICT DO NOTHING.
        IF EXISTS (SELECT 1 FROM learn_passages p WHERE p.source_video_id = NEW.source_video_id
            AND p.start_ms = NEW.start_ms AND p.end_ms = NEW.end_ms AND p.pool = NEW.pool) THEN RETURN NEW; END IF;
    END IF;
    FOREACH field IN ARRAY TG_ARGV[1:] LOOP
        IF TG_OP = 'UPDATE' AND row_json->field IS NOT DISTINCT FROM to_jsonb(OLD)->field
           AND (TG_ARGV[0] <> 'row_pool' OR row_json->'pool' IS NOT DISTINCT FROM to_jsonb(OLD)->'pool') THEN
            CONTINUE;
        END IF;
        ref := (row_json->>field)::uuid;
        video := ref;
        IF field = 'line_id' THEN
            SELECT source_video_id INTO video FROM video_lines WHERE id = ref;
        ELSIF field = 'il_lesson_id' THEN
            SELECT source_video_id INTO video FROM il_lessons WHERE id = ref;
        ELSIF field = 'il_sentence_id' THEN
            SELECT l.source_video_id INTO video FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id WHERE s.id = ref;
        END IF;
        PERFORM claim_video_content_pool(video, wanted);
    END LOOP;
    RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER video_pool_passage BEFORE INSERT OR UPDATE OF source_video_id, pool ON learn_passages
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('row_pool', 'source_video_id');
CREATE OR REPLACE TRIGGER video_pool_intensive BEFORE INSERT OR UPDATE OF source_video_id ON il_lessons
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('practice', 'source_video_id');
CREATE OR REPLACE TRIGGER video_pool_extensive BEFORE INSERT OR UPDATE OF source_video_id ON el_lessons
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('practice', 'source_video_id');
CREATE OR REPLACE TRIGGER video_pool_clip BEFORE INSERT OR UPDATE OF source_video_id ON listening_clips
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('practice', 'source_video_id');
CREATE OR REPLACE TRIGGER video_pool_example BEFORE INSERT OR UPDATE OF source_video_id, line_id ON lex_occurrences
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('practice', 'source_video_id', 'line_id');
CREATE OR REPLACE TRIGGER video_pool_entry_form BEFORE INSERT OR UPDATE OF passage_video_id ON diag_forms
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('test', 'passage_video_id');
CREATE OR REPLACE TRIGGER video_pool_entry_item BEFORE INSERT OR UPDATE OF line_id, il_sentence_id ON diag_items
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('test', 'line_id', 'il_sentence_id');
CREATE OR REPLACE TRIGGER video_pool_entry_line BEFORE INSERT OR UPDATE OF line_id ON diag_question_lines
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('test', 'line_id');
CREATE OR REPLACE TRIGGER video_pool_entry_question BEFORE INSERT OR UPDATE OF il_lesson_id ON diag_questions
    FOR EACH ROW EXECUTE FUNCTION enforce_video_content_pool('test', 'il_lesson_id');


CREATE OR REPLACE FUNCTION enforce_test_question_video() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    source_video uuid;
    linked_video uuid;
    linked_pool text;
BEGIN
    IF TG_TABLE_NAME = 'test_questions' THEN
        IF NEW.source_video_id IS NOT DISTINCT FROM OLD.source_video_id THEN RETURN NEW; END IF;
        SELECT p.pool INTO linked_pool FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
            WHERE i.source = 'test_question' AND i.source_id = NEW.id AND i.source_key = '';
        IF linked_pool IS NOT NULL THEN PERFORM claim_video_content_pool(NEW.source_video_id, linked_pool); END IF;
        RETURN NEW;
    END IF;

    IF NEW.source <> 'test_question' OR NEW.passage_id IS NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' AND NEW.source IS NOT DISTINCT FROM OLD.source
        AND NEW.source_id IS NOT DISTINCT FROM OLD.source_id AND NEW.passage_id IS NOT DISTINCT FROM OLD.passage_id
        AND NEW.state IS NOT DISTINCT FROM OLD.state THEN RETURN NEW; END IF;
    SELECT source_video_id INTO source_video FROM test_questions WHERE id = NEW.source_id;
    SELECT source_video_id, pool INTO linked_video, linked_pool FROM learn_passages WHERE id = NEW.passage_id;
    IF source_video IS DISTINCT FROM linked_video OR
       (NEW.state = 'practice' AND linked_pool = 'test') OR (NEW.state IN ('trial', 'test') AND linked_pool = 'practice') THEN
        RAISE EXCEPTION 'Nguồn video không khớp với kho luyện hoặc thi'
            USING ERRCODE = '23514', CONSTRAINT = 'video_content_pool_split';
    END IF;
    RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER video_pool_question_video BEFORE UPDATE OF source_video_id ON test_questions
    FOR EACH ROW EXECUTE FUNCTION enforce_test_question_video();
CREATE OR REPLACE TRIGGER video_pool_question_placement BEFORE INSERT OR UPDATE OF passage_id, source, source_id, state ON learn_items
    FOR EACH ROW EXECUTE FUNCTION enforce_test_question_video();
