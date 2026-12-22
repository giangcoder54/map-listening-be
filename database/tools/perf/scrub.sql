-- Personal data out of the copy, before the API starts (sim.sh runs it). Test copy only.
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
SET session_replication_role = replica;
TRUNCATE directus_sessions, directus_activity, directus_revisions, directus_notifications, directus_comments, support_messages, comments,
	coop_messages, listening_feedback, listening_answers, affiliate_payouts, affiliate_payout_requests, affiliates, site_testimonials CASCADE;
UPDATE directus_users SET email = 'u-' || id || '@sim.test', first_name = 'Sim', last_name = NULL, password = NULL, token = NULL, tfa_secret = NULL,
	location = NULL, description = NULL, avatar = NULL, avatar_url = NULL, external_identifier = NULL, auth_data = NULL, provider = 'default',
	signup_referrer = NULL, signup_landing = NULL, learning_goal_other = NULL, heard_from_other = NULL, country = NULL, referral_code = NULL;
DELETE FROM purchase_histories;
DELETE FROM master_wallet;
UPDATE level_issues SET comment = NULL, typed = NULL;
UPDATE il_issues SET comment = NULL, typed = NULL;
UPDATE el_issues SET comment = NULL;
SET session_replication_role = origin;
