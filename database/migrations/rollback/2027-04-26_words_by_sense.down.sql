-- Undo 2027-04-26_words_by_sense.sql. My words goes back to one row per word: the oldest row of each word stays; the other
-- meanings leave the list with their cards (what was learnt of them stays in learner_sense_reviews).
BEGIN;
DELETE FROM user_words w USING user_words o WHERE o.user_id = w.user_id AND o.word = w.word AND (o.date_created, o.id) < (w.date_created, w.id);
DROP TRIGGER IF EXISTS user_words_sense ON user_words;
DROP FUNCTION IF EXISTS user_words_sense_fill();
DROP INDEX IF EXISTS user_words_one_per_sense;
DROP INDEX IF EXISTS user_words_sense_id;
ALTER TABLE user_words ADD CONSTRAINT user_words_user_id_word_key UNIQUE (user_id, word);
-- The marks copied from lex_known (same person, same moment); one the learner made by meaning stays
DELETE FROM learner_known_senses n USING lex_known k, lex_senses s
	WHERE s.id = n.sense_id AND k.user_id = n.user_id AND k.entry_id = s.entry_id AND k.date_created = n.declared_at;
CREATE OR REPLACE FUNCTION word_card_to_senses() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	UPDATE learner_sense_reviews r SET due_at = NEW.due, fsrs_card = word_card_json(NEW)
		FROM user_words w JOIN lex_entries e ON e.norm = w.word JOIN lex_senses s ON s.entry_id = e.id
		WHERE w.id = NEW.ref_id AND r.user_id = NEW.user_id AND r.sense_id = s.id;
	RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION sense_takes_word_card() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c review_cards;
BEGIN
	SELECT k.* INTO c FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id JOIN user_words w ON w.word = e.norm AND w.user_id = NEW.user_id
		JOIN review_cards k ON k.kind = 'word' AND k.ref_id = w.id AND k.user_id = NEW.user_id WHERE s.id = NEW.sense_id LIMIT 1;
	IF FOUND THEN NEW.due_at := c.due; NEW.fsrs_card := word_card_json(c); END IF;
	RETURN NEW;
END $$;
ALTER TABLE user_words DROP COLUMN IF EXISTS sense_id;
DROP FUNCTION IF EXISTS user_word_sense(text, uuid, text);
DROP FUNCTION IF EXISTS kept_sense(uuid);
COMMIT;
