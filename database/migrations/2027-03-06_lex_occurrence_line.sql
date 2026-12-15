-- A word's own clip points at the shared sentence line instead of keeping a copy of the English and its translation
-- (web docs/transcript-architecture-spec.md, step 5). line_text / line_tr stay until prod has run this and the readers.
-- Safe to run twice.
BEGIN;
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS line_id uuid REFERENCES video_lines(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS lex_occurrences_line ON lex_occurrences (line_id) WHERE line_id IS NOT NULL;

SELECT ensure_lines(source_video_id, start_ms, end_ms) FROM lex_occurrences
WHERE owner_type = 'word' AND source_video_id IS NOT NULL AND line_text IS NOT NULL AND line_id IS NULL;

-- Only a line that says exactly the typed sentence inside the clip's time; anything else keeps its own text
UPDATE lex_occurrences o SET line_id = (
	SELECT v.id FROM video_lines v WHERE v.source_video_id = o.source_video_id AND v.kind = 'sentence'
		AND v.end_ms > o.start_ms AND v.start_ms < o.end_ms
		AND array_to_string(qwords(v.text), ' ') = array_to_string(qwords(o.line_text), ' ')
	ORDER BY v.start_ms LIMIT 1)
WHERE owner_type = 'word' AND source_video_id IS NOT NULL AND line_text IS NOT NULL AND line_id IS NULL;
COMMIT;
