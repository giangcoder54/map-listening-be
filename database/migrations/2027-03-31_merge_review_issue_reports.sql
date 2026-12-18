-- Reports sent from the daily review popup (review_issues, written until now by POST /daily-review/report) were never read
-- by any admin screen. They are copied into the one report box (level_issues, channel 'review'). The old rows stay as the
-- record; each copy names its source row, so running this again adds nothing. Only a card id that is a uuid can be copied
-- (item_id is a uuid). The clip fields are what the page sent: the admin sees them as an approximate range, never as
-- what was played. Reports sent after this change are filed by the server (v1/reviewRoutes.ts) with the clip read there.
INSERT INTO level_issues (item_id, user_id, source, issue, comment, question, answer, video_id, start_ms, end_ms, status, resolution, delivery, date_created)
SELECT r.card_id::uuid, r.user_id, 'review_' || r.card_kind, r.issue, r.comment, left(coalesce(r.word, ''), 1000), '',
       coalesce(r.video_id, ''), coalesce(r.start_ms, 0), r.end_ms,
       r.status, CASE WHEN r.status = 'done' THEN 'Đã xử lý trước khi hợp nhất vào hộp báo lỗi câu hỏi.' END,
       jsonb_build_object('channel', 'review', 'pinned', false, 'legacy_review_issue_id', r.id, 'lang', 'vi-VN',
                          'version_hash', NULL, 'bank_revision', NULL, 'source', jsonb_build_object('type', 'review_' || r.card_kind, 'id', r.card_id),
                          'options', '[]'::jsonb, 'answer_id', '', 'submitted_option_id', NULL, 'lines', '[]'::jsonb),
       r.date_created
FROM review_issues r
WHERE r.card_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND NOT EXISTS (SELECT 1 FROM level_issues i WHERE i.delivery->>'legacy_review_issue_id' = r.id::text);
