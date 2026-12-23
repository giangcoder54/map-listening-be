-- A video that did not play for a learner, written down by the page itself (web src/utils/playError.ts, POST /video-errors),
-- so it is known without anyone pressing "report". Shown on admin > Số liệu > Hôm nay (lib/learnersToday.ts).
--   code   YouTube's own number (2, 5, 100, 101, 150, 153), or 'timeout' (asked to play, nothing after 20 s) / 'stuck'
--          (stopped moving for 20 s while playing) / 'script'
--          (YouTube itself could not be loaded)
-- Rollback: rollback/2027-04-24_video_play_errors.down.sql
BEGIN;
CREATE TABLE IF NOT EXISTS video_play_errors (
	id           bigserial PRIMARY KEY,
	user_id      uuid REFERENCES directus_users(id) ON DELETE CASCADE,
	video_id     text NOT NULL CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
	code         text NOT NULL,
	page         text NOT NULL DEFAULT '',
	date_created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS video_play_errors_day ON video_play_errors (date_created);
CREATE INDEX IF NOT EXISTS video_play_errors_user ON video_play_errors (user_id, date_created DESC);
COMMIT;
