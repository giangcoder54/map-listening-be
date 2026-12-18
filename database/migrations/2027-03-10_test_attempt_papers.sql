-- Server-only paper data. No Directus permissions are granted for this table.
CREATE TABLE IF NOT EXISTS test_attempt_papers (
    attempt_id uuid PRIMARY KEY REFERENCES test_attempts(id) ON DELETE CASCADE,
    paper jsonb NOT NULL CHECK (jsonb_typeof(paper) = 'object')
);
