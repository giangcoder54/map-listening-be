-- Synthetic data for the two transcript read queries. This is a subset of the app schema.
CREATE TABLE source_videos (id uuid PRIMARY KEY, transcript jsonb);
CREATE TABLE video_lines (
    id uuid PRIMARY KEY, source_video_id uuid NOT NULL REFERENCES source_videos,
    kind varchar NOT NULL, text text NOT NULL, start_ms int NOT NULL, end_ms int NOT NULL
);
CREATE INDEX video_lines_video_time ON video_lines (source_video_id, start_ms);
CREATE TABLE video_line_translations (
    line_id uuid NOT NULL REFERENCES video_lines, languages_code varchar NOT NULL,
    text text NOT NULL, source_hash text NOT NULL, origin varchar NOT NULL,
    PRIMARY KEY (line_id, languages_code)
);
INSERT INTO source_videos (id)
SELECT md5('video-' || n)::uuid FROM generate_series(1, 250) AS n;
INSERT INTO video_lines
SELECT md5(v.id::text || '-' || n)::uuid, v.id, 'sentence',
       'The keys are on the desk. ' || n, n * 3000, n * 3000 + 2000
FROM source_videos v CROSS JOIN generate_series(1, 400) AS n;
INSERT INTO video_line_translations
SELECT id, lang, 'QA subtitle ' || lang, md5(CASE WHEN start_ms % 7 = 0 THEN 'old text' ELSE text END), 'human'
FROM video_lines CROSS JOIN (VALUES ('vi-VN'), ('ja-JP')) AS languages(lang)
WHERE start_ms % 11 <> 0;
ANALYZE;
