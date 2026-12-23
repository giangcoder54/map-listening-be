-- Two rules for the places a word is heard at (lex_occurrences), web docs/nghiep-vu-tu-vung.md TV05, TV06:
--   line_id   a place in a lesson always points at the spoken line it comes from. An Intensive place takes its sentence's line, now and
--             whenever the sentence moves to another line; an Extensive one must name a line of the lesson's own video.
--   daily     may the daily session teach the meaning at this place. Off for every new place: used in a lesson and taught every day are
--             two decisions. Turned on per meaning by set_sense_daily(), which says what is missing instead when it is not ready.
--             Places that were there before keep being taught.
BEGIN;
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS daily boolean;
UPDATE lex_occurrences SET daily = true WHERE daily IS NULL;
ALTER TABLE lex_occurrences ALTER COLUMN daily SET DEFAULT false, ALTER COLUMN daily SET NOT NULL;

-- The lesson itself already claims its video for practice (trigger on el_lessons / il_lessons): only a place outside a lesson does so here
DROP TRIGGER IF EXISTS video_pool_example ON lex_occurrences;
CREATE TRIGGER video_pool_example BEFORE INSERT OR UPDATE OF source_video_id, line_id ON lex_occurrences FOR EACH ROW
	WHEN (NEW.owner_type IN ('word', 'example')) EXECUTE FUNCTION enforce_video_content_pool('practice', 'source_video_id', 'line_id');

CREATE TEMP TABLE _w ON COMMIT DROP AS
	SELECT o.id, '\m(' || string_agg(DISTINCT regexp_replace(lower(replace(x, '’', '''')), '([.*+?()\[\]{}|^$\\])', '\\\1', 'g'), '|') || ')(s|es|d|ed|ing|ly|r|er|''s)?\M' AS re
	FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id LEFT JOIN el_vocab v ON v.lesson_id = o.owner_id AND v.n = o.n LEFT JOIN lex_forms f ON f.entry_id = e.id
	CROSS JOIN LATERAL unnest(ARRAY[o.surface, e.norm, f.form, v.term] || coalesce(v.forms, '{}')) x
	WHERE o.owner_type = 'el_lesson' AND o.line_id IS NULL AND x <> '' GROUP BY 1;
-- Written another way in the line: to capitalise from, apple breeders
UPDATE _w SET re = '\mcapitali[sz]\w*' FROM lex_occurrences o WHERE o.id = _w.id AND o.surface = 'capitalise on';
UPDATE _w SET re = '\m(breed\w*|bred)\M' FROM lex_occurrences o WHERE o.id = _w.id AND o.surface = 'breed';
CREATE TEMP TABLE _l ON COMMIT DROP AS SELECT o.id, l.* FROM lex_occurrences o JOIN _w w ON w.id = o.id JOIN el_lessons e ON e.id = o.owner_id
	JOIN LATERAL (SELECT x.id AS line, x.start_ms AS a, x.end_ms AS b, greatest(x.start_ms - o.start_ms, o.start_ms - x.end_ms, 0) AS away FROM video_lines x
		WHERE x.source_video_id = e.source_video_id AND x.kind = 'sentence' AND lower(replace(x.text, '’', '''')) ~ w.re ORDER BY 4, 2 LIMIT 1) l ON true;
UPDATE lex_occurrences o SET line_id = l.line, start_ms = CASE WHEN l.away > 10000 THEN l.a ELSE o.start_ms END, end_ms = CASE WHEN l.away > 10000 THEN l.b ELSE o.end_ms END FROM _l l WHERE l.id = o.id;

CREATE OR REPLACE FUNCTION place_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE sentence uuid; lesson uuid; BEGIN
	IF TG_TABLE_NAME = 'lex_occurrences' THEN
		IF NEW.owner_type = 'il_sentence' THEN sentence := NEW.owner_id; ELSIF NEW.owner_type = 'el_lesson' THEN lesson := NEW.owner_id; END IF;
	ELSE sentence := NEW.il_sentence_id; lesson := NEW.el_lesson_id; END IF;
	IF sentence IS NOT NULL THEN SELECT line_id INTO NEW.line_id FROM il_sentences WHERE id = sentence;
	ELSIF lesson IS NOT NULL AND NOT EXISTS (SELECT 1 FROM video_lines v JOIN el_lessons l ON l.source_video_id = v.source_video_id WHERE v.id = NEW.line_id AND l.id = lesson) THEN
		RAISE EXCEPTION 'A place in an Extensive lesson needs a line of its video' USING ERRCODE = '23514', CONSTRAINT = 'place_line';
	END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS a_place_line ON lex_occurrences;
CREATE TRIGGER a_place_line BEFORE INSERT OR UPDATE OF line_id, owner_type, owner_id ON lex_occurrences FOR EACH ROW EXECUTE FUNCTION place_line();
ALTER TABLE lex_occurrences DROP CONSTRAINT IF EXISTS lex_occurrences_lesson_line;
ALTER TABLE lex_occurrences ADD CONSTRAINT lex_occurrences_lesson_line CHECK (owner_type NOT IN ('el_lesson', 'il_sentence') OR line_id IS NOT NULL);

ALTER TABLE grammar_pattern_places DROP CONSTRAINT IF EXISTS grammar_pattern_places_owner, ALTER COLUMN line_id SET NOT NULL;
ALTER TABLE grammar_pattern_places ADD CONSTRAINT grammar_pattern_places_owner CHECK ((il_sentence_id IS NULL) <> (el_lesson_id IS NULL));
DROP TRIGGER IF EXISTS a_place_line ON grammar_pattern_places;
CREATE TRIGGER a_place_line BEFORE INSERT OR UPDATE OF line_id, il_sentence_id, el_lesson_id ON grammar_pattern_places FOR EACH ROW EXECUTE FUNCTION place_line();

CREATE OR REPLACE FUNCTION il_sentence_line_moved() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
	UPDATE lex_occurrences SET line_id = NEW.line_id WHERE il_sentence_id = NEW.id;
	UPDATE grammar_pattern_places SET line_id = NEW.line_id WHERE il_sentence_id = NEW.id;
	RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS il_sentences_line_moved ON il_sentences;
CREATE TRIGGER il_sentences_line_moved AFTER UPDATE OF line_id ON il_sentences FOR EACH ROW WHEN (OLD.line_id IS DISTINCT FROM NEW.line_id) EXECUTE FUNCTION il_sentence_line_moved();

-- A meaning no lesson uses gets a place of its own. p_daily: a reviewed batch says it may be taught at once
DROP FUNCTION IF EXISTS ensure_sense_places(uuid);
CREATE OR REPLACE FUNCTION ensure_sense_places(p_entry uuid, p_daily boolean DEFAULT false) RETURNS integer LANGUAGE sql AS $$
	WITH added AS (
		INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, n, surface, daily)
		SELECT e.id, s.id, 'word', e.id, s.ord, e.lemma, p_daily
		FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id
		WHERE e.id = p_entry AND e.cefr IS NOT NULL AND s.cefr IS NOT NULL AND s.teach AND s.merged_into IS NULL AND coalesce(s.example_en, '') <> ''
			AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type IN ('el_lesson', 'il_sentence', 'word'))
		ON CONFLICT DO NOTHING RETURNING 1
	) SELECT count(*)::int FROM added
$$;

-- Turns the daily teaching of a meaning on or off. Returns what is missing (then nothing changes), or an empty list when done
CREATE OR REPLACE FUNCTION set_sense_daily(p_sense uuid, p_on boolean) RETURNS text[] LANGUAGE plpgsql AS $$
DECLARE missing text[] := '{}'; s record; BEGIN
	IF NOT p_on THEN UPDATE lex_occurrences SET daily = false WHERE sense_id = p_sense AND daily; RETURN missing; END IF;
	SELECT x.*, e.cefr AS word_cefr, e.lemma, t.short, t.reviewed AS checked, t.example_tr,
		EXISTS (SELECT 1 FROM lex_occurrences o JOIN el_lessons l ON l.id = o.el_lesson_id WHERE o.sense_id = x.id AND l.status = 'published') AS heard INTO s
		FROM lex_senses x JOIN lex_entries e ON e.id = x.entry_id LEFT JOIN lex_sense_translations t ON t.sense_id = x.id AND t.lang = 'vi-VN' WHERE x.id = p_sense;
	IF NOT FOUND THEN RETURN ARRAY['sense']; END IF;
	IF NOT s.teach OR s.merged_into IS NOT NULL THEN missing := missing || 'stopped'::text; END IF;
	IF coalesce(s.short, '') = '' OR NOT coalesce(s.checked, false) THEN missing := missing || 'meaning'::text; END IF;
	IF coalesce(s.gloss_en, '') = '' THEN missing := missing || 'definition'::text; END IF;
	IF coalesce(s.cefr, s.word_cefr) IS NULL THEN missing := missing || 'level'::text; END IF;
	IF NOT s.heard AND (coalesce(s.example_en, '') = '' OR coalesce(s.example_tr, '') = '') THEN missing := missing || 'example'::text; END IF;
	IF missing <> '{}' THEN RETURN missing; END IF;
	UPDATE lex_entries SET cefr = s.cefr WHERE id = s.entry_id AND cefr IS NULL;
	IF NOT s.heard AND NOT EXISTS (SELECT 1 FROM lex_occurrences WHERE sense_id = p_sense AND owner_type = 'word') THEN
		INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, n, surface) VALUES (s.entry_id, p_sense, 'word', s.entry_id, s.ord, s.lemma);
	END IF;
	UPDATE lex_occurrences SET daily = true WHERE sense_id = p_sense AND owner_type IN ('el_lesson', 'word') AND NOT daily;
	RETURN missing;
END $$;
COMMIT;
