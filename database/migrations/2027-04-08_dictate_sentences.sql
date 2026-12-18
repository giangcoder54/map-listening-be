-- "Nghe và điền từ" grows with the Level: whole sentences, then 2-3 sentences in a row (web docs/chep-cau-va-test-nghe-spec.md).
-- Only a sentence a person read and approved is used:
--   il_sentences.dictate_alone  null = not read yet (not used) · true = makes sense heard alone · false = it does not
--   il_sentences.dictate_run    null or 0 = no · 2 or 3 = this sentence and the next ones are typed in one go
-- diag_items.mode takes 'full': the whole sentence typed on /test; target_text is still the phrase the skill is read from.
-- Rollback: rollback/2027-04-08_dictate_sentences.down.sql
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS dictate_alone boolean;
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS dictate_run smallint;
ALTER TABLE il_sentences DROP CONSTRAINT IF EXISTS il_sentences_dictate_run_check;
ALTER TABLE il_sentences ADD CONSTRAINT il_sentences_dictate_run_check CHECK (dictate_run IN (0, 2, 3));

CREATE OR REPLACE VIEW il_sentences_v AS
SELECT s.id, s.lesson_id, s.n, s.part,
	COALESCE(vl.start_ms, s.start_ms) AS start_ms, COALESCE(vl.end_ms, s.end_ms) AS end_ms, COALESCE(vl.text, s.text) AS text,
	CASE WHEN t.source_hash::text = md5(vl.text) THEN t.text ELSE NULL::text END AS sub,
	s.traps, s.key_words, s.line_id, t.text AS sub_any,
	(t.id IS NOT NULL AND t.source_hash::text <> md5(vl.text)) AS sub_stale,
	s.accent, s.wpm, s.dictate_alone, s.dictate_run
FROM il_sentences s
LEFT JOIN video_lines vl ON vl.id = s.line_id
LEFT JOIN video_line_translations t ON t.line_id = vl.id AND t.languages_code::text = 'vi-VN'::text;

ALTER TABLE diag_items DROP CONSTRAINT IF EXISTS diag_items_mode_check;
ALTER TABLE diag_items ADD CONSTRAINT diag_items_mode_check CHECK (mode IN ('choice', 'type', 'full'));
