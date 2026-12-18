ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS youtube_video_id text;
ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS has_burned_subs boolean;
ALTER TABLE el_questions ADD COLUMN IF NOT EXISTS segment_id uuid;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS source_video_id uuid;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS options jsonb;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS answer int;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS explain text;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS heard text;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS start_ms int;
ALTER TABLE test_questions ADD COLUMN IF NOT EXISTS end_ms int;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS id uuid;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS source_key text;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS family text;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS format text;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS cover_video boolean;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS active boolean;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS level int;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS passage_id uuid;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS b numeric;
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS uses int;
CREATE TABLE IF NOT EXISTS growth_settings (level_rules jsonb);
CREATE TABLE IF NOT EXISTS level_skills (level int, family text, sort int);
CREATE TABLE IF NOT EXISTS learner_profile (user_id uuid PRIMARY KEY, level int);
CREATE TABLE IF NOT EXISTS learn_item_seen (user_id uuid, item_id uuid, passage_id uuid, last_right boolean, in_test boolean, seen_at timestamptz DEFAULT now(), times int DEFAULT 1, PRIMARY KEY(user_id, item_id));
ALTER TABLE learn_item_seen ADD COLUMN IF NOT EXISTS counted_at timestamptz;
CREATE TABLE IF NOT EXISTS listening_clips (id uuid PRIMARY KEY, challenge_mode text, choices jsonb);
CREATE TABLE IF NOT EXISTS test_windows (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), week_start date UNIQUE, opens_at timestamptz, closes_at timestamptz);
CREATE TABLE IF NOT EXISTS test_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, window_id uuid, kind text, level int,
    items jsonb, answers jsonb NOT NULL DEFAULT '{}', result jsonb, percent real, passed boolean, rank_percent real,
    started_at timestamptz, submitted_at timestamptz, date_created timestamptz DEFAULT now(), auto_closed boolean
);
CREATE TABLE IF NOT EXISTS diag_group_translations (lang text, group_code text, name text, mistake text);
CREATE TABLE IF NOT EXISTS plan_weeks (user_id uuid, week_start date, locked boolean, unlocked_at timestamptz);
