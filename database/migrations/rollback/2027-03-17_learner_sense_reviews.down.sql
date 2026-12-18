DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM learner_sense_reviews) THEN
        RAISE EXCEPTION 'learner_sense_reviews contains saved senses';
    END IF;
END $$;
DROP TABLE learner_sense_contexts;
DROP TABLE learner_sense_reviews;
