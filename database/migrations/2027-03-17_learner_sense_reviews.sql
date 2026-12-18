CREATE TABLE IF NOT EXISTS learner_sense_reviews (
    user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
    sense_id uuid NOT NULL REFERENCES lex_senses(id) ON DELETE RESTRICT,
    saved_at timestamptz NOT NULL DEFAULT now(),
    due_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, sense_id)
);
CREATE INDEX IF NOT EXISTS learner_sense_reviews_due ON learner_sense_reviews (user_id, due_at);

CREATE TABLE IF NOT EXISTS learner_sense_contexts (
    user_id uuid NOT NULL,
    sense_id uuid NOT NULL,
    occurrence_id uuid NOT NULL,
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, sense_id, occurrence_id),
    FOREIGN KEY (user_id, sense_id) REFERENCES learner_sense_reviews(user_id, sense_id) ON DELETE CASCADE
);
-- Keep the occurrence identity when an example is later retired or removed.
