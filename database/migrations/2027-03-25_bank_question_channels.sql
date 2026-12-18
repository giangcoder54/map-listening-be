CREATE TABLE bank_question_channel_heads (
    clip_id uuid NOT NULL REFERENCES listening_clips(id) ON DELETE CASCADE,
    channel text NOT NULL CHECK (channel IN ('bank', 'daily')),
    revision integer NOT NULL,
    PRIMARY KEY (clip_id, channel),
    FOREIGN KEY (clip_id, revision) REFERENCES bank_question_revisions(clip_id, revision) ON DELETE RESTRICT
);
