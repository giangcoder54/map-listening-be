-- What a review of a word proves stays true whatever the admin changes later, and a word has one schedule.
--   sense_listening_attempts   the video as it was at the answer, whether the learner had met the word there before, and
--     when they last met it. No foreign key on purpose: a video or an example taken away must not change the past.
--     Read by database/tools/new_video_recall.sql and by lib/wordPlaces.ts (a video not met yet comes first)
--   learner_sense_contexts     the video of the sentence the word was saved from, for the same reason
--   learner_sense_reviews      due_at and fsrs_card always equal the word's own card (review_cards): kept by two triggers,
--     so every writer of a card is covered. A meaning saved without its word keeps its own dates.
-- Rollback: rollback/2027-04-23_sense_review_history.down.sql
BEGIN;
ALTER TABLE sense_listening_attempts ADD COLUMN IF NOT EXISTS video_id uuid, ADD COLUMN IF NOT EXISTS met_before boolean, ADD COLUMN IF NOT EXISTS last_met_at timestamptz;
ALTER TABLE learner_sense_contexts ADD COLUMN IF NOT EXISTS video_id uuid;
UPDATE learner_sense_contexts c SET video_id = coalesce(e.source_video_id, o.source_video_id, l.source_video_id)
	FROM lex_occurrences o LEFT JOIN el_lessons e ON o.owner_type = 'el_lesson' AND e.id = o.owner_id LEFT JOIN video_lines l ON l.id = o.line_id
	WHERE o.id = c.occurrence_id AND c.video_id IS NULL;

-- The card as lib/review.ts cardColumns() writes it
CREATE OR REPLACE FUNCTION word_card_json(c review_cards) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
	SELECT jsonb_build_object('due', c.due, 'stability', c.stability, 'difficulty', c.difficulty, 'elapsed_days', c.elapsed_days, 'scheduled_days', c.scheduled_days,
		'learning_steps', c.learning_steps, 'reps', c.reps, 'lapses', c.lapses, 'state', c.state, 'last_review', c.last_review)
$$;
CREATE OR REPLACE FUNCTION word_card_to_senses() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	UPDATE learner_sense_reviews r SET due_at = NEW.due, fsrs_card = word_card_json(NEW)
		FROM user_words w JOIN lex_entries e ON e.norm = w.word JOIN lex_senses s ON s.entry_id = e.id
		WHERE w.id = NEW.ref_id AND r.user_id = NEW.user_id AND r.sense_id = s.id;
	RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS review_cards_word_senses ON review_cards;
CREATE TRIGGER review_cards_word_senses AFTER INSERT OR UPDATE OF due, stability, difficulty, reps, lapses, state, last_review ON review_cards
	FOR EACH ROW WHEN (NEW.kind = 'word') EXECUTE FUNCTION word_card_to_senses();

-- A meaning saved when its word already has a card starts on that card's date
CREATE OR REPLACE FUNCTION sense_takes_word_card() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c review_cards;
BEGIN
	SELECT k.* INTO c FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id JOIN user_words w ON w.word = e.norm AND w.user_id = NEW.user_id
		JOIN review_cards k ON k.kind = 'word' AND k.ref_id = w.id AND k.user_id = NEW.user_id WHERE s.id = NEW.sense_id LIMIT 1;
	IF FOUND THEN NEW.due_at := c.due; NEW.fsrs_card := word_card_json(c); END IF;
	RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learner_sense_reviews_card ON learner_sense_reviews;
CREATE TRIGGER learner_sense_reviews_card BEFORE INSERT ON learner_sense_reviews FOR EACH ROW EXECUTE FUNCTION sense_takes_word_card();

UPDATE learner_sense_reviews r SET due_at = c.due, fsrs_card = word_card_json(c)
	FROM review_cards c JOIN user_words w ON w.id = c.ref_id JOIN lex_entries e ON e.norm = w.word JOIN lex_senses s ON s.entry_id = e.id
	WHERE c.kind = 'word' AND c.user_id = r.user_id AND s.id = r.sense_id;
COMMIT;
