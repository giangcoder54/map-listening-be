CREATE TABLE bank_question_drafts (
    clip_id uuid PRIMARY KEY REFERENCES listening_clips(id) ON DELETE CASCADE,
    token uuid NOT NULL DEFAULT gen_random_uuid(),
    base_content jsonb NOT NULL CHECK (jsonb_typeof(base_content) = 'object'),
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object')
);
