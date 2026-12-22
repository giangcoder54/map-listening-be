-- One place for what a video says, step 2 of 2: the copies go (docs/DOT-1-NGHIEM-THU-TRANSCRIPT.md).
-- Run after 2027-04-14 and together with the code that no longer reads or writes them. Take a dump first:
-- translations of el_line_subs that differ from the shared line are in no other table.
BEGIN;

DO $$
DECLARE bad integer;
BEGIN
	SELECT count(*) INTO bad FROM il_sentences s LEFT JOIN video_lines v ON v.id = s.line_id WHERE v.id IS NULL;
	IF bad > 0 THEN RAISE EXCEPTION '% Intensive sentences have no shared line', bad; END IF;
	SELECT count(*) INTO bad FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id JOIN video_lines v ON v.id = s.line_id WHERE v.source_video_id <> l.source_video_id OR v.kind <> 'sentence';
	IF bad > 0 THEN RAISE EXCEPTION '% Intensive sentences point at a line of another video', bad; END IF;
	SELECT count(*) INTO bad FROM lex_occurrences WHERE (line_text IS NOT NULL OR line_tr IS NOT NULL) AND line_id IS NULL;
	IF bad > 0 THEN RAISE EXCEPTION '% word clips have words but no shared line', bad; END IF;
	SELECT count(*) INTO bad FROM lex_occurrences o JOIN video_lines v ON v.id = o.line_id WHERE qwords(o.line_text) <> qwords(v.text);
	IF bad > 0 THEN RAISE EXCEPTION '% word clips say something else than their line', bad; END IF;
	SELECT count(*) INTO bad FROM il_sentences s WHERE btrim(coalesce(s.sub, '')) <> '' AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = s.line_id AND t.languages_code = 'vi-VN');
	IF bad > 0 THEN RAISE EXCEPTION '% Intensive translations are not on the shared line', bad; END IF;
END $$;

-- Intensive: the sentence is its line
DROP TRIGGER il_sentences_line ON il_sentences;
DROP TRIGGER il_sentences_sub ON il_sentences;
DROP FUNCTION il_sentence_line();
DROP FUNCTION il_sentence_sub();
ALTER TABLE il_sentences DROP COLUMN text, DROP COLUMN start_ms, DROP COLUMN end_ms, DROP COLUMN sub, ALTER COLUMN line_id SET NOT NULL,
	DROP CONSTRAINT il_sentences_line_id_fkey, ADD CONSTRAINT il_sentences_line_id_fkey FOREIGN KEY (line_id) REFERENCES video_lines(id);

-- Extensive: translations live on the line. Writing here pushed old text over the shared one
DROP TABLE el_line_subs;
DROP FUNCTION el_line_sub_copy();

-- Words: a clip is its line
ALTER TABLE lex_occurrences DROP COLUMN line_text, DROP COLUMN line_tr,
	DROP CONSTRAINT lex_occurrences_line_id_fkey, ADD CONSTRAINT lex_occurrences_line_id_fkey FOREIGN KEY (line_id) REFERENCES video_lines(id),
	ADD CONSTRAINT lex_occurrences_word_clip_line CHECK (owner_type <> 'word' OR source_video_id IS NULL OR line_id IS NOT NULL);

-- Directus: nobody edits an imported transcript by hand past the checks (the web never does; adding a new video keeps its right)
DELETE FROM directus_permissions WHERE collection = 'source_videos' AND action = 'update'
	AND policy IN (SELECT id FROM directus_policies WHERE name = 'Content Editor Access');

COMMIT;
