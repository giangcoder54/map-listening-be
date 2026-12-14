-- Smart engine: how fast and how long a learner can listen (web repo docs/smart-engine-spec.md 6.3,
-- extensions/custom/src/lib/level/reach.ts). NULL = the level's own steps. Safe to run again.
-- Rollback: rollback/2027-02-26_reach.down.sql
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS reach jsonb;
