-- Answers not processed yet are lost: run the nightly job first (SELECT 1 FROM learn_answer_log WHERE processed_at IS NULL)
DROP TABLE IF EXISTS learn_answer_log;
ALTER TABLE test_attempts DROP COLUMN IF EXISTS auto_closed;
