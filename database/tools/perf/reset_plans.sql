-- Every sim learner is without a plan for this week again, so bench.mjs can measure planning. Test copy only.
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
DELETE FROM plan_weeks WHERE week_start >= date_trunc('week', now())::date AND user_id IN (SELECT id FROM directus_users WHERE email LIKE 'perf-%@sim.test' OR email LIKE 'p3u%@example.com');
SELECT pg_stat_statements_reset() IS NOT NULL;
