-- Removes only the copies this migration made; review_issues was never touched.
-- A copy handled in the box (status changed or a resolution written there) is kept: that work would be lost.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM level_issues i JOIN review_issues r ON r.id::text = i.delivery->>'legacy_review_issue_id'
               WHERE i.status IS DISTINCT FROM r.status OR (i.status = 'done' AND i.resolution IS DISTINCT FROM 'Đã xử lý trước khi hợp nhất vào hộp báo lỗi câu hỏi.')) THEN
        RAISE EXCEPTION 'Merged reports were handled in the new box; keep them';
    END IF;
    DELETE FROM level_issues WHERE delivery ? 'legacy_review_issue_id';
END $$;
