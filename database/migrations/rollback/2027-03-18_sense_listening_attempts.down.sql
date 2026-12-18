DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM sense_listening_attempts) THEN
        RAISE EXCEPTION 'sense_listening_attempts contains issued or recorded reviews';
    END IF;
END $$;
DROP TABLE sense_listening_attempts;
DROP TABLE sense_listening_rules;
ALTER TABLE learner_sense_reviews DROP COLUMN listening_status, DROP COLUMN fsrs_card;
