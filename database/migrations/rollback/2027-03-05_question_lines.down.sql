-- Rollback of 2027-03-05_question_lines.sql. The functions video_lines_fill, video_lines_transcript_changed, il_sentence_line_drop
-- and learn_index_sync go back to the versions in the older migrations (re-run them); the view keeps its two extra columns.
BEGIN;
DROP TRIGGER IF EXISTS el_questions_lines ON el_questions;
DROP TRIGGER IF EXISTS test_questions_lines ON test_questions;
DROP TRIGGER IF EXISTS il_lessons_gist_lines ON il_lessons;
DROP TRIGGER IF EXISTS il_sentences_gist_lines ON il_sentences;
DROP FUNCTION IF EXISTS question_lines_trg();
DROP FUNCTION IF EXISTS test_question_lines(uuid);
DROP FUNCTION IF EXISTS il_gist_lines(uuid);
DROP FUNCTION IF EXISTS el_question_lines(uuid);
DROP FUNCTION IF EXISTS set_question_lines(text, uuid, uuid[], boolean);
DROP FUNCTION IF EXISTS ensure_lines(uuid, integer, integer);
DROP FUNCTION IF EXISTS qwords(text);
DROP TABLE IF EXISTS question_lines;
DROP TABLE IF EXISTS video_lines_partial;
COMMIT;
