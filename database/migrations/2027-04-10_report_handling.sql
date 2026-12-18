-- Handling a report in one screen (docs/plan-code-admin-moi.md, batch 1A).
-- fixed: the places that were really wrong ('line', 'ask'); empty = no error or only stopped asking.
-- handled: where asking was stopped and the value before, so it can be undone. handled_by / handled_at: who closed it and when.
-- resolution already exists on level_issues; il_issues and el_issues get it here.
-- learner_sense_reviews.suspended_at: "stop the review cards of people who saved this word" also stops listening review of it.
-- Run before the backend that uses it. Rollback: rollback/2027-04-10_report_handling.down.sql
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS fixed text[] NOT NULL DEFAULT '{}';
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS handled jsonb;
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS handled_by uuid;
ALTER TABLE level_issues ADD COLUMN IF NOT EXISTS handled_at timestamptz;
ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS fixed text[] NOT NULL DEFAULT '{}';
ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS handled jsonb;
ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS handled_by uuid;
ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS handled_at timestamptz;
ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS resolution text;
ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS fixed text[] NOT NULL DEFAULT '{}';
ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS handled jsonb;
ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS handled_by uuid;
ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS handled_at timestamptz;
ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS resolution text;
ALTER TABLE learner_sense_reviews ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
