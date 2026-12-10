-- Level system, step 3: one place for how well a learner hears each skill, as an ability θ (Elo/Rasch),
-- code in extensions/custom/src/lib/ability.ts. Old evidence is replayed once into it; profile_evidence and
-- learner_profile.groups stay as they are. Needs 2027-01-31_level_scale.sql. Safe to run again.
-- Rollback: rollback/2027-02-02_learner_skill.down.sql

CREATE TABLE IF NOT EXISTS learner_skill (
	user_id uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	family  text NOT NULL REFERENCES diag_groups(code),
	theta   real NOT NULL DEFAULT 0,
	n       integer NOT NULL DEFAULT 0,
	last_at timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (user_id, family)
);

DO $$
DECLARE
	r record;
	d double precision;
BEGIN
	IF EXISTS (SELECT 1 FROM learner_skill) THEN RETURN; END IF;
	FOR r IN
		SELECT e.user_id, e.value, e.source, e.created_at, e.item_level, p.level AS learner_level,
			coalesce(e.family_code, CASE e.group_code WHEN 'VOCAB' THEN 'V1' WHEN 'MEANING' THEN 'M1' END) AS fam
		FROM profile_evidence e
		JOIN directus_users u ON u.id = e.user_id
		LEFT JOIN learner_profile p ON p.user_id = e.user_id
		-- practice only ever sees the words not known, so vocabulary counts from the test alone
		WHERE e.group_code <> 'VOCAB' OR e.source = 'diag'
		ORDER BY e.id
	LOOP
		CONTINUE WHEN r.fam IS NULL OR r.fam = 'M2' OR NOT EXISTS (SELECT 1 FROM diag_groups WHERE code = r.fam);
		INSERT INTO learner_skill (user_id, family, theta, last_at)
			VALUES (r.user_id, r.fam, (coalesce(r.learner_level, 5) - 5) * 0.5, r.created_at)
			ON CONFLICT DO NOTHING;
		d := (coalesce(r.item_level, r.learner_level, 5) - 5) * 0.5;
		UPDATE learner_skill SET
			theta = theta + 0.4 / (1 + 0.05 * n) * (CASE WHEN r.source = 'diag' THEN 1.5 ELSE 1 END) * (r.value - 1 / (1 + exp(-(theta - d)))),
			n = n + 1,
			last_at = r.created_at
		WHERE user_id = r.user_id AND family = r.fam;
	END LOOP;
END $$;
