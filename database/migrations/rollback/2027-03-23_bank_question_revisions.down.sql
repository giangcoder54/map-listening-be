DO $$
BEGIN
    LOCK TABLE bank_question_revisions IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM bank_question_revisions) THEN
        RAISE EXCEPTION 'Bank question revision history must be retained';
    END IF;
    DROP TABLE bank_question_revisions;
END $$;
