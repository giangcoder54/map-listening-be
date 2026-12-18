-- Kho reports sent before runs carried them (POST /listening-lab/lessons/:id/answers, kind 'issue', context.mode 'bank')
-- are copied into the one report box (level_issues). The old rows stay as the record; each copy names its source row, so
-- running this again adds nothing. A copy has no pinned delivery: the admin sees it as a report on the clip's current text.
INSERT INTO level_issues (item_id, user_id, source, issue, comment, question, answer, video_id, start_ms, end_ms, status, resolution, delivery, date_created)
SELECT a.clip_id, a.user_id, 'clip', a.answer, a.comment,
       left(coalesce(c.transcript, ''), 1000), left(coalesce(c.answer, ''), 500),
       coalesce(sv.youtube_video_id, ''), round(coalesce(c.start_time, 0) * 1000)::int,
       CASE WHEN sv.youtube_video_id IS NOT NULL AND c.end_time > c.start_time THEN round(c.end_time * 1000)::int END,
       a.status, CASE WHEN a.status = 'done' THEN 'Đã xử lý trước khi hợp nhất vào hộp báo lỗi câu hỏi.' END,
       jsonb_build_object('channel', 'bank', 'pinned', false, 'legacy_answer_id', a.id, 'lang', coalesce(a.locale, 'vi-VN'),
                          'version_hash', NULL, 'bank_revision', NULL, 'source', jsonb_build_object('type', 'clip', 'id', a.clip_id),
                          'options', '[]'::jsonb, 'answer_id', '', 'submitted_option_id', NULL, 'lines', '[]'::jsonb),
       a.date_created
FROM listening_answers a
JOIN listening_clips c ON c.id = a.clip_id
LEFT JOIN source_videos sv ON sv.id = c.source_video_id
WHERE a.kind = 'issue' AND a.question = 'clip_issue' AND a.context->>'mode' = 'bank' AND a.clip_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM level_issues i WHERE i.delivery->>'legacy_answer_id' = a.id::text);
