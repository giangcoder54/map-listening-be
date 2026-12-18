CREATE TABLE IF NOT EXISTS learner_known_senses (
    user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
    sense_id uuid NOT NULL REFERENCES lex_senses(id) ON DELETE RESTRICT,
    declared_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, sense_id)
);
