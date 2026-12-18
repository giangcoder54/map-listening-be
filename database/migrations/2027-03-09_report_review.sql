-- Rollback: rollback/2027-03-09_report_review.down.sql
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS end_ms int;
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS resolution text;
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS cover_video boolean NOT NULL DEFAULT false;
