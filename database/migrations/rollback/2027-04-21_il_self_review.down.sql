BEGIN;
DROP TABLE IF EXISTS il_review_marks, il_note_checks, il_notes;
ALTER TABLE il_attempts DROP COLUMN IF EXISTS reviewed_at;
ALTER TABLE il_lessons DROP COLUMN IF EXISTS gist_points, DROP COLUMN IF EXISTS self_review;
COMMIT;
