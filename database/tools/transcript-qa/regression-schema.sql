ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS origin varchar NOT NULL DEFAULT 'asr';
ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS date_updated timestamptz;
ALTER TABLE video_line_translations ADD COLUMN IF NOT EXISTS date_updated timestamptz;
CREATE TABLE IF NOT EXISTS il_lessons (id uuid PRIMARY KEY, title text, status text, date_updated timestamptz);
CREATE TABLE IF NOT EXISTS il_sentences (id uuid PRIMARY KEY, lesson_id uuid, line_id uuid, n int, traps jsonb, key_words text[], text text, start_ms int, end_ms int);
CREATE TABLE IF NOT EXISTS il_explain (sentence_id uuid);
CREATE TABLE IF NOT EXISTS el_lessons (id uuid PRIMARY KEY, source_video_id uuid, start_ms int, end_ms int, title text, status text);
CREATE TABLE IF NOT EXISTS test_questions (id uuid PRIMARY KEY, prompt text);
CREATE TABLE IF NOT EXISTS question_lines (source_id uuid, source text, line_id uuid);
CREATE TABLE IF NOT EXISTS learn_items (source_id uuid, source text, state text);
CREATE TABLE IF NOT EXISTS diag_forms (id uuid PRIMARY KEY, title text, code text, status text);
CREATE TABLE IF NOT EXISTS diag_items (form_id uuid, line_id uuid);
CREATE TABLE IF NOT EXISTS diag_questions (id uuid PRIMARY KEY, form_id uuid);
CREATE TABLE IF NOT EXISTS diag_question_lines (question_id uuid, line_id uuid);
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS part int NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS languages (code varchar PRIMARY KEY, name varchar);
INSERT INTO languages VALUES ('vi-VN', 'Vietnamese'), ('ja-JP', 'Japanese') ON CONFLICT DO NOTHING;
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS wpm int, ADD COLUMN IF NOT EXISTS accent text;
DROP VIEW IF EXISTS il_sentences_v;
CREATE VIEW il_sentences_v AS
SELECT s.*, t.text AS sub_any
FROM il_sentences s
LEFT JOIN video_line_translations t ON t.line_id = s.line_id AND t.languages_code = 'vi-VN';
CREATE TABLE IF NOT EXISTS el_questions (id uuid PRIMARY KEY, lesson_id uuid);
