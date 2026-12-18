DO $$
BEGIN
    LOCK TABLE learner_sense_lessons IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM learner_sense_lessons) THEN
        RAISE EXCEPTION 'Cannot remove learner sense lesson history';
    END IF;
    DROP TABLE learner_sense_lessons;
END $$;
