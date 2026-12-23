-- Bước 6 của kế hoạch học: sau ít nhất 7 ngày, người học nghe ra từ ở VIDEO MỚI tốt bằng câu đã học không?
-- Chỉ đọc. Chạy: docker exec -i map-listening-db psql -U postgres -d map-listening < database/tools/new_video_recall.sql
--
-- Mỗi dòng tính là một lượt ôn nghe đã trả lời, đúng hạn, cách lần gặp nghĩa đó gần nhất từ 7 ngày trở lên.
--   video mới   lúc trả lời, người này chưa từng gặp nghĩa này ở video đó (chưa lưu từ, chưa ôn, chưa học trọn bài của video đó)
--   câu đã học  đã gặp rồi
-- Video, "đã gặp chưa" và lần gặp trước được chốt vào lượt ôn ngay lúc trả lời (lib/wordPlaces.ts metNow). Admin gỡ hay sửa
-- ví dụ về sau không làm đổi số cũ.
-- Bài Extensive/Intensive của video đó mới làm dở thì không rõ đã nghe tới từ này chưa: met_before để trống, không tính.
-- Không tính: ôn trước hạn, ôn kiểu học lại ở Từ của tôi (đã thấy chữ trước), lượt bỏ qua, lượt lỗi phát.
-- nghe_ra: nhận ra từ. hieu_nghia: chỉ tính trên lượt có hỏi nghĩa. tu_luc: nghe một lần, không trợ giúp, đúng cả hai.
-- Dưới 30 lượt mỗi dòng thì chưa nên kết luận.
SELECT CASE WHEN met_before THEN 'câu đã học' ELSE 'video mới' END AS nguon, count(*) AS luot, count(DISTINCT user_id) AS nguoi, count(DISTINCT sense_id) AS nghia,
	round(100.0 * count(*) FILTER (WHERE recognized) / count(*)) AS nghe_ra_pct,
	round(100.0 * count(*) FILTER (WHERE understood) / nullif(count(*) FILTER (WHERE understood IS NOT NULL), 0)) AS hieu_nghia_pct,
	round(100.0 * count(*) FILTER (WHERE independent AND recognized AND understood) / count(*)) AS tu_luc_pct
FROM sense_listening_attempts
WHERE outcome = 'answered' AND met_before IS NOT NULL AND last_met_at <= closed_at - interval '7 days'
	AND payload->>'from' IS DISTINCT FROM 'learn' AND payload->>'ahead' IS DISTINCT FROM 'true'
GROUP BY met_before ORDER BY met_before;
