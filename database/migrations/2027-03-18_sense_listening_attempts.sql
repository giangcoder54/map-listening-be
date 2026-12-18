ALTER TABLE learner_sense_reviews ADD COLUMN IF NOT EXISTS fsrs_card jsonb;
ALTER TABLE learner_sense_reviews ADD COLUMN IF NOT EXISTS listening_status text NOT NULL DEFAULT 'unassessed'
    CHECK (listening_status IN ('unassessed', 'learning', 'familiar_context', 'mastered', 'reinforce'));

CREATE TABLE IF NOT EXISTS sense_listening_rules (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    successful_days smallint NOT NULL DEFAULT 3 CHECK (successful_days BETWEEN 1 AND 90),
    contexts smallint NOT NULL DEFAULT 2 CHECK (contexts BETWEEN 1 AND 90),
    stability_days real NOT NULL DEFAULT 21 CHECK (stability_days BETWEEN 1 AND 365)
);
INSERT INTO sense_listening_rules (singleton) VALUES (true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS sense_listening_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    sense_id uuid NOT NULL,
    occurrence_id uuid NOT NULL,
    context_key text NOT NULL,
    payload jsonb NOT NULL,
    issued_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    review_day date,
    recognized boolean,
    understood boolean,
    listens smallint CHECK (listens BETWEEN 0 AND 50),
    assisted boolean,
    independent boolean NOT NULL DEFAULT false,
    outcome text CHECK (outcome IN ('answered', 'skipped', 'playback_error')),
    result jsonb,
    FOREIGN KEY (user_id, sense_id) REFERENCES learner_sense_reviews(user_id, sense_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS sense_listening_one_open ON sense_listening_attempts (user_id, sense_id) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS sense_listening_history ON sense_listening_attempts (user_id, sense_id, review_day DESC, closed_at DESC)
    WHERE independent;
