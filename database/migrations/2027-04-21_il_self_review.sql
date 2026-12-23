-- Intensive, self-review mode (web docs/PLAN-PILOT-INTENSIVE-TU-REVIEW.md): the learner writes the main idea before and after
-- the dictation, both notes are compared with the passage's points, then they review the transcript themselves.
--   il_lessons.self_review   opt-in per passage. The mode of a go is in its delivered version, so an open go never changes flow
--   il_lessons.gist_points   [{ id, role: main|detail, text, lines: [n] }] the ideas to understand and the sentences that say them.
--                            Other languages: il_translations, key gp:<id>
--   il_notes                 what the learner wrote after each whole listen (text NULL = skipped). Never changed once sent
--   il_note_checks           one comparison per go
--   il_review_marks          what the learner did with a span of a sentence (word positions in the delivered text). Their own
--                            words about themselves: never evidence for the Level
-- Rollback: rollback/2027-04-21_il_self_review.down.sql
BEGIN;
ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS self_review boolean NOT NULL DEFAULT false,
	ADD COLUMN IF NOT EXISTS gist_points jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(gist_points) = 'array');
ALTER TABLE il_attempts ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

CREATE TABLE IF NOT EXISTS il_notes (
	attempt_id   uuid NOT NULL REFERENCES il_attempts(id) ON DELETE CASCADE,
	round        smallint NOT NULL CHECK (round IN (1, 2)),
	text         text,
	listens      smallint NOT NULL DEFAULT 1,
	date_created timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (attempt_id, round)
);
CREATE TABLE IF NOT EXISTS il_note_checks (
	attempt_id     uuid PRIMARY KEY REFERENCES il_attempts(id) ON DELETE CASCADE,
	input_hash     text,
	status         text NOT NULL CHECK (status IN ('pending', 'done', 'skipped', 'failed')),
	reason         text,
	result         jsonb,
	model          text,
	prompt_version smallint,
	tokens_in      integer,
	tokens_out     integer,
	ms             integer,
	date_created   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS il_note_checks_hash ON il_note_checks (input_hash) WHERE status = 'done';
CREATE TABLE IF NOT EXISTS il_review_marks (
	attempt_id   uuid NOT NULL REFERENCES il_attempts(id) ON DELETE CASCADE,
	sentence_id  uuid NOT NULL,
	from_i       smallint NOT NULL CHECK (from_i >= 0),
	to_i         smallint NOT NULL,
	action       text NOT NULL CHECK (action IN ('flag', 'seen', 'again', 'slip', 'lookup', 'example', 'saved')),
	sense_id     uuid REFERENCES lex_senses(id) ON DELETE SET NULL,
	date_created timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (attempt_id, sentence_id, from_i, to_i, action),
	CHECK (to_i >= from_i)
);
COMMIT;
