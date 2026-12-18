-- Undo 2027-02-22_item_review.sql: the team's choices on questions (Level kept, hidden, "fine as it is") are lost,
-- so this refuses while any of them is set. learn_index_sync() still names these columns after later migrations:
-- run the rollbacks newest first, then run 2027-02-05_test_questions.sql again to restore the function.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM learn_items WHERE level_locked OR checked_uses IS NOT NULL OR hidden_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Questions carry team choices (level_locked, checked_uses, hidden_at); keep the columns';
    END IF;
END $$;
ALTER TABLE learn_items DROP COLUMN IF EXISTS hidden_at;
ALTER TABLE learn_items DROP COLUMN IF EXISTS checked_uses;
ALTER TABLE learn_items DROP COLUMN IF EXISTS level_locked;
DELETE FROM schema_migrations WHERE name = '2027-02-22_item_review.sql';
