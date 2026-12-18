CREATE TABLE IF NOT EXISTS learner_sense_lessons (
    user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
    sense_id uuid NOT NULL REFERENCES lex_senses(id) ON DELETE RESTRICT,
    learnt_on date NOT NULL,
    PRIMARY KEY (user_id, sense_id)
);

CREATE INDEX IF NOT EXISTS learner_sense_lessons_daily
    ON learner_sense_lessons (user_id, learnt_on);
