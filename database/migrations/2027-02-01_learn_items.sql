-- Level system, step 2: the shared index of graded places (web repo docs/level-db-design.md 3.2-3.4).
-- Pointers only: text, answers and translations stay in their own tables. learn_index_sync() keeps the
-- index in step with them (the hook runs it every 10 minutes). Needs 2027-01-31_level_scale.sql. Safe to run again.
-- Rollback: rollback/2027-02-01_learn_items.down.sql

-- One stretch of audio of one video
CREATE TABLE IF NOT EXISTS learn_passages (
	id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	source_video_id uuid NOT NULL REFERENCES source_videos(id) ON DELETE CASCADE,
	start_ms        integer NOT NULL,
	end_ms          integer NOT NULL,
	level           smallint NOT NULL CHECK (level BETWEEN 1 AND 9),
	accent          text,
	wpm             smallint,
	topic           text,
	-- set for a whole video (learn_set_video_pool): a video kept for tests is never practised
	pool            text NOT NULL DEFAULT 'practice' CHECK (pool IN ('practice', 'test')),
	date_created    timestamptz NOT NULL DEFAULT now(),
	UNIQUE (source_video_id, start_ms, end_ms)
);

-- One graded place: a question, a trap, a clip
CREATE TABLE IF NOT EXISTS learn_items (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	passage_id   uuid NOT NULL REFERENCES learn_passages(id) ON DELETE CASCADE,
	source       text NOT NULL CHECK (source IN ('el_question', 'il_gist', 'il_trap', 'clip')),
	source_id    uuid NOT NULL,
	source_key   text NOT NULL DEFAULT '',          -- il_trap: the trap's words (its place in the list may change)
	family       text NOT NULL REFERENCES diag_groups(code),
	skill_id     uuid REFERENCES listening_skills(id) ON DELETE SET NULL,
	format       text NOT NULL,                     -- F1-F16
	level        smallint NOT NULL CHECK (level BETWEEN 1 AND 9),
	b            real NOT NULL DEFAULT 0,           -- difficulty (Elo/Rasch), moves with results
	state        text NOT NULL DEFAULT 'practice' CHECK (state IN ('draft', 'practice', 'trial', 'test', 'retired')),
	active       boolean NOT NULL DEFAULT true,     -- false: the source row is gone or unpublished
	reviewed     boolean NOT NULL DEFAULT false,    -- a person set the skill: the sync keeps it
	uses         integer NOT NULL DEFAULT 0,
	correct      integer NOT NULL DEFAULT 0,
	answer_hash  text,
	date_created timestamptz NOT NULL DEFAULT now(),
	date_updated timestamptz NOT NULL DEFAULT now(),
	UNIQUE (source, source_id, source_key)
);
CREATE INDEX IF NOT EXISTS learn_items_pick ON learn_items (family, level) WHERE active AND state = 'practice';
CREATE INDEX IF NOT EXISTS learn_items_passage ON learn_items (passage_id);

-- What a learner has heard
CREATE TABLE IF NOT EXISTS learn_item_seen (
	user_id    uuid NOT NULL REFERENCES directus_users(id) ON DELETE CASCADE,
	item_id    uuid NOT NULL REFERENCES learn_items(id) ON DELETE CASCADE,
	passage_id uuid NOT NULL REFERENCES learn_passages(id) ON DELETE CASCADE,
	first_at   timestamptz NOT NULL DEFAULT now(),
	seen_at    timestamptz NOT NULL DEFAULT now(),
	times      integer NOT NULL DEFAULT 1,
	last_right boolean,
	in_test    boolean NOT NULL DEFAULT false,
	PRIMARY KEY (user_id, item_id)
);
CREATE INDEX IF NOT EXISTS learn_item_seen_at ON learn_item_seen (user_id, seen_at);
CREATE INDEX IF NOT EXISTS learn_item_seen_passage ON learn_item_seen (user_id, passage_id);

CREATE OR REPLACE FUNCTION learn_set_video_pool(video uuid, new_pool text) RETURNS integer LANGUAGE sql AS $$
	WITH u AS (UPDATE learn_passages SET pool = new_pool WHERE source_video_id = video RETURNING 1)
	SELECT count(*)::int FROM u
$$;

-- Add what is new, update what changed, switch off what is gone. Returns { added, updated, off }.
CREATE OR REPLACE FUNCTION learn_index_sync() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
	n_added integer;
	n_updated integer;
	n_off integer;
BEGIN
	PERFORM pg_advisory_xact_lock(hashtext('learn_index_sync'));
	UPDATE listening_clips SET level9 = clip_level9(difficulty, transcript, start_time, end_time) WHERE level9 IS NULL;

	DROP TABLE IF EXISTS _learn_src;
	CREATE TEMP TABLE _learn_src ON COMMIT DROP AS
	-- Extensive questions
	SELECT 'el_question'::text AS source, q.id AS source_id, ''::text AS source_key, l.source_video_id AS video,
		coalesce(g.start_ms, l.start_ms) AS start_ms, coalesce(g.end_ms, l.end_ms) AS end_ms,
		LEAST(9, GREATEST(1, l.level))::smallint AS level, NULL::text AS accent, NULL::smallint AS wpm, l.topic AS topic, NULL::uuid AS skill_id,
		CASE q.kind WHEN 'detail' THEN 'M3' WHEN 'why' THEN 'M3' WHEN 'inference' THEN 'M6' WHEN 'attitude' THEN 'M6' ELSE 'M1' END AS family,
		CASE WHEN l.preview_questions THEN 'F5' ELSE 'F4' END AS format,
		md5(q.options::text || '|' || q.answer::text) AS hash
	FROM el_questions q JOIN el_lessons l ON l.id = q.lesson_id LEFT JOIN el_segments g ON g.id = q.segment_id
	WHERE l.status = 'published'
	UNION ALL
	-- Intensive: the gist question of a passage
	SELECT 'il_gist', l.id, '', l.source_video_id, l.start_ms, l.end_ms, coalesce(l.level9, 5)::smallint, l.accent, NULL::smallint, l.topic, NULL::uuid,
		'M1', 'F4', md5(l.gist_options::text || '|' || l.gist_answer::text)
	FROM il_lessons l WHERE l.status = 'published'
	UNION ALL
	-- Intensive: each trap whose rule belongs to a family
	SELECT * FROM (
		SELECT DISTINCT ON (s.id, lower(trim(t->>'text')))
			'il_trap'::text, s.id, lower(trim(t->>'text')), l.source_video_id, s.start_ms, s.end_ms, coalesce(l.level9, 5)::smallint,
			coalesce(s.accent, l.accent), s.wpm, l.topic, sk.id, sk.diag_family, 'F1'::text, md5(lower(trim(t->>'text')))
		FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
		CROSS JOIN LATERAL jsonb_array_elements(s.traps) t
		JOIN listening_skills sk ON sk.slug = t->>'skill' AND sk.diag_family IS NOT NULL
		WHERE l.status = 'published' AND coalesce(trim(t->>'text'), '') <> ''
		ORDER BY s.id, lower(trim(t->>'text'))
	) traps
	UNION ALL
	-- Clips of rule lessons and the practice bank
	SELECT 'clip', c.id, '', c.source_video_id, round(c.start_time * 1000)::int, round(c.end_time * 1000)::int, c.level9,
		c.accent::text, clip_wpm(c.transcript, c.start_time, c.end_time), NULL, sk.id, sk.diag_family,
		CASE WHEN EXISTS (SELECT 1 FROM listening_clip_questions cq WHERE cq.clip_id = c.id) THEN 'F4' WHEN c.answer_format IN ('choice', 'bank') THEN 'F2' ELSE 'F3' END,
		md5(coalesce(c.answer, '') || '|' || coalesce(c.focus_text, '') || '|' || coalesce(c.choices::text, ''))
	FROM listening_clips c
	JOIN listening_lessons ls ON ls.id = c.lesson_id AND ls.status = 'published' AND ls.kind IN ('pattern', 'mixed', 'bank')
	JOIN listening_skills sk ON sk.id = ls.skill_id AND sk.diag_family IS NOT NULL
	WHERE c.status = 'published' AND c.source_video_id IS NOT NULL AND c.start_time IS NOT NULL AND c.end_time > c.start_time
		AND NOT EXISTS (SELECT 1 FROM practice_hidden_clips h WHERE h.clip_id = c.id);

	INSERT INTO learn_passages (source_video_id, start_ms, end_ms, level, accent, wpm, topic, pool)
	SELECT DISTINCT ON (s.video, s.start_ms, s.end_ms) s.video, s.start_ms, s.end_ms, s.level, s.accent, s.wpm, s.topic,
		CASE WHEN EXISTS (SELECT 1 FROM learn_passages p WHERE p.source_video_id = s.video AND p.pool = 'test') THEN 'test' ELSE 'practice' END
	FROM _learn_src s
	ORDER BY s.video, s.start_ms, s.end_ms, s.wpm NULLS LAST, s.topic NULLS LAST
	ON CONFLICT (source_video_id, start_ms, end_ms) DO NOTHING;

	WITH up AS (
		INSERT INTO learn_items AS i (passage_id, source, source_id, source_key, family, skill_id, format, level, b, answer_hash)
		SELECT p.id, s.source, s.source_id, s.source_key, s.family, s.skill_id, s.format, s.level, (s.level - 5) * 0.5, s.hash
		FROM _learn_src s JOIN learn_passages p ON p.source_video_id = s.video AND p.start_ms = s.start_ms AND p.end_ms = s.end_ms
		ON CONFLICT (source, source_id, source_key) DO UPDATE SET
			passage_id = EXCLUDED.passage_id,
			family = CASE WHEN i.reviewed THEN i.family ELSE EXCLUDED.family END,
			skill_id = CASE WHEN i.reviewed THEN i.skill_id ELSE EXCLUDED.skill_id END,
			format = EXCLUDED.format,
			level = EXCLUDED.level,
			-- a new answer is a new question: what was measured about the old one is dropped
			b = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash OR (i.uses = 0 AND i.level <> EXCLUDED.level) THEN EXCLUDED.b ELSE i.b END,
			uses = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN 0 ELSE i.uses END,
			correct = CASE WHEN i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash THEN 0 ELSE i.correct END,
			answer_hash = EXCLUDED.answer_hash,
			active = true,
			date_updated = now()
		WHERE NOT i.active OR i.passage_id <> EXCLUDED.passage_id OR i.format <> EXCLUDED.format OR i.level <> EXCLUDED.level
			OR i.answer_hash IS DISTINCT FROM EXCLUDED.answer_hash
			OR (NOT i.reviewed AND (i.family <> EXCLUDED.family OR i.skill_id IS DISTINCT FROM EXCLUDED.skill_id))
		RETURNING (xmax = 0) AS inserted
	)
	SELECT count(*) FILTER (WHERE inserted), count(*) FILTER (WHERE NOT inserted) INTO n_added, n_updated FROM up;

	UPDATE learn_items i SET active = false, date_updated = now()
	WHERE i.active AND i.state <> 'draft'
		AND NOT EXISTS (SELECT 1 FROM _learn_src s WHERE s.source = i.source AND s.source_id = i.source_id AND s.source_key = i.source_key);
	GET DIAGNOSTICS n_off = ROW_COUNT;

	RETURN jsonb_build_object('added', n_added, 'updated', n_updated, 'off', n_off);
END $$;

SELECT learn_index_sync();
