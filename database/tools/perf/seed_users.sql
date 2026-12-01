-- The two learners the single-request measurements compare: one with no history, one with a very long one
-- (seed_history.sql gives it). Test copy only.
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
INSERT INTO directus_users (id, email, status, role, first_name, gl_created_at, is_internal)
SELECT gen_random_uuid(), e, 'active', (SELECT id FROM directus_roles WHERE name ILIKE '%free user%' LIMIT 1), 'Sim', now() - interval '400 days', false
FROM unnest(ARRAY['perf-light@sim.test', 'perf-heavy@sim.test'] || ARRAY(SELECT 'perf-new-' || i || '@sim.test' FROM generate_series(1, 60) i)) e
ON CONFLICT (email) DO NOTHING;
