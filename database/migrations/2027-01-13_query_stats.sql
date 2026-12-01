-- Which queries cost the database most (database/tools/slow_queries.sql reads this).
-- Counting needs shared_preload_libraries=pg_stat_statements (docker-compose.yml, map-listening-db).
-- Safe to run again.

CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Down: DROP EXTENSION pg_stat_statements;
