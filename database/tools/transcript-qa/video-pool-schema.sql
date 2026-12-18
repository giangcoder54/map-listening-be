ALTER TABLE listening_clips ADD COLUMN IF NOT EXISTS source_video_id uuid;
ALTER TABLE diag_forms ADD COLUMN IF NOT EXISTS passage_video_id uuid;
ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS il_sentence_id uuid;
ALTER TABLE diag_questions ADD COLUMN IF NOT EXISTS il_lesson_id uuid;
CREATE TABLE IF NOT EXISTS learn_passages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_video_id uuid, pool text, start_ms int, end_ms int,
    UNIQUE (source_video_id, start_ms, end_ms)
);
CREATE TABLE IF NOT EXISTS lex_occurrences (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_video_id uuid, line_id uuid);
ALTER TABLE diag_items ADD COLUMN IF NOT EXISTS id uuid;
