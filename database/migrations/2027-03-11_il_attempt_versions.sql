CREATE TABLE IF NOT EXISTS il_delivered_versions (
    hash text PRIMARY KEY,
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object')
);

CREATE TABLE IF NOT EXISTS il_attempt_versions (
    attempt_id uuid PRIMARY KEY REFERENCES il_attempts(id) ON DELETE CASCADE,
    version_hash text NOT NULL REFERENCES il_delivered_versions(hash)
);

CREATE OR REPLACE FUNCTION il_result_answer_text() RETURNS trigger LANGUAGE plpgsql AS $$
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
END $$;
