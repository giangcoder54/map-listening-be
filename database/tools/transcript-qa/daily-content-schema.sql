ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS bar numeric;
ALTER TABLE plan_weeks ADD COLUMN IF NOT EXISTS id uuid;
ALTER TABLE plan_weeks ADD COLUMN IF NOT EXISTS focus text;
ALTER TABLE plan_weeks ADD COLUMN IF NOT EXISTS level int;
CREATE TABLE IF NOT EXISTS learner_skill (user_id uuid, family text, theta numeric, n int, last_at timestamptz);
CREATE TABLE IF NOT EXISTS plan_sessions (
    id uuid PRIMARY KEY, user_id uuid, week_id uuid, n int, status text, stages jsonb, start_state jsonb, position int, last_at timestamptz
);
CREATE TABLE IF NOT EXISTS level_issues (
    item_id uuid, user_id uuid, issue text, comment text, typed text, source text, question text, answer text, video_id text, start_ms int, end_ms int
);
