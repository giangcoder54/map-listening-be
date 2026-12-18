DO $$
BEGIN
    LOCK TABLE bank_question_channel_heads IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM bank_question_channel_heads) THEN
        RAISE EXCEPTION 'Bank question channel versions must be retained';
    END IF;
    DROP TABLE bank_question_channel_heads;
END $$;
