BEGIN;

-- Keep the stable item identity even if the current source disappears from the index.
CREATE TABLE question_delivery_versions (
    item_id uuid NOT NULL,
    version_hash text NOT NULL CHECK (version_hash ~ '^[0-9a-f]{64}$'),
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
    PRIMARY KEY (item_id, version_hash)
);

CREATE TABLE plan_session_question_versions (
    session_id uuid NOT NULL REFERENCES plan_session_content(session_id) ON DELETE CASCADE,
    item_id uuid NOT NULL,
    version_hash text NOT NULL,
    PRIMARY KEY (session_id, item_id),
    FOREIGN KEY (item_id, version_hash)
        REFERENCES question_delivery_versions (item_id, version_hash) ON DELETE RESTRICT
);

CREATE INDEX plan_session_question_versions_version
    ON plan_session_question_versions (item_id, version_hash);

COMMIT;
