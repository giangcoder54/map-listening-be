-- Rollback of 2027-03-08_diag_passage_direct.sql. The two clean-up functions go back to the 2027-03-07 versions (re-run that file's
-- CREATE FUNCTION blocks); the old il_lesson_id / answer_sentences columns were never touched, so the passage keeps working through them.
BEGIN;
DROP TABLE IF EXISTS diag_question_lines;
ALTER TABLE diag_forms DROP COLUMN IF EXISTS passage_cover;
ALTER TABLE diag_forms DROP COLUMN IF EXISTS passage_end_ms;
ALTER TABLE diag_forms DROP COLUMN IF EXISTS passage_start_ms;
ALTER TABLE diag_forms DROP COLUMN IF EXISTS passage_video_id;
COMMIT;
