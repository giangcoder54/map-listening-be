-- The words of a subtitle translation that mean the taught word, where they differ from its meaning
-- ("phương thuốc" in the word bank, "bài thuốc" in the subtitle). Coloured under the video in the new-words stage.
ALTER TABLE lex_notes ADD COLUMN IF NOT EXISTS mark text;
