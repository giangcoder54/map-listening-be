BEGIN;
DO $$
DECLARE
    qa_video constant uuid := '90000000-0000-4000-8000-000000000011';
    qa_line constant uuid := '90000000-0000-4000-8000-000000000012';
    old_text text;
    old_end int;
    blocked text;
BEGIN
    SELECT text, end_ms INTO STRICT old_text, old_end FROM video_lines WHERE id = qa_line;
    BEGIN
        UPDATE video_lines SET text = 'Direct bulk SQL edit.' WHERE id = qa_line;
        RAISE EXCEPTION 'Direct bulk SQL edit unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS blocked = CONSTRAINT_NAME;
        IF blocked IS DISTINCT FROM 'published_transcript_review' THEN RAISE; END IF;
    END;
    UPDATE source_videos SET transcript = '[{"start":1000,"end":4500,"text":"Synthetic ASR replacement."}]' WHERE id = qa_video;
    IF NOT EXISTS (SELECT 1 FROM video_lines_outdated WHERE source_video_id = qa_video)
       OR NOT EXISTS (SELECT 1 FROM video_lines WHERE id = qa_line AND text = old_text AND end_ms = old_end) THEN
        RAISE EXCEPTION 'ASR import did not preserve the published line';
    END IF;
    BEGIN
        INSERT INTO learn_passages (source_video_id, start_ms, end_ms, level, pool)
        VALUES (qa_video, 9000, 12000, 1, 'test');
        RAISE EXCEPTION 'Direct test pool import unexpectedly succeeded';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS blocked = CONSTRAINT_NAME;
        IF blocked IS DISTINCT FROM 'video_content_pool_split' THEN RAISE; END IF;
    END;
END $$;
ROLLBACK;
