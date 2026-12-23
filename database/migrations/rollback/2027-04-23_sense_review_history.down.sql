-- The dates copied into learner_sense_reviews stay (they are the right ones). The frozen history is lost.
BEGIN;
DROP TRIGGER IF EXISTS learner_sense_reviews_card ON learner_sense_reviews;
DROP TRIGGER IF EXISTS review_cards_word_senses ON review_cards;
DROP FUNCTION IF EXISTS sense_takes_word_card();
DROP FUNCTION IF EXISTS word_card_to_senses();
DROP FUNCTION IF EXISTS word_card_json(review_cards);
ALTER TABLE learner_sense_contexts DROP COLUMN IF EXISTS video_id;
ALTER TABLE sense_listening_attempts DROP COLUMN IF EXISTS last_met_at, DROP COLUMN IF EXISTS met_before, DROP COLUMN IF EXISTS video_id;
COMMIT;
