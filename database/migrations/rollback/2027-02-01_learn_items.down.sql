-- Undo 2027-02-01_learn_items.sql (the index is rebuilt from the content; what learners heard is lost)
DROP FUNCTION IF EXISTS learn_index_sync();
DROP FUNCTION IF EXISTS learn_set_video_pool(uuid, text);
DROP TABLE IF EXISTS learn_item_seen, learn_items, learn_passages;
DELETE FROM schema_migrations WHERE name = '2027-02-01_learn_items.sql';
