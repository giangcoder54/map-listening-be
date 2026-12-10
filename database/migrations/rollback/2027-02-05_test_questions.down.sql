-- Removes the test questions. learn_index_sync() is restored by running 2027-02-01_learn_items.sql again.
DELETE FROM learn_items WHERE source = 'test_question';
DELETE FROM learn_passages p WHERE p.pool = 'test' AND NOT EXISTS (SELECT 1 FROM learn_items i WHERE i.passage_id = p.id);
ALTER TABLE learn_items DROP CONSTRAINT IF EXISTS learn_items_source_check;
ALTER TABLE learn_items ADD CONSTRAINT learn_items_source_check CHECK (source IN ('el_question', 'il_gist', 'il_trap', 'clip'));
DROP TABLE IF EXISTS test_question_translations;
DROP TABLE IF EXISTS test_questions;
