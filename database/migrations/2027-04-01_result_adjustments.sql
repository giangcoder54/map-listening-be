-- R8: when staff confirm a question was wrong, the results it spoiled are adjusted and every change is written here:
-- who, when, what it was before and after. One row per (report, learner, kind, ref), so applying twice pays nobody twice.
--   scope 'test'    a weekly test score (ref = attempt id), only ever raised
--   scope 'skill'   ability given back for a first answer marked wrong (ref = skill family)
--   scope 'mistake' the miss of this question taken out of the review list (ref = item id)
--   scope 'pass'    a test that would now pass: waits for staff (status 'pending') before the result, level and gems change
CREATE TABLE IF NOT EXISTS result_adjustments (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	issue_id uuid NOT NULL REFERENCES level_issues(id) ON DELETE RESTRICT,
	item_id uuid,
	user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	scope text NOT NULL CHECK (scope IN ('test', 'skill', 'mistake', 'pass')),
	ref text NOT NULL DEFAULT '',
	before jsonb,
	after jsonb,
	status text NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'pending', 'approved', 'rejected')),
	note text,
	adjusted_by uuid,
	date_created timestamptz NOT NULL DEFAULT now(),
	date_decided timestamptz,
	UNIQUE (issue_id, user_id, scope, ref)
);
CREATE INDEX IF NOT EXISTS result_adjustments_issue ON result_adjustments (issue_id, status);
CREATE INDEX IF NOT EXISTS result_adjustments_user ON result_adjustments (user_id, date_created DESC);
