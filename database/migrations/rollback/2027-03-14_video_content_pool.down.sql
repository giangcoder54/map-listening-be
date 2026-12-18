DROP TRIGGER IF EXISTS video_pool_passage ON learn_passages;
DROP TRIGGER IF EXISTS video_pool_intensive ON il_lessons;
DROP TRIGGER IF EXISTS video_pool_extensive ON el_lessons;
DROP TRIGGER IF EXISTS video_pool_clip ON listening_clips;
DROP TRIGGER IF EXISTS video_pool_example ON lex_occurrences;
DROP TRIGGER IF EXISTS video_pool_entry_form ON diag_forms;
DROP TRIGGER IF EXISTS video_pool_entry_item ON diag_items;
DROP TRIGGER IF EXISTS video_pool_entry_line ON diag_question_lines;
DROP TRIGGER IF EXISTS video_pool_entry_question ON diag_questions;
DROP FUNCTION IF EXISTS enforce_video_content_pool();
DROP FUNCTION IF EXISTS claim_video_content_pool(uuid, text);
DROP VIEW IF EXISTS video_content_pool_uses;
-- Keep claims so reapplying the guard cannot forget exposure after content was removed.
DROP TRIGGER IF EXISTS video_pool_question_video ON test_questions;
DROP TRIGGER IF EXISTS video_pool_question_placement ON learn_items;
DROP FUNCTION IF EXISTS enforce_test_question_video();
