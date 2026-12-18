CREATE TABLE IF NOT EXISTS video_lines_outdated (source_video_id uuid PRIMARY KEY);
CREATE TABLE IF NOT EXISTS el_line_subs (lesson_id uuid);
DROP TRIGGER IF EXISTS source_videos_lines ON source_videos;
CREATE TRIGGER source_videos_lines AFTER UPDATE OF transcript ON source_videos
    FOR EACH ROW EXECUTE FUNCTION video_lines_transcript_changed();
