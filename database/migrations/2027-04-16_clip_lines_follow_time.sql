-- A clip moved to another moment of its video where the same words are said kept pointing at the caption line of the old moment
-- (2027-04-14 compared the words only). Lines more than 4 s away, the distance under which clips share a line, are now rebuilt.
BEGIN;
CREATE OR REPLACE FUNCTION clip_lines_sync(cid uuid, again boolean DEFAULT false) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE vid uuid; have text; want text; elsewhere boolean; moved boolean; old uuid[]; r record; line uuid;
BEGIN
	SELECT source_video_id INTO vid FROM listening_clips WHERE id = cid;
	IF vid IS NULL THEN RETURN false; END IF;
	SELECT string_agg(clip_key(i.said), '|' ORDER BY i.sort) INTO want FROM clip_items(cid) i;
	IF replace(coalesce(want, ''), '|', '') = '' THEN RETURN false; END IF;
	SELECT string_agg(clip_key(v.text), '|' ORDER BY l.sort), bool_or(v.source_video_id <> vid), array_agg(v.id) INTO have, elsewhere, old
	FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id WHERE l.clip_id = cid;
	-- The same words said at another moment of the video are another line. Cut the same way: every line is compared; else the first
	SELECT bool_or(abs(v.start_ms - i.start_ms) > 4000) INTO moved FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id JOIN clip_items(cid) i ON i.sort = l.sort
	WHERE l.clip_id = cid AND (have = want OR l.sort = 0);
	IF NOT coalesce(elsewhere, false) AND NOT coalesce(moved, false) AND (have = want OR (NOT again AND replace(have, '|', '') = replace(want, '|', ''))) THEN RETURN false; END IF;
	DELETE FROM listening_clip_lines WHERE clip_id = cid;
	FOR r IN SELECT * FROM clip_items(cid) ORDER BY sort LOOP
		SELECT v.id INTO line FROM video_lines v WHERE v.source_video_id = vid AND v.kind = 'caption' AND abs(v.start_ms - r.start_ms) <= 4000 AND clip_key(v.text) = clip_key(r.said)
		ORDER BY abs(v.start_ms - r.start_ms), v.id LIMIT 1;
		IF line IS NULL THEN
			INSERT INTO video_lines (source_video_id, start_ms, end_ms, text, origin) VALUES (vid, r.start_ms, r.end_ms, r.said, 'edit') RETURNING id INTO line;
			-- Same words: the clip keeps the translation it had
			INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
				SELECT DISTINCT ON (t.languages_code) line, t.languages_code, t.text, md5(r.said), t.origin FROM video_line_translations t JOIN video_lines v ON v.id = t.line_id
				WHERE v.id = ANY(old) AND v.source_video_id = vid AND v.text = r.said AND t.source_hash = md5(v.text) ORDER BY t.languages_code, t.line_id;
		END IF;
		INSERT INTO listening_clip_lines (clip_id, line_id, sort, partial) VALUES (cid, line, r.sort, false);
	END LOOP;
	RETURN true;
END $$;

DROP TRIGGER IF EXISTS listening_clips_lines ON listening_clips;
CREATE TRIGGER listening_clips_lines AFTER INSERT OR UPDATE OF transcript, cues, source_video_id, start_time ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_lines_trg();

DO $$ BEGIN PERFORM clip_lines_sync(id) FROM listening_clips WHERE status = 'published' AND role IS NOT NULL; END $$;
COMMIT;
