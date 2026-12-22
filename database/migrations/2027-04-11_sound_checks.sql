-- A sound that a question turns on (first: -ed endings) is asked in the daily session only after a person listened to it
-- (web docs/ke-hoach-hoc-tap.md, step 2; admin "Nghe duyệt âm").
--   listening_skills.sound_check   true = questions of this rule wait for a check
--   sound_checks                   one verdict per question, by its source (learn_items is rebuilt on each database):
--     clear = plainly heard · hard = hard but can be told apart · unclear = cannot be told by ear: never asked
-- A verdict holds for the answer and the times it was given on: when either changes the question waits again.
-- Sessions already given keep their questions. The practice bank and the lessons are not touched.
-- Rollback: rollback/2027-04-11_sound_checks.down.sql
BEGIN;
ALTER TABLE listening_skills ADD COLUMN IF NOT EXISTS sound_check boolean NOT NULL DEFAULT false;
UPDATE listening_skills SET sound_check = true WHERE slug = 'ed-endings';

CREATE TABLE IF NOT EXISTS sound_checks (
	source      text NOT NULL,
	source_id   uuid NOT NULL,
	source_key  text NOT NULL DEFAULT '',
	verdict     text NOT NULL CHECK (verdict IN ('clear', 'hard', 'unclear')),
	answer_hash text,
	start_ms    integer NOT NULL,
	end_ms      integer NOT NULL,
	checked_by  uuid,
	checked_at  timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (source, source_id, source_key)
);

CREATE OR REPLACE VIEW daily_learn_items AS
SELECT i.id, i.passage_id, i.source, i.source_id, i.source_key, i.family, i.skill_id, i.format, i.level, i.b, i.state, i.active,
	i.reviewed, i.uses, i.correct, i.answer_hash, i.date_created, i.date_updated, i.level_locked, i.checked_uses, i.hidden_at, i.cover_video
FROM learn_items i
WHERE (i.source <> 'clip' OR NOT EXISTS (SELECT 1 FROM daily_hidden_clips h WHERE h.clip_id = i.source_id))
	AND (NOT EXISTS (SELECT 1 FROM listening_skills k WHERE k.id = i.skill_id AND k.sound_check)
		OR EXISTS (
			SELECT 1 FROM sound_checks c JOIN learn_passages cp ON cp.id = i.passage_id
			WHERE c.source = i.source AND c.source_id = i.source_id AND c.source_key = i.source_key AND c.verdict <> 'unclear'
				AND c.answer_hash IS NOT DISTINCT FROM i.answer_hash AND c.start_ms = cp.start_ms AND c.end_ms = cp.end_ms));
COMMIT;
