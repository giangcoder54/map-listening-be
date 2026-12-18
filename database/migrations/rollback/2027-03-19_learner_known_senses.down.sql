DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM learner_known_senses) THEN
        RAISE EXCEPTION 'learner_known_senses contains declarations';
    END IF;
END $$;
DROP TABLE learner_known_senses;
