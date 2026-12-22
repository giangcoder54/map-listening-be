-- Back to comparing the words only (2027-04-14). Lines already rebuilt stay: they are right in both versions
BEGIN;
CREATE OR REPLACE FUNCTION clip_lines_sync(cid uuid, again boolean DEFAULT false) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE vid uuid; have text; want text; elsewhere boolean; r record; line uuid;
BEGIN
	SELECT source_video_id INTO vid FROM listening_clips WHERE id = cid;
	IF vid IS NULL THEN RETURN false; END IF;
	SELECT string_agg(clip_key(i.said), '|' ORDER BY i.sort) INTO want FROM clip_items(cid) i;
	IF replace(coalesce(want, ''), '|', '') = '' THEN RETURN false; END IF;
	SELECT string_agg(clip_key(v.text), '|' ORDER BY l.sort), bool_or(v.source_video_id <> vid) INTO have, elsewhere
	FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id WHERE l.clip_id = cid;
	IF NOT coalesce(elsewhere, false) AND (have = want OR (NOT again AND replace(have, '|', '') = replace(want, '|', ''))) THEN RETURN false; END IF;
	DELETE FROM listening_clip_lines WHERE clip_id = cid;
	FOR r IN SELECT * FROM clip_items(cid) ORDER BY sort LOOP
		SELECT v.id INTO line FROM video_lines v WHERE v.source_video_id = vid AND v.kind = 'caption' AND abs(v.start_ms - r.start_ms) <= 4000 AND clip_key(v.text) = clip_key(r.said)
		ORDER BY abs(v.start_ms - r.start_ms), v.id LIMIT 1;
		IF line IS NULL THEN
			INSERT INTO video_lines (source_video_id, start_ms, end_ms, text, origin) VALUES (vid, r.start_ms, r.end_ms, r.said, 'edit') RETURNING id INTO line;
		END IF;
		INSERT INTO listening_clip_lines (clip_id, line_id, sort, partial) VALUES (cid, line, r.sort, false);
	END LOOP;
	RETURN true;
END $$;

DROP TRIGGER IF EXISTS listening_clips_lines ON listening_clips;
CREATE TRIGGER listening_clips_lines AFTER INSERT OR UPDATE OF transcript, cues, source_video_id ON listening_clips FOR EACH ROW EXECUTE FUNCTION clip_lines_trg();
COMMIT;
