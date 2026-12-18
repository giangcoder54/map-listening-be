DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM el_attempt_versions) THEN
        RAISE EXCEPTION 'el_attempt_versions contains issued content';
    END IF;
END $$;
DROP TABLE el_attempt_versions;
DROP TABLE el_delivered_versions;
