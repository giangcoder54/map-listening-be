-- Level, word and session history for the sim learners (bench.mjs). Run after seed_users.sql, seed.sql and seed_history.sql. Test copy only.
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
SELECT setseed(0.23);
SET session_replication_role = replica;
CREATE TEMP TABLE w AS SELECT id, email, 1 + (row_number() OVER (ORDER BY email) % 6)::int AS level FROM directus_users
	WHERE email LIKE 'perf-%@sim.test' OR email LIKE 'p3u%@example.com';
UPDATE w SET level = 3 WHERE email IN ('perf-light@sim.test', 'perf-heavy@sim.test');
INSERT INTO learner_profile (user_id, level, level_at, minutes)
	SELECT id, level, now() - interval '20 days', (ARRAY[20, 25, 30])[1 + level % 3] FROM w ON CONFLICT (user_id) DO UPDATE SET level = EXCLUDED.level, minutes = EXCLUDED.minutes;
INSERT INTO learner_skill (user_id, family, theta, n) SELECT w.id, f.family, random() * 2 - 1, 30 FROM w CROSS JOIN (SELECT DISTINCT family FROM level_skills) f ON CONFLICT DO NOTHING;
-- the long-time learner: a year of finished sessions with new words and answered questions
CREATE TEMP TABLE h AS SELECT id FROM directus_users WHERE email = 'perf-heavy@sim.test';
INSERT INTO plan_weeks (user_id, week_start, level, focus) SELECT h.id, (date_trunc('week', now()) - g * interval '7 days')::date, 3, 'M1' FROM h CROSS JOIN generate_series(1, 60) g ON CONFLICT DO NOTHING;
CREATE TEMP TABLE occ AS SELECT o.id, o.sense_id, row_number() OVER (ORDER BY md5(o.id::text)) AS k FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id WHERE o.owner_type IN ('el_lesson', 'word') AND o.sense_id IS NOT NULL AND e.cefr IN ('A1', 'A2', 'B1');
CREATE TEMP TABLE it AS SELECT id, passage_id, row_number() OVER (ORDER BY md5(id::text)) AS k FROM learn_items WHERE state = 'practice';
INSERT INTO plan_sessions (week_id, user_id, n, minutes, status, finished_at, day, date_created, stages)
	SELECT p.id, p.user_id, d, 20, 'finished', (p.week_start + d)::timestamptz, p.week_start + d, (p.week_start + d)::timestamptz,
		jsonb_build_array(jsonb_build_object('key', 'words', 'items', (SELECT jsonb_agg(o.id) FROM occ o WHERE o.k BETWEEN x.n * 5 + 1 AND x.n * 5 + 5), 'right', 5, 'total', 5),
			jsonb_build_object('key', 'main', 'family', 'M1', 'items', (SELECT jsonb_agg(i.id) FROM it i WHERE i.k BETWEEN x.n * 8 + 1 AND x.n * 8 + 8), 'right', 6, 'total', 8, 'answers', '{}'::jsonb))
	FROM plan_weeks p JOIN h ON h.id = p.user_id CROSS JOIN generate_series(0, 4) d CROSS JOIN LATERAL (SELECT ((date_trunc('week', now())::date - p.week_start) / 7 - 1) * 5 + d AS n) x WHERE p.week_start < date_trunc('week', now())::date;
INSERT INTO learn_item_seen (user_id, item_id, passage_id, first_at, seen_at, times, last_right)
	SELECT h.id, i.id, i.passage_id, now() - interval '60 days', now() - (i.k % 60) * interval '1 day', 1, i.k % 4 <> 0 FROM h JOIN it i ON i.k <= 2400 ON CONFLICT DO NOTHING;
INSERT INTO learner_sense_reviews (user_id, sense_id, saved_at, due_at) SELECT DISTINCT ON (o.sense_id) h.id, o.sense_id, now() - interval '30 days', now() + (random() * 20 - 10) * interval '1 day' FROM h JOIN occ o ON o.k <= 1500 ON CONFLICT DO NOTHING;
SET session_replication_role = origin;
VACUUM ANALYZE;
SELECT 'levels', count(*) FROM learner_profile UNION ALL SELECT 'heavy sessions', count(*) FROM plan_sessions WHERE user_id = (SELECT id FROM h) UNION ALL SELECT 'heavy seen', count(*) FROM learn_item_seen WHERE user_id = (SELECT id FROM h);
