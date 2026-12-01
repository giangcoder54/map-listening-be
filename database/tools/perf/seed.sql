-- Synthetic learning activity from every source the pages and the Dashboard read. Test copy only (database "perf").
-- psql -v users=N -v days=D   (run once per copy)
DO $g$ BEGIN IF current_database() <> 'perf' THEN RAISE EXCEPTION 'not the test copy'; END IF; END $g$;
SELECT setseed(0.42);
SET session_replication_role = replica; -- bulk load: no per-row triggers; plays recounted at the end
INSERT INTO directus_users (id, email, status, gl_created_at, is_internal)
 SELECT gen_random_uuid(), 'p3u'||i||'@example.com', 'active', now() - random() * (:days || ' days')::interval, i % 97 = 0 FROM generate_series(1, :users) i;
CREATE TEMP TABLE u AS SELECT id, row_number() OVER (ORDER BY email) AS k, gl_created_at AS since FROM directus_users WHERE email LIKE 'p3u%@example.com';
CREATE TEMP TABLE cs AS SELECT id, row_number() OVER (ORDER BY id) - 1 AS k FROM listening_lessons;
CREATE TEMP TABLE il AS SELECT id, row_number() OVER (ORDER BY id) - 1 AS k FROM il_lessons;
CREATE TEMP TABLE el AS SELECT id, row_number() OVER (ORDER BY id) - 1 AS k FROM el_lessons;
CREATE TEMP TABLE n AS SELECT (SELECT count(*) FROM cs) cs, (SELECT count(*) FROM il) il, (SELECT count(*) FROM el) el;
-- one "visit" = a learner on a moment between sign-up and now; some moments right around Vietnam midnight
CREATE TEMP TABLE v AS
 SELECT u.id AS user_id, u.k, g, CASE WHEN g % 11 = 0
   THEN least(now(), (date_trunc('day', (u.since + random() * (now() - u.since)) AT TIME ZONE 'Asia/Ho_Chi_Minh') + (random() * 4 - 2) * interval '1 minute') AT TIME ZONE 'Asia/Ho_Chi_Minh')
   ELSE u.since + random() * (now() - u.since) END AS at
 FROM u CROSS JOIN generate_series(1, 24) g;
-- a few today
INSERT INTO v SELECT id, k, 25, now() - random() * interval '30 minutes' FROM u WHERE k % 9 = 0;
-- Connected Speech answers (some [HEARD], some without a lesson, some guests)
INSERT INTO listening_attempts (id, user_id, lesson_id, answer, is_correct, attempt_number, date_created)
 SELECT gen_random_uuid(), CASE WHEN v.k % 53 = 0 THEN NULL ELSE v.user_id END,
   CASE WHEN (v.g + j) % 17 = 0 THEN NULL ELSE cs.id END,
   CASE WHEN j = 3 THEN '[HEARD]' ELSE 'x' END, random() < 0.6, 1 + (j % 3 = 2)::int, v.at + j * interval '9 seconds'
 FROM v CROSS JOIN n CROSS JOIN generate_series(1, 4) j JOIN cs ON cs.k = (v.k * 3 + v.g) % n.cs WHERE v.g % 3 = 0 AND v.at + j * interval '9 seconds' <= now();
INSERT INTO listening_lesson_learners (lesson_id, learner_key, user_id, date_created)
 SELECT DISTINCT ON (cs.id, v.user_id) cs.id, 'p3:'||v.user_id, CASE WHEN v.k % 41 = 0 THEN NULL ELSE v.user_id END, v.at
 FROM v CROSS JOIN n JOIN cs ON cs.k = (v.k * 3 + v.g) % n.cs WHERE v.g % 3 = 0 ORDER BY cs.id, v.user_id, v.at;
INSERT INTO listening_progress (user_id, lesson_id, status, completed_at, date_created, date_updated)
 SELECT DISTINCT ON (v.user_id, cs.id) v.user_id, cs.id, CASE WHEN v.g % 2 = 0 THEN 'completed' ELSE 'in_progress' END,
   CASE WHEN v.g % 2 = 0 THEN v.at END, v.at, least(now(), v.at + CASE WHEN v.g % 12 = 0 THEN interval '3 days' ELSE interval '0' END)
 FROM v CROSS JOIN n JOIN cs ON cs.k = (v.k * 3 + v.g) % n.cs WHERE v.g % 3 = 0 ORDER BY v.user_id, cs.id, v.at;
-- Intensive goes: lessons repeat (first start / first finish matter), some unfinished
INSERT INTO il_attempts (id, user_id, lesson_id, seq, finished_at, date_created)
 SELECT gen_random_uuid(), v.user_id, il.id, 100 + v.g, CASE WHEN v.g % 5 = 0 THEN NULL ELSE least(now(), v.at + CASE WHEN v.g % 13 = 1 THEN interval '20 hours' ELSE interval '6 minutes' END) END, v.at
 FROM v CROSS JOIN n JOIN il ON il.k = (v.k * 7 + v.g / 4) % n.il WHERE v.g % 3 = 1;
INSERT INTO il_results (attempt_id, sentence_id, round, typed, words_total, words_right, listens, labels, date_created)
 SELECT a.id, s.id, r, 'x', CASE WHEN s.n % 9 = 0 THEN 0 ELSE 9 END, CASE WHEN s.n % 9 = 0 THEN 0 ELSE floor(random() * 10)::int END, 1, '[]'::jsonb, least(now(), a.date_created + s.n * interval '7 seconds')
 FROM il_attempts a JOIN u ON u.id = a.user_id JOIN il_sentences s ON s.lesson_id = a.lesson_id AND s.n <= 8 CROSS JOIN generate_series(1, 2) r WHERE r = 1 OR s.n % 3 = 0;
-- Extensive goes
INSERT INTO el_attempts (id, user_id, lesson_id, total, right_count, answers, finished_at, date_created, subs_used)
 SELECT gen_random_uuid(), v.user_id, el.id, 3, 2,
   jsonb_build_object('q1', jsonb_build_object('right', random() < 0.7), 'q2', jsonb_build_object('right', random() < 0.5), 'q3', jsonb_build_object('right', true)),
   CASE WHEN v.g % 5 = 0 THEN NULL ELSE least(now(), v.at + CASE WHEN v.g % 13 = 2 THEN interval '26 hours' ELSE interval '5 minutes' END) END, v.at, v.g % 4 = 0
 FROM v CROSS JOIN n JOIN el ON el.k = (v.k * 11 + v.g / 4) % n.el WHERE v.g % 3 = 2;
INSERT INTO learning_events (day, actor_key, user_id, anonymous_id, event, lesson_id, step, path, human)
 SELECT DISTINCT ON (day, actor_key, event) * FROM (
  SELECT (v.at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day, 'p3a'||(v.k % 900) AS actor_key, CASE WHEN v.g % 4 = 0 THEN v.user_id END AS user_id, 'p3a'||(v.k % 900) AS anonymous_id,
    (ARRAY['visit','lesson_open','lesson_start','result','landing'])[1 + (v.g + v.k) % 5] AS event, NULL::uuid AS lesson_id, CASE WHEN (v.g + v.k) % 5 = 4 THEN (ARRAY['play','answer','right','cta'])[1 + v.g % 4] END AS step, '/' AS path, v.k % 31 <> 0 AS human
  FROM v WHERE v.g <= 10) x
 ON CONFLICT DO NOTHING;
SET session_replication_role = origin;
UPDATE il_lessons l SET plays = (SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL);
UPDATE el_lessons l SET plays = (SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL);
UPDATE il_lessons l SET starts = (SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id);
UPDATE el_lessons l SET starts = (SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id);
ANALYZE;
SELECT 'users', count(*) FROM directus_users UNION ALL SELECT 'cs answers', count(*) FROM listening_attempts UNION ALL SELECT 'il_results', count(*) FROM il_results
 UNION ALL SELECT 'il_attempts', count(*) FROM il_attempts UNION ALL SELECT 'el_attempts', count(*) FROM el_attempts UNION ALL SELECT 'events', count(*) FROM learning_events;
