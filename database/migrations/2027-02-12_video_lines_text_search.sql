-- "How it is used" looks for a video where someone says a phrase (lib/levelWords.ts, ILIKE on video_lines.text).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS video_lines_text_trgm ON video_lines USING gin (text gin_trgm_ops);
