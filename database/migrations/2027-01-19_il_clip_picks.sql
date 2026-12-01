-- Intensive key words: the lines of other videos picked ahead, for the "try one word again" drawer
-- (POST /v1/intensive/ladder) and for hearing a word elsewhere (GET /v1/intensive/word-clips). A live search for a
-- common word ("people") sorted thousands of lines and took seconds.
--
--   il_clip_picks  up to 20 lines per key word, one per video, channels spread out
--   il_clip_words  the key words already looked up and how many lines each got (0 = no video says it well enough)
--
-- il_clip_picks_rebuild() looks up only the key words not looked up yet (the extension: every 5 minutes and after a
-- sentence is saved in the admin). il_clip_picks_rebuild(true) does all of them again, so new videos are used (weekly).
-- A line must pass the same rules as clozeClip() in v1/intensiveRoutes.ts: change both together. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS il_clip_picks (
	word     text    NOT NULL,
	video_id text    NOT NULL,
	channel  text,
	start_ms integer NOT NULL,
	end_ms   integer NOT NULL,
	text     text    NOT NULL
);
CREATE INDEX IF NOT EXISTS il_clip_picks_word ON il_clip_picks (word);
CREATE TABLE IF NOT EXISTS il_clip_words (
	word      text PRIMARY KEY,
	clips     integer NOT NULL,
	picked_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION il_clip_picks_rebuild(everything boolean DEFAULT false, per_word integer DEFAULT 20)
RETURNS integer LANGUAGE plpgsql SET work_mem = '64MB' AS $$
DECLARE made integer; pattern text;
BEGIN
	-- One run at a time; a word added while another run is going is taken by the next one
	IF NOT pg_try_advisory_xact_lock(hashtext('il_clip_picks')) THEN RETURN 0; END IF;

	DROP TABLE IF EXISTS _kw, _line;
	-- Key words as the route compares them: lower case, no apostrophe
	CREATE TEMP TABLE _kw ON COMMIT DROP AS
	SELECT DISTINCT regexp_replace(lower(k.w), '[''’]', '', 'g') AS word
	FROM il_sentences s CROSS JOIN LATERAL jsonb_array_elements_text(to_jsonb(s.key_words)) k(w);
	DELETE FROM _kw WHERE word = '' OR (NOT everything AND word IN (SELECT w.word FROM il_clip_words w));
	IF NOT EXISTS (SELECT 1 FROM _kw) THEN RETURN 0; END IF;

	-- A few new words: only the lines that hold one of them are cut into words (the whole library takes half a minute)
	SELECT CASE WHEN NOT everything AND count(*) <= 100 THEN '\m(' || string_agg(regexp_replace(k.word, '[^a-z0-9 -]', '', 'g'), '|') || ')\M' END
	INTO pattern FROM _kw k;

	-- Lines fit to be heard: 1.2-7 s, 4-14 words, at most 3 words a second, nothing but speech
	CREATE TEMP TABLE _line ON COMMIT DROP AS
	SELECT video_id, n, start_ms, end_ms, text, words
	FROM (
		SELECT video_id, n, start_ms, end_ms, text, regexp_split_to_array(btrim(regexp_replace(text, '\s+', ' ', 'g')), ' ') AS words
		FROM transcript_lines
		WHERE end_ms - start_ms BETWEEN 1200 AND 7000 AND text !~ '[\[\]♪]'
			AND (pattern IS NULL OR translate(lower(text), '''’', '') ~ pattern)
	) l
	WHERE cardinality(words) BETWEEN 4 AND 14 AND cardinality(words) <= 3.0 * (end_ms - start_ms) / 1000.0;

	IF everything THEN
		DELETE FROM il_clip_picks;
		DELETE FROM il_clip_words;
	ELSE
		DELETE FROM il_clip_picks WHERE word IN (SELECT k.word FROM _kw k);
	END IF;

	WITH hit AS (
		-- The word said once in the line, never first or last, so a cut cannot clip it
		SELECT k.word, l.video_id, l.n
		FROM _line l
		CROSS JOIN LATERAL unnest(l.words) WITH ORDINALITY AS t(token, i)
		JOIN _kw k ON k.word = regexp_replace(regexp_replace(lower(t.token), '^[^a-z0-9'']+|[^a-z0-9'']+$', '', 'g'), '[''’]', '', 'g')
		GROUP BY k.word, l.video_id, l.n, cardinality(l.words)
		HAVING count(*) = 1 AND min(t.i) > 1 AND min(t.i) < cardinality(l.words)
	), one_per_video AS (
		SELECT DISTINCT ON (word, video_id) word, video_id, n FROM hit ORDER BY word, video_id, md5(word || video_id || ':' || n)
	), spread AS (
		-- A first line of every channel before a second one of any
		SELECT o.word, o.video_id, o.n, sv.channel_name,
			row_number() OVER (PARTITION BY o.word, sv.channel_name ORDER BY md5(o.word || o.video_id)) AS nth
		FROM one_per_video o JOIN source_videos sv ON sv.youtube_video_id = o.video_id
	), picked AS (
		SELECT *, row_number() OVER (PARTITION BY word ORDER BY nth, md5(word || video_id)) AS k FROM spread
	)
	INSERT INTO il_clip_picks (word, video_id, channel, start_ms, end_ms, text)
	SELECT p.word, p.video_id, p.channel_name, l.start_ms, l.end_ms, l.text
	FROM picked p JOIN _line l ON l.video_id = p.video_id AND l.n = p.n
	WHERE p.k <= per_word;
	GET DIAGNOSTICS made = ROW_COUNT;

	INSERT INTO il_clip_words (word, clips)
	SELECT k.word, count(p.word) FROM _kw k LEFT JOIN il_clip_picks p ON p.word = k.word GROUP BY k.word
	ON CONFLICT (word) DO UPDATE SET clips = EXCLUDED.clips, picked_at = now();
	DROP TABLE _kw, _line;
	RETURN made;
END $$;

SELECT il_clip_picks_rebuild();

COMMIT;
ANALYZE il_clip_picks;

-- Down: DROP FUNCTION il_clip_picks_rebuild(boolean, integer); DROP TABLE il_clip_picks, il_clip_words;
