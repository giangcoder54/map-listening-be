CREATE TABLE IF NOT EXISTS transcript_line_reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    line_id uuid NOT NULL REFERENCES video_lines(id) ON DELETE CASCADE,
    author text NOT NULL,
    draft jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz,
    reviewer text,
    resolution text CHECK (resolution IN ('published', 'discarded'))
);
CREATE UNIQUE INDEX IF NOT EXISTS transcript_line_reviews_open ON transcript_line_reviews(line_id) WHERE resolved_at IS NULL;

-- Automatic ASR reimports must not reshuffle the active shared lines of a published lesson or test.
CREATE OR REPLACE FUNCTION video_lines_transcript_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.transcript IS NOT DISTINCT FROM OLD.transcript THEN RETURN NEW; END IF;
	IF NOT EXISTS (SELECT 1 FROM video_lines WHERE source_video_id = NEW.id AND kind = 'sentence' AND origin IN ('asr', 'edit')) THEN RETURN NEW; END IF;
	IF EXISTS (SELECT 1 FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin IN ('asr', 'edit')
			AND (vl.origin = 'edit' OR EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = vl.id)))
		OR EXISTS (SELECT 1 FROM el_line_subs s JOIN el_lessons l ON l.id = s.lesson_id WHERE l.source_video_id = NEW.id)
		OR EXISTS (SELECT 1 FROM il_lessons l WHERE l.source_video_id = NEW.id AND l.status = 'published')
		OR EXISTS (SELECT 1 FROM el_lessons l WHERE l.source_video_id = NEW.id AND l.status = 'published')
		OR EXISTS (SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = NEW.id AND u.pool = 'test') THEN
		INSERT INTO video_lines_outdated (source_video_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
		RETURN NEW;
	END IF;
	DELETE FROM video_lines vl WHERE vl.source_video_id = NEW.id AND vl.kind = 'sentence' AND vl.origin = 'asr'
		AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = vl.id);
	PERFORM video_lines_fill(NEW.id);
	RETURN NEW;
END $$;
