-- Removes only the copies this migration made; the original rows in listening_answers were never touched.
-- A copy already handled in the box (status changed or a resolution written there) is kept: that work would be lost.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM level_issues i JOIN listening_answers a ON a.id::text = i.delivery->>'legacy_answer_id'
               WHERE i.status IS DISTINCT FROM a.status OR (i.status = 'done' AND i.resolution IS DISTINCT FROM 'Đã xử lý trước khi hợp nhất vào hộp báo lỗi câu hỏi.')) THEN
        RAISE EXCEPTION 'Merged reports were handled in the new box; keep them';
    END IF;
    DELETE FROM level_issues WHERE delivery ? 'legacy_answer_id';
END $$;
