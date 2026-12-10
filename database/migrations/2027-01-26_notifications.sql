-- The bell in the header. One row = one notice to one learner. No text is stored: `kind` + `data`, the web writes the
-- sentence in the learner's language (src/utils/notices.ts). `dedupe_key` makes sending twice harmless.
CREATE TABLE IF NOT EXISTS notifications (
	id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	user_id     uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	kind        text NOT NULL,
	data        jsonb NOT NULL DEFAULT '{}',
	dedupe_key  text NOT NULL,
	created_at  timestamptz NOT NULL DEFAULT now(),
	read_at     timestamptz,
	UNIQUE (user_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications (user_id, created_at DESC);
