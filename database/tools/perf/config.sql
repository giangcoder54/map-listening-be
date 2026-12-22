-- What load.mjs needs from the copy: lessons to open and learners to be. Written to .sim.json.
WITH il AS (SELECT l.short_id AS key, l.id FROM il_lessons l WHERE l.status = 'published' AND NOT coalesce(l.is_premium, false)
	AND EXISTS (SELECT 1 FROM il_sentences s WHERE s.lesson_id = l.id) ORDER BY md5(l.id::text) LIMIT 12),
el AS (SELECT l.short_id AS key, l.id FROM el_lessons l WHERE l.status = 'published' AND NOT coalesce(l.is_premium, false)
	AND EXISTS (SELECT 1 FROM el_questions q WHERE q.lesson_id = l.id) ORDER BY md5(l.id::text) LIMIT 12)
SELECT json_build_object(
	'role', (SELECT id FROM directus_roles WHERE name ILIKE '%free user%' LIMIT 1),
	-- bench.mjs: a content editor of the copy, and the video with the most lines
	'staff_role', (SELECT id FROM directus_roles WHERE name = 'Content Editor'),
	'staff', (SELECT id FROM directus_users WHERE role = (SELECT id FROM directus_roles WHERE name = 'Content Editor') LIMIT 1),
	'long_video', (SELECT source_video_id FROM video_lines WHERE kind = 'sentence' GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1),
	'light', (SELECT id FROM directus_users WHERE email = 'perf-light@sim.test'),
	'heavy', (SELECT id FROM directus_users WHERE email = 'perf-heavy@sim.test'),
	-- 300 learners: those with a history (seed.sql) first, else the new ones (seed_users.sql)
	'learners', (SELECT coalesce(json_agg(id), '[]') FROM (SELECT id FROM directus_users WHERE (email LIKE 'p3u%@example.com' OR email LIKE 'perf-new-%@sim.test') AND status = 'active' ORDER BY email LIKE 'perf-new-%', md5(id::text) LIMIT 300) x),
	'il', (SELECT json_agg(il) FROM il),
	'el', (SELECT json_agg(el) FROM el),
	'lex_words', (SELECT json_agg(norm) FROM (SELECT e.norm FROM lex_entries e JOIN word_meanings m ON m.word = e.norm AND m.lang = 'vi' WHERE e.kind = 'word' GROUP BY 1 ORDER BY md5(e.norm) LIMIT 200) w),
	'words', (SELECT json_agg(word) FROM (SELECT DISTINCT word FROM word_meanings WHERE word ~ '^[a-z]{4,9}$' ORDER BY word DESC LIMIT 200) w)
);
