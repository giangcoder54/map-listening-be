-- Undo 2027-01-31_level_scale.sql. Run the later rollbacks first. Stop the API first or restart it after.
BEGIN;
DROP TRIGGER IF EXISTS listening_clips_card_drop ON listening_clips;
DROP FUNCTION IF EXISTS review_card_drop_clip();
DELETE FROM review_cards WHERE kind = 'clip';
ALTER TABLE review_cards DROP CONSTRAINT IF EXISTS review_cards_kind_check;
ALTER TABLE review_cards ADD CONSTRAINT review_cards_kind_check CHECK (kind IN ('word', 'pattern', 'pair', 'spell', 'sentence', 'form'));

ALTER TABLE learner_profile DROP COLUMN IF EXISTS bar, DROP COLUMN IF EXISTS minutes, DROP COLUMN IF EXISTS remind_at,
	DROP COLUMN IF EXISTS target, DROP COLUMN IF EXISTS exam_date;
ALTER TABLE growth_settings DROP COLUMN IF EXISTS level_rules;
DROP TABLE IF EXISTS level_skills;
ALTER TABLE listening_clips DROP COLUMN IF EXISTS level9;
DROP FUNCTION IF EXISTS clip_level9(smallint, text, real, real);
DROP FUNCTION IF EXISTS clip_wpm(text, real, real);

UPDATE listening_skills SET diag_family = 'D5' WHERE diag_family = 'D6';
UPDATE listening_skills SET diag_family = NULL WHERE slug = 'meaning';
UPDATE diag_groups g SET priority = v.p FROM (VALUES
	('V1', 1), ('V2', 2), ('D1', 1), ('D2', 2), ('D3', 3), ('D4', 4), ('D5', 5), ('M1', 1), ('M2', 2)
) AS v(code, p) WHERE g.code = v.code;
DELETE FROM diag_groups WHERE code IN ('D6', 'M3', 'M4', 'M5', 'M6', 'M7');
DELETE FROM schema_migrations WHERE name = '2027-01-31_level_scale.sql';
COMMIT;
