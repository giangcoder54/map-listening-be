-- Admin Dashboard numbers counted ahead. The Dashboard read the whole learning history on every computation, so it
-- took longer every week (about 6 s today, over a minute with ten times the history).
--
-- stats_user_day: what one account (or the guests: user_id null) did on one Vietnam day, per lesson.
--   answers      clips answered, Intensive sentences typed, Extensive questions answered
--   tries        the answers that count for a lesson (not '[HEARD]', lesson known)
--   first_tries  tries with a first-try score; score = the sum of those scores (0-1 each)
--   starts       first time a lesson was opened          finishes   first completion of a lesson
--   done         finished something that day (North Star)
--   go, go_done  an Intensive / Extensive go opened or finished that day / finished that day (visitor journey)
-- Team and test accounts are left out when reading, not here: marking one changes the numbers at once.
--
-- Filled by stats_catch_up(back): recounts from `back` days before the last counted day up to today. The Dashboard
-- calls it with 0 (today, or since the last count), the nightly job with 3 (extensions/custom/src/hook), the admin button
-- calls stats_rebuild() (all history: after deleting lessons or fixing old rows).
-- Definitions: extensions/custom/src/v1/adminDashboardRoutes.ts. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS stats_user_day (
	day         date NOT NULL,
	user_id     uuid REFERENCES directus_users(id) ON DELETE CASCADE,
	lesson_id   uuid,
	answers     integer NOT NULL DEFAULT 0,
	tries       integer NOT NULL DEFAULT 0,
	first_tries integer NOT NULL DEFAULT 0,
	score       numeric NOT NULL DEFAULT 0,
	starts      integer NOT NULL DEFAULT 0,
	finishes    integer NOT NULL DEFAULT 0,
	done        boolean NOT NULL DEFAULT false,
	go          boolean NOT NULL DEFAULT false,
	go_done     boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS stats_user_day_day ON stats_user_day (day);
CREATE INDEX IF NOT EXISTS stats_user_day_user ON stats_user_day (user_id, day);
CREATE TABLE IF NOT EXISTS stats_state (one boolean PRIMARY KEY DEFAULT true CHECK (one), refreshed_day date NOT NULL);

-- So that recounting a few days reads only those days
CREATE INDEX IF NOT EXISTS il_results_date_idx ON il_results (date_created);
CREATE INDEX IF NOT EXISTS il_attempts_date_idx ON il_attempts (date_created);
CREATE INDEX IF NOT EXISTS il_attempts_finished_idx ON il_attempts (finished_at) WHERE finished_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS el_attempts_date_idx ON el_attempts (date_created);
CREATE INDEX IF NOT EXISTS el_attempts_finished_idx ON el_attempts (finished_at) WHERE finished_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS el_attempts_answered_idx ON el_attempts ((coalesce(finished_at, date_created)));
CREATE INDEX IF NOT EXISTS listening_lesson_learners_date_idx ON listening_lesson_learners (date_created);
CREATE INDEX IF NOT EXISTS listening_progress_completed_idx ON listening_progress (completed_at) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS listening_progress_updated_idx ON listening_progress (date_updated);

-- Count these Vietnam days again (inclusive)
CREATE OR REPLACE FUNCTION stats_count_days(from_day date, to_day date) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
	t0 timestamptz := from_day::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';
	t1 timestamptz := (to_day + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';
BEGIN
	DELETE FROM stats_user_day WHERE day BETWEEN from_day AND to_day;
	INSERT INTO stats_user_day (day, user_id, lesson_id, answers, tries, first_tries, score, starts, finishes, done, go, go_done)
	SELECT (ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, user_id, lesson_id,
		sum(answers), sum(tries), count(score), coalesce(sum(score), 0), sum(starts), sum(finishes),
		bool_or(done), bool_or(go), bool_or(go_done)
	FROM (
		-- answers: Connected Speech (and the practice bank), Intensive, Extensive (its answers carry no time: the go's)
		SELECT a.date_created AS ts, a.user_id, a.lesson_id, 1 AS answers,
			CASE WHEN a.lesson_id IS NOT NULL AND a.answer IS DISTINCT FROM '[HEARD]' THEN 1 ELSE 0 END AS tries,
			CASE WHEN a.lesson_id IS NOT NULL AND a.answer IS DISTINCT FROM '[HEARD]' AND a.attempt_number = 1
				THEN CASE WHEN a.is_correct THEN 1.0 ELSE 0.0 END END AS score,
			0 AS starts, 0 AS finishes, false AS done, false AS go, false AS go_done
		FROM listening_attempts a WHERE a.date_created >= t0 AND a.date_created < t1
		UNION ALL
		SELECT r.date_created, a.user_id, a.lesson_id, 1, 1,
			CASE WHEN r.round = 1 THEN r.words_right::numeric / nullif(r.words_total, 0) END, 0, 0, false, false, false
		FROM il_results r JOIN il_attempts a ON a.id = r.attempt_id WHERE r.date_created >= t0 AND r.date_created < t1
		UNION ALL
		SELECT coalesce(e.finished_at, e.date_created), e.user_id, e.lesson_id, 1, 1,
			CASE WHEN (q.value->>'right')::boolean THEN 1.0 ELSE 0.0 END, 0, 0, false, false, false
		FROM el_attempts e, jsonb_each(e.answers) q
		WHERE coalesce(e.finished_at, e.date_created) >= t0 AND coalesce(e.finished_at, e.date_created) < t1
		-- starts: once per learner and lesson
		UNION ALL
		SELECT date_created, user_id, lesson_id, 0, 0, NULL, 1, 0, false, false, false
		FROM listening_lesson_learners WHERE date_created >= t0 AND date_created < t1
		UNION ALL
		SELECT a.date_created, a.user_id, a.lesson_id, 0, 0, NULL,
			CASE WHEN NOT EXISTS (SELECT 1 FROM il_attempts b WHERE b.user_id = a.user_id AND b.lesson_id = a.lesson_id
				AND (b.date_created, b.id) < (a.date_created, a.id)) THEN 1 ELSE 0 END, 0, false, true, false
		FROM il_attempts a WHERE a.date_created >= t0 AND a.date_created < t1
		UNION ALL
		SELECT a.date_created, a.user_id, a.lesson_id, 0, 0, NULL,
			CASE WHEN NOT EXISTS (SELECT 1 FROM el_attempts b WHERE b.user_id = a.user_id AND b.lesson_id = a.lesson_id
				AND (b.date_created, b.id) < (a.date_created, a.id)) THEN 1 ELSE 0 END, 0, false, true, false
		FROM el_attempts a WHERE a.date_created >= t0 AND a.date_created < t1
		-- finishes: the first completion of a lesson; every completion counts as "done" that day
		UNION ALL
		SELECT completed_at, user_id, lesson_id, 0, 0, NULL, 0, CASE WHEN status = 'completed' THEN 1 ELSE 0 END, true, false, false
		FROM listening_progress WHERE completed_at >= t0 AND completed_at < t1
		UNION ALL
		SELECT date_updated, user_id, lesson_id, 0, 0, NULL, 0, 0, true, false, false
		FROM listening_progress WHERE status = 'completed' AND date_updated >= t0 AND date_updated < t1
		UNION ALL
		SELECT a.finished_at, a.user_id, a.lesson_id, 0, 0, NULL, 0,
			CASE WHEN NOT EXISTS (SELECT 1 FROM il_attempts b WHERE b.user_id = a.user_id AND b.lesson_id = a.lesson_id
				AND b.finished_at IS NOT NULL AND (b.finished_at, b.id) < (a.finished_at, a.id)) THEN 1 ELSE 0 END, true, true, true
		FROM il_attempts a WHERE a.finished_at >= t0 AND a.finished_at < t1
		UNION ALL
		SELECT a.finished_at, a.user_id, a.lesson_id, 0, 0, NULL, 0,
			CASE WHEN NOT EXISTS (SELECT 1 FROM el_attempts b WHERE b.user_id = a.user_id AND b.lesson_id = a.lesson_id
				AND b.finished_at IS NOT NULL AND (b.finished_at, b.id) < (a.finished_at, a.id)) THEN 1 ELSE 0 END, true, true, true
		FROM el_attempts a WHERE a.finished_at >= t0 AND a.finished_at < t1
		UNION ALL
		SELECT day::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', user_id, lesson_id, 0, 0, NULL, 0, 0, true, false, false
		FROM learning_events WHERE event = 'result' AND user_id IS NOT NULL AND day BETWEEN from_day AND to_day
	) x
	GROUP BY 1, 2, 3;
END $$;

CREATE OR REPLACE FUNCTION stats_catch_up(back integer DEFAULT 0) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
	today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
	last date;
	start date;
	t0 timestamptz;
BEGIN
	-- One recount at a time (the Dashboard, the nightly job, the button, several API processes)
	PERFORM pg_advisory_xact_lock(hashtext('stats_user_day'));
	SELECT refreshed_day INTO last FROM stats_state;
	IF last IS NULL THEN
		SELECT coalesce((least(
			(SELECT min(date_created) FROM listening_attempts), (SELECT min(date_created) FROM il_attempts),
			(SELECT min(date_created) FROM el_attempts), (SELECT min(date_created) FROM listening_lesson_learners),
			(SELECT min(completed_at) FROM listening_progress), (SELECT min(date_updated) FROM listening_progress),
			(SELECT min(day)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' FROM learning_events)
		) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, today) INTO start;
		DELETE FROM stats_user_day;
	ELSE
		start := least(last, today) - back;
		-- An Extensive go finished now moves its answers from the day it began to today. Only that learner's answers of
		-- that lesson on the old day change, so only those rows are counted again (not the whole day)
		t0 := start::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';
		WITH moved AS (
			SELECT DISTINCT user_id, lesson_id, (date_created AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
			FROM el_attempts WHERE finished_at >= t0 AND date_created < t0
		),
		n AS (
			SELECT m.user_id, m.lesson_id, m.day, count(q.key) AS answers,
				count(*) FILTER (WHERE q.key IS NOT NULL AND (q.value->>'right')::boolean) AS score
			FROM moved m
			LEFT JOIN el_attempts e ON e.user_id = m.user_id AND e.lesson_id = m.lesson_id
				AND coalesce(e.finished_at, e.date_created) >= m.day::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'
				AND coalesce(e.finished_at, e.date_created) < (m.day + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'
			LEFT JOIN LATERAL jsonb_each(e.answers) q ON true
			GROUP BY 1, 2, 3
		)
		UPDATE stats_user_day s SET answers = n.answers, tries = n.answers, first_tries = n.answers, score = n.score
		FROM n WHERE s.user_id = n.user_id AND s.day = n.day AND s.lesson_id = n.lesson_id AND s.answers <> n.answers;
	END IF;
	PERFORM stats_count_days(start, today);
	INSERT INTO stats_state (refreshed_day) VALUES (today) ON CONFLICT (one) DO UPDATE SET refreshed_day = excluded.refreshed_day;
END $$;

-- All history again
CREATE OR REPLACE FUNCTION stats_rebuild() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
	PERFORM pg_advisory_xact_lock(hashtext('stats_user_day'));
	DELETE FROM stats_state;
	PERFORM stats_catch_up(0);
END $$;

SELECT stats_catch_up(0) WHERE NOT EXISTS (SELECT 1 FROM stats_state);

COMMIT;

ANALYZE stats_user_day;

-- Down:
-- DROP FUNCTION stats_rebuild(), stats_catch_up(integer), stats_count_days(date, date);
-- DROP TABLE stats_user_day, stats_state;
-- DROP INDEX il_results_date_idx, il_attempts_date_idx, il_attempts_finished_idx, el_attempts_date_idx,
--   el_attempts_finished_idx, el_attempts_answered_idx, listening_lesson_learners_date_idx,
--   listening_progress_completed_idx, listening_progress_updated_idx;
