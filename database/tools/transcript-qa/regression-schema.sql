ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS date_created timestamptz DEFAULT now();
ALTER TABLE video_line_translations ADD COLUMN IF NOT EXISTS date_created timestamptz DEFAULT now();
ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS origin varchar NOT NULL DEFAULT 'asr';
ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS date_updated timestamptz;
ALTER TABLE video_line_translations ADD COLUMN IF NOT EXISTS date_updated timestamptz;
CREATE TABLE IF NOT EXISTS il_lessons (id uuid PRIMARY KEY, title text, status text, date_updated timestamptz);
CREATE TABLE IF NOT EXISTS il_sentences (id uuid PRIMARY KEY, lesson_id uuid, line_id uuid, n int, traps jsonb, key_words text[]);
ALTER TABLE il_sentences DROP COLUMN IF EXISTS text CASCADE, DROP COLUMN IF EXISTS start_ms CASCADE, DROP COLUMN IF EXISTS end_ms CASCADE;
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
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS wpm int, ADD COLUMN IF NOT EXISTS accent text, ADD COLUMN IF NOT EXISTS dictate_alone boolean, ADD COLUMN IF NOT EXISTS dictate_run smallint;
DROP VIEW IF EXISTS il_sentences_v;
CREATE VIEW il_sentences_v AS
SELECT s.*, vl.text, vl.start_ms, vl.end_ms, CASE WHEN t.source_hash = md5(vl.text) THEN t.text END AS sub, t.text AS sub_any
FROM il_sentences s JOIN video_lines vl ON vl.id = s.line_id
LEFT JOIN video_line_translations t ON t.line_id = s.line_id AND t.languages_code = 'vi-VN';
CREATE TABLE IF NOT EXISTS el_questions (id uuid PRIMARY KEY, lesson_id uuid);
