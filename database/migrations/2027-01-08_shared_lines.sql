-- =====================================================================
-- Shared lines per video, step 1 (docs/shared-transcript-spec.md, phase 1 Intensive, English only).
--
--   video_lines.kind          'caption': a clip's line, as before (clip code reads only these)
--                             'sentence': a sentence of the video, shared by Intensive (and later Extensive)
--   il_sentences.line_id      the shared line this sentence is
--   il_results.answer_text    the sentence as it was when the learner typed it: an old result is checked
--                             against this, not against a sentence edited later
--   il_sentences_v            il_sentences with text/start/end read from the shared line, same column names
--
-- Until the code writes the shared lines itself, triggers keep them in step with il_sentences: every
-- write to il_sentences (admin, route, il_write.py, plain SQL) updates its line, and every il_results
-- write fills answer_text. Translations (vietsub) are not moved yet: il_sentences.sub stays where it is.
-- Old columns stay until the clean-up phase.
-- =====================================================================

-- Applied once: a second run would put back older functions, so it does nothing
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'video_lines' AND column_name = 'kind') AS applied \gset
\if :applied
\echo '2027-01-08_shared_lines: already applied'
\else

BEGIN;

ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS kind varchar(10) NOT NULL DEFAULT 'caption';
ALTER TABLE video_lines DROP CONSTRAINT IF EXISTS video_lines_kind_check;
ALTER TABLE video_lines ADD CONSTRAINT video_lines_kind_check CHECK (kind IN ('caption', 'sentence'));
CREATE INDEX IF NOT EXISTS video_lines_video_kind_time ON video_lines (source_video_id, kind, start_ms);

ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS line_id uuid REFERENCES video_lines(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS il_sentences_line_idx ON il_sentences (line_id);

ALTER TABLE il_results ADD COLUMN IF NOT EXISTS answer_text text;

-- A sentence's line: the same sentence of the same video if there is one (two lessons of one video), else a new line
CREATE OR REPLACE FUNCTION il_sentence_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE vid uuid;
BEGIN
	IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
	SELECT source_video_id INTO vid FROM il_lessons WHERE id = NEW.lesson_id;
	IF NEW.line_id IS NULL OR NOT EXISTS (SELECT 1 FROM video_lines WHERE id = NEW.line_id) THEN
		SELECT id INTO NEW.line_id FROM video_lines
		WHERE source_video_id = vid AND kind = 'sentence' AND start_ms = NEW.start_ms AND text = NEW.text LIMIT 1;
		IF NEW.line_id IS NULL THEN
			INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified)
			VALUES (vid, 'sentence', NEW.start_ms, NEW.end_ms, NEW.text, 'manual', true)
			RETURNING id INTO NEW.line_id;
		END IF;
	ELSIF TG_OP = 'UPDATE' AND (NEW.text, NEW.start_ms, NEW.end_ms) IS DISTINCT FROM (OLD.text, OLD.start_ms, OLD.end_ms) THEN
		UPDATE video_lines SET text = NEW.text, start_ms = NEW.start_ms, end_ms = NEW.end_ms, date_updated = now()
		WHERE id = NEW.line_id;
	END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS il_sentences_line ON il_sentences;
CREATE TRIGGER il_sentences_line BEFORE INSERT OR UPDATE ON il_sentences FOR EACH ROW EXECUTE FUNCTION il_sentence_line();

-- A deleted sentence takes its line with it when nothing else uses it.
-- (When Extensive reads these lines too, this must stop deleting: see the spec, phase 2.)
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS il_sentences_line_drop ON il_sentences;
CREATE TRIGGER il_sentences_line_drop AFTER DELETE ON il_sentences FOR EACH ROW EXECUTE FUNCTION il_sentence_line_drop();

-- answer_text = the sentence when the learner typed (a new typing, or a retype, takes the sentence of that moment)
CREATE OR REPLACE FUNCTION il_result_answer_text() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' OR NEW.typed IS DISTINCT FROM OLD.typed OR NEW.slow_typed IS DISTINCT FROM OLD.slow_typed THEN
		SELECT text INTO NEW.answer_text FROM il_sentences WHERE id = NEW.sentence_id;
	END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS il_results_answer_text ON il_results;
CREATE TRIGGER il_results_answer_text BEFORE INSERT OR UPDATE ON il_results FOR EACH ROW EXECUTE FUNCTION il_result_answer_text();

-- Existing data: every sentence gets its line (the trigger above does it), every old result its answer_text
UPDATE il_sentences SET line_id = NULL WHERE line_id IS NULL;
UPDATE il_results r SET answer_text = s.text FROM il_sentences s WHERE s.id = r.sentence_id AND r.answer_text IS NULL;

CREATE OR REPLACE VIEW il_sentences_v AS
SELECT s.id, s.lesson_id, s.n, s.part,
	coalesce(vl.start_ms, s.start_ms) AS start_ms,
	coalesce(vl.end_ms, s.end_ms) AS end_ms,
	coalesce(vl.text, s.text) AS text,
	s.sub, s.traps, s.key_words, s.line_id
FROM il_sentences s LEFT JOIN video_lines vl ON vl.id = s.line_id;

COMMIT;
\endif

-- Down:
-- DROP VIEW IF EXISTS il_sentences_v;
-- DROP TRIGGER IF EXISTS il_results_answer_text ON il_results; DROP FUNCTION IF EXISTS il_result_answer_text();
-- DROP TRIGGER IF EXISTS il_sentences_line_drop ON il_sentences; DROP FUNCTION IF EXISTS il_sentence_line_drop();
-- DROP TRIGGER IF EXISTS il_sentences_line ON il_sentences; DROP FUNCTION IF EXISTS il_sentence_line();
-- ALTER TABLE il_results DROP COLUMN IF EXISTS answer_text;
-- ALTER TABLE il_sentences DROP COLUMN IF EXISTS line_id;
-- DELETE FROM video_lines WHERE kind = 'sentence';
-- ALTER TABLE video_lines DROP COLUMN IF EXISTS kind;
