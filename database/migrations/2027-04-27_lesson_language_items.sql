-- What a lesson teaches about the language is one of three kinds (web docs/chuan-du-lieu-tu-vung.md):
--   a word or phrase with a meaning of its own   lex_occurrences -> lex_senses (the store)
--   a grammar pattern                            grammar_patterns: one row reused by every lesson, grammar_pattern_places says where it is heard
--   a free combination of words                  line_notes: a note on the spoken line, seen by every lesson that uses the line
-- Only the first kind can be saved to My words. el_vocab / il_vocab still hold today's lists; nothing is moved here.
-- lex_occurrences gets real foreign keys to its lesson / sentence / clip, computed from owner_type + owner_id, so no code changes.
-- lex_occurrences.n set = in the lesson's (or sentence's) own list; empty = heard there, used by the daily session only.
-- Rollback: rollback/2027-04-27_lesson_language_items.down.sql (refuses when the new tables hold rows)
BEGIN;
CREATE TABLE IF NOT EXISTS grammar_patterns (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	pattern      text NOT NULL CHECK (btrim(pattern) <> ''),
	key          text GENERATED ALWAYS AS (lower(btrim(pattern))) STORED UNIQUE,
	date_created timestamptz NOT NULL DEFAULT now(),
	date_updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS grammar_pattern_translations (
	pattern_id uuid NOT NULL REFERENCES grammar_patterns(id) ON DELETE CASCADE,
	lang       text NOT NULL,
	meaning    text NOT NULL CHECK (btrim(meaning) <> ''),
	note       text,
	PRIMARY KEY (pattern_id, lang)
);
CREATE TABLE IF NOT EXISTS grammar_pattern_places (
	id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	pattern_id     uuid NOT NULL REFERENCES grammar_patterns(id),
	il_sentence_id uuid REFERENCES il_sentences(id) ON DELETE CASCADE,
	el_lesson_id   uuid REFERENCES el_lessons(id) ON DELETE CASCADE,
	line_id        uuid REFERENCES video_lines(id),
	surface        text NOT NULL,
	date_created   timestamptz NOT NULL DEFAULT now(),
	-- An Intensive sentence already has its line; an Extensive lesson says which line
	CONSTRAINT grammar_pattern_places_owner CHECK ((il_sentence_id IS NOT NULL AND el_lesson_id IS NULL AND line_id IS NULL)
		OR (il_sentence_id IS NULL AND el_lesson_id IS NOT NULL AND line_id IS NOT NULL)),
	CONSTRAINT grammar_pattern_places_once UNIQUE NULLS NOT DISTINCT (pattern_id, il_sentence_id, el_lesson_id, line_id)
);
CREATE INDEX IF NOT EXISTS grammar_pattern_places_il ON grammar_pattern_places (il_sentence_id) WHERE il_sentence_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS grammar_pattern_places_el ON grammar_pattern_places (el_lesson_id) WHERE el_lesson_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS grammar_pattern_places_line ON grammar_pattern_places (line_id) WHERE line_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS line_notes (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	line_id      uuid NOT NULL REFERENCES video_lines(id),
	surface      text NOT NULL CHECK (btrim(surface) <> ''),
	date_created timestamptz NOT NULL DEFAULT now(),
	UNIQUE (line_id, surface)
);
CREATE TABLE IF NOT EXISTS line_note_translations (
	note_id uuid NOT NULL REFERENCES line_notes(id) ON DELETE CASCADE,
	lang    text NOT NULL,
	text    text NOT NULL CHECK (btrim(text) <> ''),
	PRIMARY KEY (note_id, lang)
);

ALTER TABLE lex_occurrences
	ADD COLUMN IF NOT EXISTS el_lesson_id uuid GENERATED ALWAYS AS (CASE WHEN owner_type = 'el_lesson' THEN owner_id END) STORED REFERENCES el_lessons(id) ON DELETE CASCADE,
	ADD COLUMN IF NOT EXISTS il_sentence_id uuid GENERATED ALWAYS AS (CASE WHEN owner_type = 'il_sentence' THEN owner_id END) STORED REFERENCES il_sentences(id) ON DELETE CASCADE,
	ADD COLUMN IF NOT EXISTS clip_id uuid GENERATED ALWAYS AS (CASE WHEN owner_type = 'll_clip' THEN owner_id END) STORED REFERENCES listening_clips(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS lex_occurrences_clip ON lex_occurrences (clip_id) WHERE clip_id IS NOT NULL;

-- A sentence removed from a lesson takes its line along only when nothing else uses the line
CREATE OR REPLACE FUNCTION il_sentence_line_drop() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.line_id IS NOT NULL
		AND NOT EXISTS (SELECT 1 FROM il_sentences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_line_translations WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM listening_clip_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM lex_occurrences WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM line_notes WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM grammar_pattern_places WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_items WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM diag_question_lines WHERE line_id = OLD.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_lines vl JOIN el_lessons l ON l.source_video_id = vl.source_video_id WHERE vl.id = OLD.line_id) THEN
		DELETE FROM video_lines WHERE id = OLD.line_id AND kind = 'sentence';
	END IF;
	RETURN OLD;
END $$;
COMMIT;
