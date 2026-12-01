-- The 20 queries that took the database the most time since the counters started.
-- On the server, from the backend folder:
--   docker exec -i map-listening-db psql -U postgres -d map-listening < database/tools/slow_queries.sql
-- Start counting afresh (before a test, after a fix):  SELECT pg_stat_statements_reset();
-- Queries over 500 ms one by one:  docker logs map-listening-db 2>&1 | grep "duration:"
-- API requests over 500 ms:        docker logs map-listening-api 2>&1 | grep "\[slow\]"

\pset footer off
SELECT round(total_exec_time::numeric / 1000, 1) AS total_s,
	calls,
	round(mean_exec_time::numeric, 1) AS mean_ms,
	round(max_exec_time::numeric) AS max_ms,
	rows,
	left(regexp_replace(query, '\s+', ' ', 'g'), 140) AS query
FROM pg_stat_statements
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY total_exec_time DESC
LIMIT 20;
