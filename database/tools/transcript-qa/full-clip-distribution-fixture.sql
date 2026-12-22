BEGIN;
INSERT INTO diag_groups (code) VALUES ('M1'), ('M3'), ('M6') ON CONFLICT DO NOTHING;

INSERT INTO listening_groups (id, name, slug)
VALUES ('90000000-0000-4000-8000-000000000081', 'QA distribution group', 'qa-distribution-group');
INSERT INTO listening_skills (id, group_id, name, slug, diag_family)
VALUES ('90000000-0000-4000-8000-000000000082', '90000000-0000-4000-8000-000000000081',
        'QA distribution skill', 'qa-distribution-skill', 'F1');
INSERT INTO listening_lessons (id, skill_id, short_id, slug, text, kind, status)
VALUES ('90000000-0000-4000-8000-000000000083', '90000000-0000-4000-8000-000000000082',
        'qa-dist', 'qa-distribution', 'QA distribution lesson', 'bank', 'published');
INSERT INTO practice_videos (id, short_id, source_video_id, title, status)
VALUES ('90000000-0000-4000-8000-000000000084', 'qa-dist', '90000000-0000-4000-8000-000000000011',
        'QA distribution video', 'published');
INSERT INTO listening_clips
    (id, lesson_id, source_video_id, start_ms, end_ms, transcript, answer, choices, answer_format, difficulty, level9, role)
VALUES ('90000000-0000-4000-8000-000000000085', '90000000-0000-4000-8000-000000000083',
        '90000000-0000-4000-8000-000000000011', 1000, 3000, 'The keys are on the desk.', 'Desk', '["Car","Shelf"]',
        'choice', 2, 5, 'pool');
INSERT INTO listening_clip_questions (clip_id, lang, question)
VALUES ('90000000-0000-4000-8000-000000000085', 'en-US', 'Where are the keys?');

-- Seed this before applying 03-21 to exercise the carry-forward of the old setting.
INSERT INTO practice_hidden_clips (clip_id) VALUES ('90000000-0000-4000-8000-000000000085');
COMMIT;
