-- "Report a problem" on a question of the daily session (POST /v1/level/session/:id/issue). Safe to run again.
-- Rollback: rollback/2027-02-08_level_issues.down.sql
-- The question is copied in (not just its id): a new word is not a learn_items row, and a question may be edited later.
CREATE TABLE IF NOT EXISTS level_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL,
  user_id uuid,
  issue text NOT NULL CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','video_issue','other')),
  comment text,
  typed text,
  source text,
  question text NOT NULL DEFAULT '',
  answer text NOT NULL DEFAULT '',
  video_id text NOT NULL DEFAULT '',
  start_ms int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','done')),
  date_created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS level_issues_status_idx ON level_issues (status, date_created DESC);
