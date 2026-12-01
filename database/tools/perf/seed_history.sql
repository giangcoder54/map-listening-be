-- Long histories: what grows with every day a learner uses the site. Run after seed.sql and seed_users.sql, once.
-- Every synthetic learner (p3u…) gets some of each; perf-heavy@sim.test gets years of it. Test copy only.
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
SELECT setseed(0.17);
SET session_replication_role = replica;
UPDATE directus_users SET role = (SELECT id FROM directus_roles WHERE name ILIKE '%free user%' LIMIT 1) WHERE email LIKE 'p3u%@example.com';
-- who: days of daily rows, goes per day of events, words, cards
CREATE TEMP TABLE who AS
 SELECT id, 40 AS days, 50 AS words, 40 AS cards FROM directus_users WHERE email LIKE 'p3u%@example.com'
 UNION ALL SELECT id, 1500, 3000, 2000 FROM directus_users WHERE email = 'perf-heavy@sim.test';
INSERT INTO user_daily_stats (user_id, day, xp, attempts, goal, reviews)
 SELECT w.id, current_date - g * CASE WHEN w.days > 100 THEN 1 ELSE 4 END, (random() * 90)::int, 1 + (random() * 40)::int, 30, (random() * 5)::int
 FROM who w CROSS JOIN LATERAL generate_series(0, w.days - 1) g ON CONFLICT DO NOTHING;
INSERT INTO user_study_time (user_id, day, seconds)
 SELECT user_id, day, 60 + (random() * 1500)::int FROM user_daily_stats WHERE user_id IN (SELECT id FROM who) ON CONFLICT DO NOTHING;
INSERT INTO user_xp (user_id, xp_total, coins, coins_earned_total)
 SELECT id, days * 40, 500, days * 20 FROM who ON CONFLICT (user_id) DO NOTHING;
INSERT INTO xp_events (user_id, reason, amount, dedupe_key, day, created_at)
 SELECT w.id, (ARRAY['lesson','intensive','extensive','review'])[1 + g % 4], 5, 'sim:' || g, current_date - (g % w.days), now() - (g % w.days) * interval '1 day'
 FROM who w CROSS JOIN LATERAL generate_series(1, w.days * CASE WHEN w.days > 100 THEN 20 ELSE 2 END) g ON CONFLICT DO NOTHING;
INSERT INTO coin_events (user_id, amount, wanted, reason, dedupe_key, day, created_at, balance_after)
 SELECT w.id, 5, 5, (ARRAY['lesson','goal','streak','review'])[1 + g % 4], 'sim:' || g, current_date - (g % w.days), now() - (g % w.days) * interval '1 day', 500
 FROM who w CROSS JOIN LATERAL generate_series(1, w.days * CASE WHEN w.days > 100 THEN 10 ELSE 1 END) g ON CONFLICT DO NOTHING;
-- saved words (real words of the dictionary) and their cards
CREATE TEMP TABLE dict AS SELECT word, row_number() OVER (ORDER BY word) AS n FROM (SELECT DISTINCT word FROM word_meanings WHERE word ~ '^[a-z]{3,12}$' ORDER BY word LIMIT 3000) d;
INSERT INTO user_words (id, user_id, word, shown, meaning, source, date_created)
 SELECT gen_random_uuid(), w.id, d.word, d.word, 'nghĩa của từ', 'dict', now() - d.n * interval '1 hour'
 FROM who w JOIN dict d ON d.n <= w.words ON CONFLICT DO NOTHING;
INSERT INTO review_cards (id, user_id, kind, ref_id, due, stability, difficulty, reps, state, last_review, right_streak)
 SELECT gen_random_uuid(), u.user_id, 'word', u.id, now() + (random() * 40 - 10) * interval '1 day', 1 + random() * 60, 5, 3, 2, now() - interval '3 days', 1
 FROM user_words u WHERE u.user_id IN (SELECT id FROM who) ON CONFLICT DO NOTHING;
CREATE TEMP TABLE s AS SELECT id, row_number() OVER (ORDER BY md5(id::text)) AS n, (SELECT count(*) FROM il_sentences) AS total FROM il_sentences;
INSERT INTO review_cards (id, user_id, kind, ref_id, due, stability, difficulty, reps, state, last_review, right_streak)
 SELECT gen_random_uuid(), w.id, 'sentence', s.id, now() + (random() * 30 - 10) * interval '1 day', 1 + random() * 30, 5, 2, 2, now() - interval '5 days', 1
 FROM who w JOIN s ON s.n <= least(w.cards, s.total) ON CONFLICT DO NOTHING;
INSERT INTO listening_reviews (id, user_id, clip_id, lesson_id, box, due_at, lapses, date_created)
 SELECT gen_random_uuid(), w.id, c.id, c.lesson_id, 1, now() - interval '1 day', 0, now() - interval '20 days'
 FROM who w CROSS JOIN LATERAL (SELECT id, lesson_id FROM listening_clips ORDER BY md5(id::text || w.id::text) LIMIT CASE WHEN w.days > 100 THEN 200 ELSE 10 END) c ON CONFLICT DO NOTHING;
-- the heavy learner's lessons: 10,000 Intensive goes over four years, 40 of them this month
CREATE TEMP TABLE il AS SELECT id, row_number() OVER (ORDER BY id) - 1 AS k FROM il_lessons WHERE status = 'published';
INSERT INTO il_attempts (id, user_id, lesson_id, seq, finished_at, date_created)
 SELECT gen_random_uuid(), h.id, il.id, 20000 + g, d, d
 FROM (SELECT id FROM directus_users WHERE email = 'perf-heavy@sim.test') h CROSS JOIN generate_series(1, 10000) g
 JOIN il ON il.k = g % (SELECT count(*) FROM il)
 CROSS JOIN LATERAL (SELECT now() - (CASE WHEN g <= 40 THEN g % 28 ELSE 40 + g % 1400 END || ' days')::interval AS d) x;
INSERT INTO il_results (attempt_id, sentence_id, round, typed, words_total, words_right, listens, labels, date_created)
 SELECT a.id, z.id, 1, 'i think', 9, 5, 2, '[{"label":"linking","word":"the"}]'::jsonb, a.date_created
 FROM il_attempts a JOIN directus_users h ON h.id = a.user_id AND h.email = 'perf-heavy@sim.test'
 JOIN il_sentences z ON z.lesson_id = a.lesson_id AND z.n <= 8;
SET session_replication_role = origin;
UPDATE il_lessons l SET plays = (SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL);
UPDATE el_lessons l SET plays = (SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL);
UPDATE il_lessons l SET starts = (SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id);
UPDATE el_lessons l SET starts = (SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id);
SELECT stats_rebuild();
VACUUM ANALYZE;
SELECT 'users' AS t, count(*) FROM directus_users UNION ALL SELECT 'daily rows', count(*) FROM user_daily_stats UNION ALL SELECT 'xp events', count(*) FROM xp_events
 UNION ALL SELECT 'coin events', count(*) FROM coin_events UNION ALL SELECT 'saved words', count(*) FROM user_words UNION ALL SELECT 'review cards', count(*) FROM review_cards
 UNION ALL SELECT 'il results', count(*) FROM il_results UNION ALL SELECT 'database MB', pg_database_size('perf') / 1048576;
