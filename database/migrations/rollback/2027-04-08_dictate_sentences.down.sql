-- Whole-sentence questions of /test go back to filling the gap. Which sentences were approved is lost.
UPDATE diag_items SET mode = 'type' WHERE mode = 'full';
ALTER TABLE diag_items DROP CONSTRAINT IF EXISTS diag_items_mode_check;
ALTER TABLE diag_items ADD CONSTRAINT diag_items_mode_check CHECK (mode IN ('choice', 'type'));

DROP VIEW il_sentences_v;
CREATE VIEW il_sentences_v AS
SELECT s.id, s.lesson_id, s.n, s.part,
	COALESCE(vl.start_ms, s.start_ms) AS start_ms, COALESCE(vl.end_ms, s.end_ms) AS end_ms, COALESCE(vl.text, s.text) AS text,
	CASE WHEN t.source_hash::text = md5(vl.text) THEN t.text ELSE NULL::text END AS sub,
	s.traps, s.key_words, s.line_id, t.text AS sub_any,
	(t.id IS NOT NULL AND t.source_hash::text <> md5(vl.text)) AS sub_stale,
	s.accent, s.wpm
FROM il_sentences s
LEFT JOIN video_lines vl ON vl.id = s.line_id
LEFT JOIN video_line_translations t ON t.line_id = vl.id AND t.languages_code::text = 'vi-VN'::text;
ALTER TABLE il_sentences DROP CONSTRAINT IF EXISTS il_sentences_dictate_run_check;
ALTER TABLE il_sentences DROP COLUMN IF EXISTS dictate_run;
ALTER TABLE il_sentences DROP COLUMN IF EXISTS dictate_alone;
