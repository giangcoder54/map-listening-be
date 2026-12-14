-- Miss causes: are the thresholds right? (extensions/custom/src/lib/level/causes.ts, rules cause_* in growth_settings.level_rules)
-- Run after two weeks of real use:  psql -f database/tools/miss_causes_review.sql
-- Read only.

-- 1. How causes are spread, by where they come from (last 14 days)
SELECT source, cause, count(*) AS n, count(DISTINCT user_id) AS learners,
       round(100.0 * count(*) FILTER (WHERE family IS NULL) / count(*), 0) AS pct_no_skill
FROM miss_causes WHERE created_at > now() - interval '14 days'
GROUP BY source, cause ORDER BY source, n DESC;

-- 2. How many learners each "min decode misses" threshold would move (on >= 2 days, more decode than lost)
WITH per AS (
	SELECT user_id,
	       count(*) FILTER (WHERE cause = 'decode') AS decode,
	       count(*) FILTER (WHERE cause = 'lost') AS lost,
	       count(DISTINCT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) FILTER (WHERE cause = 'decode') AS days
	FROM miss_causes WHERE created_at > now() - interval '14 days' GROUP BY user_id
)
SELECT t.min_decode,
       count(*) FILTER (WHERE decode >= t.min_decode AND days >= 2 AND decode > lost) AS learners_moved,
       (SELECT count(*) FROM per) AS learners_with_causes
FROM per CROSS JOIN (VALUES (2), (3), (4), (5), (6)) AS t(min_decode)
GROUP BY t.min_decode ORDER BY t.min_decode;

-- 3. Did it help? Learners whose week focus is a sound skill that is not their weakest by percent (the causes chose it):
--    their sound skill's answers in that week, right share, against the weeks before
WITH turned AS (
	SELECT w.user_id, w.week_start, w.focus FROM plan_weeks w
	WHERE w.focus LIKE 'D%' AND w.week_start > now() - interval '35 days'
	  AND EXISTS (SELECT 1 FROM miss_causes c WHERE c.user_id = w.user_id AND c.cause = 'decode'
	              AND c.created_at BETWEEN w.week_start - interval '14 days' AND w.week_start)
)
SELECT t.user_id, t.week_start, t.focus,
       round(100.0 * avg(s.last_right::int) FILTER (WHERE s.seen_at >= t.week_start), 0) AS right_pct_that_week,
       round(100.0 * avg(s.last_right::int) FILTER (WHERE s.seen_at < t.week_start), 0) AS right_pct_before
FROM turned t
JOIN learn_item_seen s ON s.user_id = t.user_id
JOIN learn_items i ON i.id = s.item_id AND i.family = t.focus
GROUP BY t.user_id, t.week_start, t.focus ORDER BY t.week_start DESC;

-- Change a threshold (no release needed):
-- UPDATE growth_settings SET level_rules = coalesce(level_rules, '{}'::jsonb) || '{"cause_min": 4}';
