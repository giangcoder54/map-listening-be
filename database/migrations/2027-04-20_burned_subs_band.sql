-- Subtitles drawn into the picture often sit in one band at the bottom: only that band is covered then, so the learner still
-- sees the faces and the place. A share of the picture's height, from the bottom. NULL = the whole picture is covered, as before.
-- Rollback: rollback/2027-04-20_burned_subs_band.down.sql
BEGIN;
ALTER TABLE source_videos ADD COLUMN burned_subs_band smallint,
	ADD CONSTRAINT source_videos_burned_subs_band_check CHECK (burned_subs_band IS NULL OR (has_burned_subs AND burned_subs_band BETWEEN 10 AND 60));
COMMENT ON COLUMN source_videos.burned_subs_band IS 'With has_burned_subs: percent of the height, from the bottom, that holds the subtitles. NULL = cover the whole picture';
COMMIT;
