-- "Learn new words" on My words has a daily limit: the Vietnam day a word was learnt there. Safe to run twice.
BEGIN;
ALTER TABLE user_words ADD COLUMN IF NOT EXISTS learnt_on date;
COMMIT;
