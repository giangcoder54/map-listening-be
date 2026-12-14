-- Adaptive practice: is it working? (web docs/adaptive-practice-spec.md 4; extensions/custom/src/lib/level/fit.ts, fixes.ts)
-- Run after one or two weeks of real use:  psql -f database/tools/adaptive_review.sql
-- Read only. Numbers to change are in growth_settings.level_rules (fit_*, fix_*).

-- 1. Is the aim right? Questions grouped by the chance of a right answer they were picked with, against how many
--    were answered right. Close numbers = the learners' skills and the questions' difficulty can be trusted.
WITH a AS (
	SELECT pe.value::numeric AS p, (st->'answers'->pe.key->>'right')::boolean AS ok
	FROM plan_sessions s
	CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
	CROSS JOIN LATERAL jsonb_each_text(coalesce(st->'p', '{}'::jsonb)) pe
	WHERE s.date_created > now() - interval '28 days' AND st->'answers'->pe.key IS NOT NULL AND st->'answers'->pe.key->>'slow' IS NULL
)
SELECT floor(p * 10) / 10 AS p_from, count(*) AS answers,
       round(100 * avg(p), 0) AS aimed_pct, round(100 * avg(ok::int), 0) AS right_pct
FROM a GROUP BY 1 ORDER BY 1;

-- 2. Are learners in the zone? Finished sessions by their right share (aim: most in 65-85%)
WITH s AS (
	SELECT s.id, sum((st->>'right')::int)::numeric / nullif(sum((st->>'total')::int), 0) AS share
	FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
	WHERE s.status = 'finished' AND s.finished_at > now() - interval '28 days' AND (st->>'total')::int > 0
	GROUP BY s.id
)
SELECT CASE WHEN share < 0.65 THEN '1 under 65%' WHEN share <= 0.85 THEN '2 65-85%' ELSE '3 over 85%' END AS zone,
       count(*) AS sessions, round(100.0 * count(*) / sum(count(*)) OVER (), 0) AS pct
FROM s WHERE share IS NOT NULL GROUP BY 1 ORDER BY 1;

-- 3. Do yesterday's misses get fixed? Stand-ins answered right, against all questions of the same stages
WITH f AS (
	SELECT fx.key AS id, (st->'answers'->fx.key->>'right')::boolean AS ok
	FROM plan_sessions s
	CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
	CROSS JOIN LATERAL jsonb_each_text(coalesce(st->'fix', '{}'::jsonb)) fx
	WHERE s.date_created > now() - interval '28 days' AND st->'answers'->fx.key IS NOT NULL
)
SELECT count(*) AS stand_ins_answered, round(100 * avg(ok::int), 0) AS right_pct,
       (SELECT count(*) FROM learn_item_seen WHERE owed > 0) AS misses_waiting
FROM f;

-- 4. Each question's own difficulty: how far questions with 10+ answers moved from their level's,
--    and the ones at the limit (much easier or harder than their level says: check the answer and the level)
SELECT round((b - (level - 5) * 0.5)::numeric, 1) AS moved, count(*) AS questions
FROM learn_items WHERE uses >= 10 GROUP BY 1 ORDER BY 1;

SELECT i.source, i.source_id, i.family, i.level, round(i.b::numeric, 2) AS b, i.uses, i.correct,
       CASE WHEN i.b > (i.level - 5) * 0.5 THEN 'harder than its level' ELSE 'easier than its level' END AS note
FROM learn_items i
WHERE i.uses >= 10 AND abs(i.b - (i.level - 5) * 0.5) >= 0.95
ORDER BY i.uses DESC LIMIT 50;

-- Turn a part off (no release needed):
-- UPDATE growth_settings SET level_rules = coalesce(level_rules, '{}'::jsonb) || '{"fix_on": 0}';
-- UPDATE growth_settings SET level_rules = coalesce(level_rules, '{}'::jsonb) || '{"fit_on": 0}';
