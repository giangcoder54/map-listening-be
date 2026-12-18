-- Undo 2027-03-02_word_learnt_new.sql: the daily "learn new words" count lives in this column, so refuse while it holds days.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM user_words WHERE learnt_on IS NOT NULL) THEN
        RAISE EXCEPTION 'user_words.learnt_on holds learning days; keep the column';
    END IF;
END $$;
ALTER TABLE user_words DROP COLUMN IF EXISTS learnt_on;
