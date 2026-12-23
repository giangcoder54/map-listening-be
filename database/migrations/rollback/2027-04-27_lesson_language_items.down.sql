BEGIN;
DO $$ BEGIN
	IF EXISTS (SELECT 1 FROM grammar_patterns) OR EXISTS (SELECT 1 FROM line_notes) THEN
		RAISE EXCEPTION 'grammar_patterns / line_notes hold rows: undo the content first';
	END IF;
END $$;
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM lex_occurrences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;
DROP TABLE IF EXISTS line_note_translations, line_notes, grammar_pattern_places, grammar_pattern_translations, grammar_patterns;
ALTER TABLE lex_occurrences DROP COLUMN IF EXISTS el_lesson_id, DROP COLUMN IF EXISTS il_sentence_id, DROP COLUMN IF EXISTS clip_id;
COMMIT;
