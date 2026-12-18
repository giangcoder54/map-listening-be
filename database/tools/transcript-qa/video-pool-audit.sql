BEGIN READ ONLY;
SELECT video_id, array_agg(DISTINCT source ORDER BY source) AS sources
FROM video_content_pool_uses
WHERE video_id IS NOT NULL
GROUP BY video_id
HAVING count(DISTINCT pool) > 1
ORDER BY video_id;
ROLLBACK;
