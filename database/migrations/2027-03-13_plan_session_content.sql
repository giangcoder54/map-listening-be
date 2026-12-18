CREATE TABLE IF NOT EXISTS plan_session_content (
    session_id uuid PRIMARY KEY REFERENCES plan_sessions(id) ON DELETE CASCADE,
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object')
);
