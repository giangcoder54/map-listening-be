BEGIN;
INSERT INTO directus_users (id, email, token) VALUES
('90000000-0000-4000-8000-000000000021', 'extensive@qa.invalid', 'guidelingo-full-qa-extensive-fixture-only'),
('90000000-0000-4000-8000-000000000022', 'daily@qa.invalid', 'guidelingo-full-qa-daily-fixture-only'),
('90000000-0000-4000-8000-000000000023', 'weekly@qa.invalid', 'guidelingo-full-qa-weekly-fixture-only');
INSERT INTO listen_levels (level, cefr) VALUES (1, 'A1') ON CONFLICT DO NOTHING;
INSERT INTO diag_groups (code) VALUES ('F1') ON CONFLICT DO NOTHING;
INSERT INTO level_skills (level, family, sort) VALUES (1, 'F1', 1) ON CONFLICT DO NOTHING;
INSERT INTO learner_profile (user_id, level) VALUES
('90000000-0000-4000-8000-000000000022', 1), ('90000000-0000-4000-8000-000000000023', 1);

INSERT INTO el_lessons (id, source_video_id, title, start_ms, end_ms, level, listen_for, status)
VALUES ('90000000-0000-4000-8000-000000000024', '90000000-0000-4000-8000-000000000011', 'Full QA Extensive', 1000, 6000, 1, 'Where are the keys?', 'published');
INSERT INTO el_segments (id, lesson_id, n, start_ms, end_ms)
VALUES ('90000000-0000-4000-8000-000000000025', '90000000-0000-4000-8000-000000000024', 1, 1000, 6000);
INSERT INTO el_questions (id, lesson_id, segment_id, prompt, options, answer, answer_start, answer_end)
VALUES ('90000000-0000-4000-8000-000000000026', '90000000-0000-4000-8000-000000000024', '90000000-0000-4000-8000-000000000025',
    'Where are the keys?', '["Desk","Car"]', 0, 1000, 3000);
INSERT INTO el_attempts (user_id, lesson_id, level, kind, finished_at)
VALUES ('90000000-0000-4000-8000-000000000021', '90000000-0000-4000-8000-000000000024', 1, 'first', now() - interval '1 day');

INSERT INTO learn_passages (id, source_video_id, start_ms, end_ms, level, pool)
VALUES ('90000000-0000-4000-8000-000000000027', '90000000-0000-4000-8000-000000000011', 1000, 6000, 1, 'practice');
INSERT INTO learn_items (id, passage_id, source, source_id, family, format, level)
VALUES ('90000000-0000-4000-8000-000000000028', '90000000-0000-4000-8000-000000000027', 'el_question',
    '90000000-0000-4000-8000-000000000026', 'F1', 'F1', 1);
INSERT INTO plan_weeks (id, user_id, week_start, level, focus)
VALUES ('90000000-0000-4000-8000-000000000029', '90000000-0000-4000-8000-000000000022', date_trunc('week', now())::date, 1, 'F1');
INSERT INTO plan_sessions (id, week_id, user_id, n, minutes, stages) VALUES
('90000000-0000-4000-8000-000000000030', '90000000-0000-4000-8000-000000000029', '90000000-0000-4000-8000-000000000022', 1, 10,
'[{"key":"main","items":["90000000-0000-4000-8000-000000000028"],"extra":true}]');

INSERT INTO source_videos (id, youtube_video_id, title)
VALUES ('90000000-0000-4000-8000-000000000031', 'qa000000002', 'Full QA test source');
INSERT INTO learn_passages (id, source_video_id, start_ms, end_ms, level, pool)
VALUES ('90000000-0000-4000-8000-000000000032', '90000000-0000-4000-8000-000000000031', 1000, 6000, 1, 'test');
INSERT INTO test_questions (id, source_video_id, start_ms, end_ms, prompt, options, answer)
SELECT md5('full-qa-test-question-' || i)::uuid, '90000000-0000-4000-8000-000000000031',
       1000, 6000, 'What did they hear?', '["Desk","Car"]', 0
FROM generate_series(1, 21) i;
INSERT INTO learn_items (id, passage_id, source, source_id, family, format, level, state)
SELECT md5('full-qa-test-item-' || i)::uuid, '90000000-0000-4000-8000-000000000032', 'test_question',
       md5('full-qa-test-question-' || i)::uuid, 'F1', 'F1', 1, CASE WHEN i = 21 THEN 'trial' ELSE 'test' END
FROM generate_series(1, 21) i;
-- A qualifying past result makes the real skip endpoint available regardless of the current weekly window.
INSERT INTO test_attempts (user_id, kind, level, result, percent, passed, started_at, submitted_at)
VALUES ('90000000-0000-4000-8000-000000000023', 'weekly', 1,
    '{"passed":true,"new_level":1,"skills":[{"family":"F1","pct":100}]}', 100, true, now() - interval '8 days', now() - interval '8 days');
COMMIT;
