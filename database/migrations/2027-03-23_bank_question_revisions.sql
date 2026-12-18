CREATE TABLE bank_question_revisions (
    clip_id uuid NOT NULL,
    revision integer NOT NULL CHECK (revision > 0),
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (clip_id, revision)
);
