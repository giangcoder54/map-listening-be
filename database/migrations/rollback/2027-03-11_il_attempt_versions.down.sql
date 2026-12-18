DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM il_attempt_versions) THEN
        RAISE EXCEPTION 'il_attempt_versions contains issued content';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION il_result_answer_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' OR NEW.typed IS DISTINCT FROM OLD.typed OR NEW.slow_typed IS DISTINCT FROM OLD.slow_typed THEN
        SELECT text INTO NEW.answer_text FROM il_sentences WHERE id = NEW.sentence_id;
    END IF;
    RETURN NEW;
END $$;

DROP TABLE il_attempt_versions;
DROP TABLE il_delivered_versions;
