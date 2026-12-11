DROP INDEX IF EXISTS learn_item_seen_owed;
ALTER TABLE learn_item_seen DROP COLUMN IF EXISTS owed, DROP COLUMN IF EXISTS owed_at;
