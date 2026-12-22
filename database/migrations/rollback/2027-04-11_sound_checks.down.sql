BEGIN;
CREATE OR REPLACE VIEW daily_learn_items AS
SELECT i.id, i.passage_id, i.source, i.source_id, i.source_key, i.family, i.skill_id, i.format, i.level, i.b, i.state, i.active,
	i.reviewed, i.uses, i.correct, i.answer_hash, i.date_created, i.date_updated, i.level_locked, i.checked_uses, i.hidden_at, i.cover_video
FROM learn_items i
WHERE i.source <> 'clip' OR NOT EXISTS (SELECT 1 FROM daily_hidden_clips h WHERE h.clip_id = i.source_id);
DROP TABLE IF EXISTS sound_checks;
ALTER TABLE listening_skills DROP COLUMN IF EXISTS sound_check;
COMMIT;
