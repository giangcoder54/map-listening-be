-- Undo 2027-04-15: the copies come back, filled from the shared lines. Translations of el_line_subs that differed from the shared
-- line are only in the dump taken before (pg_restore --data-only -t el_line_subs). Then roll back 2027-04-14.
BEGIN;
ALTER TABLE il_sentences ADD COLUMN text text, ADD COLUMN start_ms integer, ADD COLUMN end_ms integer, ADD COLUMN sub text, ALTER COLUMN line_id DROP NOT NULL,
	DROP CONSTRAINT il_sentences_line_id_fkey, ADD CONSTRAINT il_sentences_line_id_fkey FOREIGN KEY (line_id) REFERENCES video_lines(id) ON DELETE SET NULL;
UPDATE il_sentences s SET text = v.text, start_ms = v.start_ms, end_ms = v.end_ms,
	sub = (SELECT t.text FROM video_line_translations t WHERE t.line_id = v.id AND t.languages_code = 'vi-VN') FROM video_lines v WHERE v.id = s.line_id;
ALTER TABLE il_sentences ALTER COLUMN text SET NOT NULL, ALTER COLUMN start_ms SET NOT NULL, ALTER COLUMN end_ms SET NOT NULL;

CREATE TABLE el_line_subs (lesson_id uuid NOT NULL REFERENCES el_lessons(id) ON DELETE CASCADE, lang text NOT NULL, start_ms integer NOT NULL, text text NOT NULL, PRIMARY KEY (lesson_id, lang, start_ms));
INSERT INTO el_line_subs SELECT DISTINCT ON (l.id, t.languages_code, v.start_ms) l.id, t.languages_code, v.start_ms, t.text
FROM el_lessons l JOIN video_lines v ON v.source_video_id = l.source_video_id AND v.kind = 'sentence' AND v.start_ms < l.end_ms AND v.end_ms > l.start_ms
JOIN video_line_translations t ON t.line_id = v.id;

ALTER TABLE lex_occurrences DROP CONSTRAINT lex_occurrences_word_clip_line, ADD COLUMN line_text text, ADD COLUMN line_tr text,
	DROP CONSTRAINT lex_occurrences_line_id_fkey, ADD CONSTRAINT lex_occurrences_line_id_fkey FOREIGN KEY (line_id) REFERENCES video_lines(id) ON DELETE SET NULL;
UPDATE lex_occurrences o SET line_text = v.text, line_tr = (SELECT t.text FROM video_line_translations t WHERE t.line_id = v.id AND t.languages_code = 'vi-VN')
FROM video_lines v WHERE v.id = o.line_id AND o.owner_type = 'word';
INSERT INTO directus_permissions (collection, action, permissions, fields, policy)
SELECT 'source_videos', 'update', '{}'::json, '*', p.id FROM directus_policies p WHERE p.name = 'Content Editor Access'
	AND NOT EXISTS (SELECT 1 FROM directus_permissions x WHERE x.policy = p.id AND x.collection = 'source_videos' AND x.action = 'update');
CREATE OR REPLACE FUNCTION public.el_line_sub_copy()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	PERFORM line_sub_put(vl.id, NEW.lang, NEW.text) FROM el_lessons l
	JOIN video_lines vl ON vl.source_video_id = l.source_video_id AND vl.kind = 'sentence' AND vl.start_ms = NEW.start_ms
	WHERE l.id = NEW.lesson_id;
	RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.il_sentence_line()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE vid uuid; k text := lower(regexp_replace(NEW.text, '[^A-Za-z0-9'' ]', '', 'g'));
BEGIN
	IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
	SELECT source_video_id INTO vid FROM il_lessons WHERE id = NEW.lesson_id;
	IF NEW.line_id IS NULL OR NOT EXISTS (SELECT 1 FROM video_lines WHERE id = NEW.line_id) THEN
		SELECT id INTO NEW.line_id FROM video_lines
		WHERE source_video_id = vid AND kind = 'sentence' AND abs(start_ms - NEW.start_ms) <= 300
			AND lower(regexp_replace(text, '[^A-Za-z0-9'' ]', '', 'g')) = k
		ORDER BY abs(start_ms - NEW.start_ms) LIMIT 1;
		IF NEW.line_id IS NULL THEN
			INSERT INTO video_lines (source_video_id, kind, start_ms, end_ms, text, origin, verified)
			VALUES (vid, 'sentence', NEW.start_ms, NEW.end_ms, NEW.text, 'manual', true)
			RETURNING id INTO NEW.line_id;
			DELETE FROM video_lines vl WHERE vl.source_video_id = vid AND vl.kind = 'sentence' AND vl.origin = 'asr' AND vl.id <> NEW.line_id
				AND (vl.start_ms + vl.end_ms) / 2 >= NEW.start_ms AND (vl.start_ms + vl.end_ms) / 2 < NEW.end_ms
				AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id)
				AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id AND t.origin = 'human');
		END IF;
	ELSIF TG_OP = 'UPDATE' AND (NEW.text, NEW.start_ms, NEW.end_ms) IS DISTINCT FROM (OLD.text, OLD.start_ms, OLD.end_ms) THEN
		UPDATE video_lines SET text = NEW.text, start_ms = NEW.start_ms, end_ms = NEW.end_ms, date_updated = now(),
			origin = CASE WHEN origin = 'asr' THEN 'edit' ELSE origin END
		WHERE id = NEW.line_id;
	END IF;
	RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.il_sentence_sub()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF TG_OP = 'INSERT' OR NEW.sub IS DISTINCT FROM OLD.sub THEN PERFORM line_sub_put(NEW.line_id, 'vi-VN', NEW.sub); END IF;
	RETURN NEW;
END $function$
;
CREATE TRIGGER el_line_subs_copy AFTER INSERT OR UPDATE ON public.el_line_subs FOR EACH ROW EXECUTE FUNCTION el_line_sub_copy();
CREATE TRIGGER il_sentences_line BEFORE INSERT OR UPDATE ON public.il_sentences FOR EACH ROW EXECUTE FUNCTION il_sentence_line();
CREATE TRIGGER il_sentences_sub AFTER INSERT OR UPDATE OF sub ON public.il_sentences FOR EACH ROW EXECUTE FUNCTION il_sentence_sub();
COMMIT;
