-- "Từ của tôi" keeps meanings, not words: learning "past" as a noun after "past" as a preposition makes a second row with its
-- own review card, and each card moves its own meaning's dates only.
--   user_words.sense_id    the meaning a row is about. Filled by a trigger for callers that know only the word (a bookmark, a
--                          test), so every row of a word in the lexicon has one; empty = a word the lexicon does not have
--   learner_known_senses   the old "I know this word" marks (lex_known, one per word) are written here as the meaning they
--                          always counted for, the word's first. They then stay true whatever else of the word is learnt.
--                          lex_known is left as it was and no longer read
-- A meaning merged into another keeps its rows; kept_sense() says which one it counts for.
-- Rollback: rollback/2027-04-26_words_by_sense.down.sql
BEGIN;
ALTER TABLE user_words ADD COLUMN IF NOT EXISTS sense_id uuid REFERENCES lex_senses(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION kept_sense(p_sense uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
	SELECT coalesce(merged_into, id) FROM lex_senses WHERE id = p_sense
$$;

-- The meaning a word saved without one is about: the one of the lesson it was saved from (p_source: the lesson or its vocabulary
-- row), else the one written like the saved meaning, else the word's first. Null: not in the lexicon
CREATE OR REPLACE FUNCTION user_word_sense(p_word text, p_source uuid, p_meaning text) RETURNS uuid LANGUAGE sql STABLE AS $$
	SELECT coalesce(s.merged_into, s.id)
	FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id
	LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN'
	CROSS JOIN LATERAL (
		SELECT coalesce(bool_or(o.owner_id = p_source OR o.owner_id = (SELECT v.lesson_id FROM el_vocab v WHERE v.id = p_source)), false) AS here,
			coalesce(bool_or(o.owner_type <> 'example' AND NOT (o.owner_type = 'word' AND o.n IS NOT NULL)), false) AS main
		FROM lex_occurrences o WHERE o.sense_id = s.id) x
	WHERE e.norm = p_word
	ORDER BY x.here DESC, coalesce(lower(rtrim(p_meaning, '. ')) IN (lower(rtrim(t.meaning, '. ')), lower(rtrim(t.short, '. '))), false) DESC,
		x.main DESC, s.teach DESC, s.ord, s.id
	LIMIT 1
$$;

CREATE OR REPLACE FUNCTION user_words_sense_fill() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	NEW.sense_id := coalesce(kept_sense(NEW.sense_id), user_word_sense(NEW.word, NEW.source_id, NEW.meaning));
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS user_words_sense ON user_words;
CREATE TRIGGER user_words_sense BEFORE INSERT ON user_words FOR EACH ROW EXECUTE FUNCTION user_words_sense_fill();

UPDATE user_words SET sense_id = user_word_sense(word, source_id, meaning) WHERE sense_id IS NULL;
ALTER TABLE user_words DROP CONSTRAINT IF EXISTS user_words_user_id_word_key;
CREATE UNIQUE INDEX IF NOT EXISTS user_words_one_per_sense ON user_words (user_id, word, sense_id) NULLS NOT DISTINCT;
CREATE INDEX IF NOT EXISTS user_words_sense_id ON user_words (sense_id);

INSERT INTO learner_known_senses (user_id, sense_id, declared_at)
	SELECT k.user_id, user_word_sense(e.norm, NULL, NULL), k.date_created FROM lex_known k JOIN lex_entries e ON e.id = k.entry_id
	WHERE user_word_sense(e.norm, NULL, NULL) IS NOT NULL
	ON CONFLICT DO NOTHING;

-- A card moves the dates of its own meaning (and of those merged into it), no longer of the whole word
CREATE OR REPLACE FUNCTION word_card_to_senses() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	UPDATE learner_sense_reviews r SET due_at = NEW.due, fsrs_card = word_card_json(NEW)
		FROM user_words w JOIN lex_senses s ON coalesce(s.merged_into, s.id) = kept_sense(w.sense_id)
		WHERE w.id = NEW.ref_id AND r.user_id = NEW.user_id AND r.sense_id = s.id;
	RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION sense_takes_word_card() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c review_cards;
BEGIN
	SELECT k.* INTO c FROM user_words w JOIN review_cards k ON k.kind = 'word' AND k.ref_id = w.id AND k.user_id = NEW.user_id
		WHERE w.user_id = NEW.user_id AND kept_sense(w.sense_id) = kept_sense(NEW.sense_id) LIMIT 1;
	IF FOUND THEN NEW.due_at := c.due; NEW.fsrs_card := word_card_json(c); END IF;
	RETURN NEW;
END $$;
COMMIT;
