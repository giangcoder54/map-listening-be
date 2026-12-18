ALTER TABLE video_lines ADD COLUMN IF NOT EXISTS src_start_ms int;
ALTER TABLE video_lines_outdated ADD COLUMN IF NOT EXISTS date_created timestamptz DEFAULT now();
