-- The long passage of a test points at a video and a time window, and its answer lines at shared sentence lines
-- (no Intensive lesson any more; web docs/transcript-architecture-spec.md).
--   diag_forms.passage_video_id / passage_start_ms / passage_end_ms   what the learner hears before the 3 questions
--   diag_forms.passage_cover   hide the picture while it plays (a video that shows the answer on screen); a choice of THIS test, not of the video
--   diag_question_lines        the sentence lines that hold a question's answer (shown, and played again, after a wrong pick)
-- Old columns (il_lesson_id, answer_sentences) stay until the clean-up step; readers use the new data first, the old when it is missing.
-- The two clean-up functions also leave a line an answer uses. Safe to run twice.
BEGIN;

ALTER TABLE diag_forms ADD COLUMN IF NOT EXISTS passage_video_id uuid REFERENCES source_videos(id) ON DELETE SET NULL;
ALTER TABLE diag_forms ADD COLUMN IF NOT EXISTS passage_start_ms integer;
ALTER TABLE diag_forms ADD COLUMN IF NOT EXISTS passage_end_ms integer;
ALTER TABLE diag_forms ADD COLUMN IF NOT EXISTS passage_cover boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS diag_question_lines (
	question_id uuid NOT NULL REFERENCES diag_questions(id) ON DELETE CASCADE,
	line_id     uuid NOT NULL REFERENCES video_lines(id) ON DELETE CASCADE,
	PRIMARY KEY (question_id, line_id)
);
CREATE INDEX IF NOT EXISTS diag_question_lines_line_idx ON diag_question_lines (line_id);

-- Existing forms: the passage of the lesson their questions use (the picture stays covered where the video was marked so)
UPDATE diag_forms f SET passage_video_id = l.source_video_id, passage_start_ms = l.start_ms, passage_end_ms = l.end_ms, passage_cover = coalesce(sv.has_burned_subs, false)
FROM (SELECT DISTINCT ON (q.form_id) q.form_id, q.il_lesson_id FROM diag_questions q WHERE q.il_lesson_id IS NOT NULL ORDER BY q.form_id, q.sort) fq
JOIN il_lessons l ON l.id = fq.il_lesson_id JOIN source_videos sv ON sv.id = l.source_video_id
WHERE fq.form_id = f.id AND f.passage_video_id IS NULL;

-- Existing questions: the lines of the answer sentences
INSERT INTO diag_question_lines (question_id, line_id)
SELECT q.id, s.line_id FROM diag_questions q JOIN il_sentences s ON s.lesson_id = q.il_lesson_id AND s.n = ANY(q.answer_sentences)
WHERE s.line_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.line_id)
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
		OR EXISTS (SELECT 1 FROM diag_items d JOIN video_lines vl ON vl.id = d.line_id WHERE vl.source_video_id = NEW.id)
		OR EXISTS (SELECT 1 FROM diag_question_lines d JOIN video_lines vl ON vl.id = d.line_id WHERE vl.source_video_id = NEW.id) THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
		AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
	PERFORM video_lines_fill(NEW.id);
	RETURN NEW;
END $function$;

COMMIT;
