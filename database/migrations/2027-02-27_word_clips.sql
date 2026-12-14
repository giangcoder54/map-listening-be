-- A word with no Extensive video can be heard in a real clip of the library instead of the machine voice:
-- the clip sits on the word's own place (lex_occurrences owner_type 'word'). Edited in /admin/library?tab=words.
-- Safe to run again. Rollback: rollback/2027-02-27_word_clips.down.sql
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS source_video_id uuid REFERENCES source_videos(id) ON DELETE SET NULL;
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS line_text text;
ALTER TABLE lex_occurrences ADD COLUMN IF NOT EXISTS line_tr text;
