-- "The word said in other videos" (GET /v1/intensive/word-clips), picked ahead for common words.
-- A word in over 500 subtitle lines made the route sort all of them for 5 clips ("the": 2-3 s). For those words
-- word_clip_picks keeps one line (the shortest) of up to 30 channels; the route draws 5 of them. Rarer words are
-- still searched live, where there is little to sort.
-- word_clip_picks_rebuild() makes the table again: here, and weekly by the extension (hook/index.ts). A new
-- video's lines are picked at the next rebuild. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS word_clip_picks (
	word     text    NOT NULL,
	video_id text    NOT NULL,
	channel  text,
	start_ms integer NOT NULL,
	end_ms   integer NOT NULL,
	text     text    NOT NULL
);
CREATE INDEX IF NOT EXISTS word_clip_picks_word ON word_clip_picks (word);

CREATE OR REPLACE FUNCTION word_clip_picks_rebuild(min_lines integer DEFAULT 500, per_word integer DEFAULT 30)
RETURNS integer LANGUAGE plpgsql SET work_mem = '64MB' AS $$
DECLARE made integer;
BEGIN
	-- Words are cut as the route reads them: letters, with an apostrophe inside ("don't")
	CREATE TEMP TABLE _tok ON COMMIT DROP AS
	SELECT DISTINCT t.video_id, t.n, w.word
	FROM transcript_lines t, regexp_matches(lower(translate(t.text, '‘’', '''''')), '[a-z]+(?:''[a-z]+)*', 'g') m,
		-- "you're" is found as "you're", as "you" and as "re" (the route matches whole letter runs)
		unnest(CASE WHEN position('''' IN m[1]) > 0 THEN array_prepend(m[1], string_to_array(m[1], '''')) ELSE m END) AS w(word)
	WHERE t.end_ms - t.start_ms BETWEEN 800 AND 9000;
	CREATE TEMP TABLE _common ON COMMIT DROP AS
	SELECT word FROM _tok WHERE length(word) BETWEEN 2 AND 30 GROUP BY word HAVING count(*) > min_lines;

	DELETE FROM word_clip_picks;
	INSERT INTO word_clip_picks (word, video_id, channel, start_ms, end_ms, text)
	SELECT word, video_id, channel_name, start_ms, end_ms, text
	FROM (
		SELECT b.*, row_number() OVER (PARTITION BY b.word ORDER BY md5(b.word || coalesce(b.channel_name, ''))) AS k
		FROM (
			SELECT DISTINCT ON (c.word, sv.channel_name) c.word, l.video_id, sv.channel_name, l.start_ms, l.end_ms, l.text
			FROM _tok k JOIN _common c ON c.word = k.word
			JOIN transcript_lines l ON l.video_id = k.video_id AND l.n = k.n
			JOIN source_videos sv ON sv.youtube_video_id = l.video_id
			ORDER BY c.word, sv.channel_name, length(l.text), l.video_id, l.n
		) b
	) x WHERE k <= per_word;
	GET DIAGNOSTICS made = ROW_COUNT;
	DROP TABLE _tok, _common;
	RETURN made;
END $$;

SELECT word_clip_picks_rebuild() WHERE NOT EXISTS (SELECT 1 FROM word_clip_picks);

COMMIT;
ANALYZE word_clip_picks;

-- Down: DROP FUNCTION word_clip_picks_rebuild(integer, integer); DROP TABLE word_clip_picks;
