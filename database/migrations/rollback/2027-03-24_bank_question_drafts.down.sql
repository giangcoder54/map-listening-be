DO $$
BEGIN
    LOCK TABLE bank_question_drafts IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM bank_question_drafts) THEN
        RAISE EXCEPTION 'Bank question drafts must be retained';
    END IF;
    DROP TABLE bank_question_drafts;
END $$;
