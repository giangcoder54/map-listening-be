BEGIN;
INSERT INTO directus_roles (id, name) VALUES ('90000000-0000-4000-8000-000000000001', 'Full QA Admin');
INSERT INTO directus_policies (id, name, admin_access, app_access)
VALUES ('90000000-0000-4000-8000-000000000002', 'Full QA Admin', true, true);
INSERT INTO directus_users (id, email, role, token)
VALUES
    ('90000000-0000-4000-8000-000000000003', 'admin@qa.invalid', '90000000-0000-4000-8000-000000000001', 'guidelingo-full-qa-admin-fixture-only'),
    ('90000000-0000-4000-8000-000000000004', 'learner@qa.invalid', NULL, 'guidelingo-full-qa-learner-fixture-only');
INSERT INTO directus_access (id, role, policy, sort)
VALUES ('90000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000002', 1);

INSERT INTO languages (code, name) VALUES ('vi-VN', 'Vietnamese'), ('ja-JP', 'Japanese');
INSERT INTO source_videos (id, youtube_video_id, title, transcript, transcript_kind)
VALUES ('90000000-0000-4000-8000-000000000011', 'qa000000001', 'Full QA synthetic video',
    '[{"start":1000,"end":3000,"text":"The keys are on the desk."}]', 'asr');
INSERT INTO video_lines (id, source_video_id, start_ms, end_ms, text, kind, origin)
VALUES ('90000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000011', 1000, 3000, 'The keys are on the desk.', 'sentence', 'asr');
INSERT INTO video_lines (id, source_video_id, start_ms, end_ms, text, kind, origin)
SELECT md5('qa-full-line-' || i)::uuid, '90000000-0000-4000-8000-000000000011', i * 3500, i * 3500 + 2000,
    'Synthetic transcript sentence number ' || i || '.', 'sentence', 'asr'
FROM generate_series(2, 400) AS i;
INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
SELECT id, 'vi-VN', 'Phụ đề cho dữ liệu thử.', md5(text), 'human'
FROM video_lines WHERE source_video_id = '90000000-0000-4000-8000-000000000011';
INSERT INTO il_lessons (id, source_video_id, title, start_ms, end_ms, gist_prompt, gist_options, gist_answer, status)
VALUES ('90000000-0000-4000-8000-000000000013', '90000000-0000-4000-8000-000000000011', 'Full QA Intensive',
    1000, 3000, 'Where are the keys?', '["Desk","Car"]', 0, 'published');
INSERT INTO il_sentences (id, lesson_id, line_id, n, start_ms, end_ms, text)
VALUES ('90000000-0000-4000-8000-000000000014', '90000000-0000-4000-8000-000000000013', '90000000-0000-4000-8000-000000000012',
    1, 1000, 3000, 'The keys are on the desk.');
ANALYZE;
COMMIT;
