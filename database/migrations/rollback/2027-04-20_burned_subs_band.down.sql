BEGIN;
ALTER TABLE source_videos DROP CONSTRAINT IF EXISTS source_videos_burned_subs_band_check, DROP COLUMN IF EXISTS burned_subs_band;
COMMIT;
