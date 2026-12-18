\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, text, start_ms, end_ms FROM video_lines
WHERE source_video_id = md5('video-1')::uuid AND kind = 'sentence'
  AND end_ms > 0 AND start_ms < 120000
ORDER BY start_ms;
SELECT array_agg(id ORDER BY start_ms) AS line_ids
FROM video_lines WHERE source_video_id = md5('video-1')::uuid
  AND kind = 'sentence' AND end_ms > 0 AND start_ms < 120000
\gset
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.line_id, t.text, t.origin, (t.source_hash <> md5(vl.text)) AS stale
FROM video_line_translations t JOIN video_lines vl ON vl.id = t.line_id
WHERE t.line_id = ANY (:'line_ids'::uuid[]) AND t.languages_code = 'vi-VN';
ROLLBACK;
