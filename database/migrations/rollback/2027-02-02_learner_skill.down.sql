-- Undo 2027-02-02_learner_skill.sql (profile_evidence is untouched, so θ can be replayed again)
DROP TABLE IF EXISTS learner_skill;
DELETE FROM schema_migrations WHERE name = '2027-02-02_learner_skill.sql';
