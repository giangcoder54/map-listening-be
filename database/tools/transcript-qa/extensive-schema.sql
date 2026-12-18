ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS short_id text;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS level int;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS topic text;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS plays int;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS starts int;
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS is_premium boolean;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS n int;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS prompt text;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS options jsonb;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS kind text;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS answer int;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS explain text;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS answer_start int;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS answer_end int;
ALTER TABLE directus_users ADD COLUMN IF NOT EXISTS daily_goal int;
CREATE TABLE IF NOT EXISTS el_segments (id uuid PRIMARY KEY, lesson_id uuid, n int, start_ms int, end_ms int);
CREATE TABLE IF NOT EXISTS el_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, lesson_id uuid, level int, total int, kind text, part int DEFAULT 0,
    answers jsonb NOT NULL DEFAULT '{}', right_count int, listened_s int, move int, subs_used boolean,
    date_created timestamptz DEFAULT now(), finished_at timestamptz
);
CREATE TABLE IF NOT EXISTS el_translations (lesson_id uuid, lang text, key text, text text);
CREATE TABLE IF NOT EXISTS el_vocab (id uuid PRIMARY KEY, lesson_id uuid, n int, term text, forms text[]);
CREATE TABLE IF NOT EXISTS el_notes (id uuid PRIMARY KEY, lesson_id uuid, n int, term text, forms text[], kind text, explain text, before boolean);
CREATE TABLE IF NOT EXISTS video_topics (code text, name text);
CREATE TABLE IF NOT EXISTS video_topic_translations (code text, lang text, name text);
CREATE TABLE IF NOT EXISTS el_levels (user_id uuid PRIMARY KEY, level int, source text);
CREATE TABLE IF NOT EXISTS user_words (user_id uuid, word text);
CREATE TABLE IF NOT EXISTS user_xp (user_id uuid PRIMARY KEY, xp_total int DEFAULT 0, freezes int DEFAULT 0);
CREATE TABLE IF NOT EXISTS user_daily_stats (user_id uuid, day date, xp int, attempts int, goal int, PRIMARY KEY (user_id, day));
CREATE TABLE IF NOT EXISTS user_study_time (user_id uuid, day date, seconds int, PRIMARY KEY (user_id, day));
