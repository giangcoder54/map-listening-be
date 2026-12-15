-- A test phrase points at the shared sentence line (video_lines) itself, not at an Intensive sentence (web docs/transcript-architecture-spec.md).
--   diag_items.line_id   the sentence line the learner hears: text and time are read from it, so fixing the line (admin "Transcript")
--                        fixes every place that plays it. Nullable: an item with no line_id still reads through il_sentence_id (old way).
--   diag_items.wpm / accent / level9   the item's own difficulty facts, filled from the Intensive sentence it was made from;
--                        a new item gets wpm from its line, the other two may stay empty (the scorer accepts null)
-- ON DELETE SET NULL: deleting a line can never block an admin action; the item then falls back to il_sentence_id and, with none,
-- is listed in the admin with a warning and left out of the test until it has a line.
-- The two clean-up functions that delete unused lines now also leave a line a test item uses.
-- Added only; the old column il_sentence_id stays until the clean-up step. Safe to run twice.
BEGIN;

ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS line_id uuid REFERENCES video_lines(id) ON DELETE SET NULL;
ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS wpm smallint;
ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS accent text;
ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS level9 smallint;
CREATE INDEX IF NOT EXISTS diag_items_line_idx ON diag_items (line_id);

-- Existing items: take the line and the facts from the sentence they were made from (only where not set yet)
UPDATE diag_items i SET line_id = s.line_id, wpm = s.wpm, accent = coalesce(s.accent, l.accent), level9 = l.level9
FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
WHERE s.id = i.il_sentence_id AND i.line_id IS NULL AND s.line_id IS NOT NULL;

-- A line a test item uses is not deleted by the clean-ups (same as before for lines an Intensive sentence or a question uses)
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;

CREATE OR REPLACE FUNCTION public.video_lines_transcript_changed()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM el_line_subs s JOIN el_lessons l ON l.id = s.lesson_id WHERE l.source_video_id = NEW.id)
		OR EXISTS (SELECT 1 FROM question_lines k JOIN video_lines vl ON vl.id = k.line_id WHERE vl.source_video_id = NEW.id)
		OR EXISTS (SELECT 1 FROM diag_items d JOIN video_lines vl ON vl.id = d.line_id WHERE vl.source_video_id = NEW.id) THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
		AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
	PERFORM video_lines_fill(NEW.id);
	RETURN NEW;
END $function$;

COMMIT;
