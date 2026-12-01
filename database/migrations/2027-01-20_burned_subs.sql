-- A video with subtitles drawn into the picture: Intensive Listening covers it while the learner listens and types.
-- Ticked by the team in the admin (Intensive lesson > Sửa thông tin bài). Safe to run again.

ALTER TABLE source_videos ADD COLUMN IF NOT EXISTS has_burned_subs boolean NOT NULL DEFAULT false;
