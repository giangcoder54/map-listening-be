-- Review: a missed question is paid off by getting its skill right on 2 different days, on another clip
-- (lib/planner.ts picks the clip, lib/ability.ts counts). Safe to run again.
ALTER TABLE learn_item_seen
	ADD COLUMN IF NOT EXISTS owed    smallint NOT NULL DEFAULT 0, -- right reviews still needed
	ADD COLUMN IF NOT EXISTS owed_at timestamptz;                 -- when it was missed, or last reviewed

-- what is waiting for review today starts with the full count
UPDATE learn_item_seen SET owed = 2, owed_at = seen_at WHERE last_right = false AND NOT in_test AND owed_at IS NULL;

CREATE INDEX IF NOT EXISTS learn_item_seen_owed ON learn_item_seen (user_id, owed_at) WHERE owed > 0;
