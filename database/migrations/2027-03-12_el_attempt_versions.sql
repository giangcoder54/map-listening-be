CREATE TABLE IF NOT EXISTS el_delivered_versions (
    hash text PRIMARY KEY,
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object')
);
CREATE TABLE IF NOT EXISTS el_attempt_versions (
    attempt_id uuid PRIMARY KEY REFERENCES el_attempts(id) ON DELETE CASCADE,
    version_hash text NOT NULL REFERENCES el_delivered_versions(hash)
);
