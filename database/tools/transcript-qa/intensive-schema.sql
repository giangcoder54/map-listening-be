ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS channel_name text;
ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS thumbnail_url text;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS source_video_id uuid;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS start_ms int;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS end_ms int;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS is_premium boolean;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS gist_prompt text;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS gist_options jsonb;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS gist_answer int;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS gist_explain text;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS gist_sentences int[];
CREATE TABLE IF NOT EXISTS content_unlocks (user_id uuid, kind text, lesson_id uuid);
CREATE TABLE IF NOT EXISTS il_chunks (active boolean, text text, kind text, real text, note text, skill text);
CREATE TABLE IF NOT EXISTS il_translations (lesson_id uuid, lang text, key text, text text);
CREATE TABLE IF NOT EXISTS il_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, lesson_id uuid, seq int,
    gist_choice int, gist_choice2 int, gist_right boolean, gist_right2 boolean,
    finished_at timestamptz, date_created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS il_results (
    attempt_id uuid REFERENCES il_attempts(id) ON DELETE CASCADE, sentence_id uuid REFERENCES il_sentences(id) ON DELETE CASCADE,
    round int, typed text, words_total int, words_right int, listens int, labels jsonb, answer_text text, slow_typed text,
    date_created timestamptz DEFAULT now(), UNIQUE (attempt_id, sentence_id, round)
);
