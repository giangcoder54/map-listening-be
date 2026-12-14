-- Smart engine, step 1: every passage carries its speed and accent (web repo docs/smart-engine-spec.md 4).
-- learn_index_sync() leaves them empty for Extensive questions, gist and test questions: a trigger fills them
-- on insert, from the video's transcript and the channel's accent (channel_tags). A value that is already there
-- (an Intensive sentence, a clip, a hand correction) is never changed. Safe to run again.
-- Rollback: rollback/2027-02-24_passage_labels.down.sql

-- Words a minute between two points of a video: the transcript lines whose middle is inside, over the time they cover
CREATE OR REPLACE FUNCTION learn_video_wpm(video uuid, from_ms integer, to_ms integer) RETURNS smallint LANGUAGE sql STABLE AS $$
	WITH l AS (
		SELECT (x->>'start')::numeric AS s, (x->>'end')::numeric AS e, trim(x->>'text') AS t
		FROM source_videos sv CROSS JOIN LATERAL jsonb_array_elements(sv.transcript) x
		WHERE sv.id = video AND jsonb_typeof(sv.transcript) = 'array'
	), in_range AS (
		SELECT * FROM l WHERE (s + e) / 2 BETWEEN from_ms AND to_ms AND t <> ''
	), total AS (
		SELECT sum(array_length(regexp_split_to_array(t, '\s+'), 1)) AS words, (max(e) - min(s)) / 1000.0 AS seconds FROM in_range
	)
	SELECT CASE WHEN words < 3 OR seconds < 1 THEN NULL ELSE LEAST(400, GREATEST(40, round(words * 60 / seconds)))::smallint END FROM total
$$;

-- The accent of the channel that made the video; NULL when it has no single one (TED, a language channel)
CREATE OR REPLACE FUNCTION learn_video_accent(video uuid) RETURNS text LANGUAGE sql STABLE AS $$
	SELECT c.accent FROM source_videos sv JOIN channel_tags c ON c.channel_name = sv.channel_name
	WHERE sv.id = video AND c.accent IN ('us', 'uk', 'au')
$$;

CREATE OR REPLACE FUNCTION learn_passage_label() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	NEW.wpm := coalesce(NEW.wpm, learn_video_wpm(NEW.source_video_id, NEW.start_ms, NEW.end_ms));
	NEW.accent := coalesce(NEW.accent, learn_video_accent(NEW.source_video_id));
	RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS learn_passages_label ON learn_passages;
CREATE TRIGGER learn_passages_label BEFORE INSERT ON learn_passages FOR EACH ROW EXECUTE FUNCTION learn_passage_label();

-- Fill what is still empty; run again after channels are tagged or transcripts change. Returns the rows filled.
CREATE OR REPLACE FUNCTION learn_passage_labels() RETURNS integer LANGUAGE sql AS $$
	WITH want AS (
		SELECT id, coalesce(wpm, learn_video_wpm(source_video_id, start_ms, end_ms)) AS wpm,
			coalesce(accent, learn_video_accent(source_video_id)) AS accent
		FROM learn_passages WHERE wpm IS NULL OR accent IS NULL
	), up AS (
		UPDATE learn_passages p SET wpm = w.wpm, accent = w.accent FROM want w
		WHERE p.id = w.id AND (p.wpm IS DISTINCT FROM w.wpm OR p.accent IS DISTINCT FROM w.accent)
		RETURNING 1
	)
	SELECT count(*)::integer FROM up
$$;

-- Channel accents from the web repo's docs/giao-trinh/tools/tag_accent.py; what an editor already set wins
INSERT INTO channel_tags (channel_name, accent) VALUES
	('20th Century Studios UK', 'uk'),
	('Ali Abdaal', 'uk'),
	('Amy Landino', 'us'),
	('AsapSCIENCE', 'us'),
	('BBC Earth', 'uk'),
	('BBC Ideas', 'uk'),
	('BBC Learning English', 'uk'),
	('Big Think', 'us'),
	('Binge Society', 'us'),
	('Binging with Babish', 'us'),
	('Boxoffice Movie Scenes', 'us'),
	('BrainCraft', 'us'),
	('Brown University', 'us'),
	('BuzzFeedVideo', 'us'),
	('CUNY TV', 'us'),
	('Calvary Church with Skip Heitzig', 'us'),
	('Charisma on Command', 'us'),
	('Christopher Shaw', 'us'),
	('Clean My Space', 'us'),
	('ClipZone: Heroes & Villains', 'us'),
	('Comedy Central UK', 'uk'),
	('Conan O''Brien', 'us'),
	('Crown Academy of English', 'mixed'),
	('Dad, how do I?', 'us'),
	('Double Fine', 'us'),
	('Economics Explained', 'au'),
	('English Heritage', 'uk'),
	('English with Lucy', 'uk'),
	('English with Max', 'mixed'),
	('Expedia', 'us'),
	('Expert Market', 'uk'),
	('FIFA', 'mixed'),
	('Family Flicks', 'us'),
	('Family Movie Picks', 'us'),
	('Fastrack IELTS', 'mixed'),
	('Fieldsports Channel', 'uk'),
	('Financial Times', 'uk'),
	('First We Feast', 'us'),
	('Flashback FM', 'mixed'),
	('Friends', 'us'),
	('Funny Or Die', 'us'),
	('GQ', 'us'),
	('Good Inside', 'us'),
	('Google Zeitgeist', 'us'),
	('Great Big Story', 'us'),
	('Gyurc IT', 'mixed'),
	('HBO Max', 'us'),
	('Half as Interesting', 'us'),
	('Harry Potter', 'uk'),
	('Household Hacker', 'us'),
	('How Money Works', 'us'),
	('IELTS ACADEMY', 'mixed'),
	('JForrest English', 'us'),
	('Jamie Oliver', 'uk'),
	('Jessica Kellgren-Fozard', 'uk'),
	('Jimmy Kimmel Live', 'us'),
	('Joolz Guides - London History Walks - Travel Films', 'uk'),
	('Joshua Weissman', 'us'),
	('Kati Morton', 'us'),
	('KauffmanTopOfMind', 'us'),
	('Kings and Generals', 'mixed'),
	('Kurt Caz', 'us'),
	('Kurzgesagt – In a Nutshell', 'us'),
	('LEGO', 'us'),
	('Late Night with Seth Meyers', 'us'),
	('Learn English With TV Series', 'mixed'),
	('LetThemTalkTV', 'mixed'),
	('Liberty University', 'us'),
	('LinkedIn Learning', 'us'),
	('ManorialSociety ofGreatBritain', 'uk'),
	('Mark Rober', 'us'),
	('Mark Wiens', 'us'),
	('Marques Brownlee', 'us'),
	('Mashed', 'us'),
	('MinnStateCTE', 'us'),
	('Mississippi Public Broadcasting', 'us'),
	('Monash University', 'au'),
	('Movie Remixer', 'us'),
	('Movieclips', 'us'),
	('Mumsnet', 'uk'),
	('Mystery Science', 'us'),
	('NNgroup', 'us'),
	('NOW PLAYING', 'us'),
	('National Geographic', 'us'),
	('Nickelodeon UK', 'uk'),
	('Nottingham Playhouse', 'uk'),
	('Numberphile', 'uk'),
	('OverSimplified', 'uk'),
	('Physics Girl', 'us'),
	('Pronunciation with Emma', 'uk'),
	('Psych2Go', 'us'),
	('Rachel''s English', 'us'),
	('SOH Talks & Ideas Archive', 'mixed'),
	('SciShow Psych', 'us'),
	('St. Norbert College', 'us'),
	('StartUp Health', 'us'),
	('Steve Mould', 'uk'),
	('TBS', 'us'),
	('TED', 'mixed'),
	('TED-Ed', 'mixed'),
	('TEDx Talks', 'mixed'),
	('TNT', 'us'),
	('TNT Sports Football', 'uk'),
	('Talks at Google', 'mixed'),
	('The Infographics Show', 'us'),
	('The Jonathan Ross Show', 'uk'),
	('The Obama White House', 'us'),
	('The Royal Institution', 'uk'),
	('The Royal Society', 'uk'),
	('The School of Life', 'uk'),
	('The Tonight Show Starring Jimmy Fallon', 'us'),
	('The Wall Street Journal', 'us'),
	('TheEllenShow', 'us'),
	('TheReportOfTheWeek', 'us'),
	('Thoughty2', 'uk'),
	('Tifo Football by The Athletic', 'uk'),
	('Today I Found Out', 'us'),
	('Tom Ferry', 'us'),
	('TwoThumbsFresh TV', 'us'),
	('UC Berkeley Events', 'us'),
	('USGS Presentations', 'us'),
	('Warner Bros. TV', 'us'),
	('What If', 'us'),
	('Whitney Museum of American Art', 'us'),
	('Yana | IELTS Trainer', 'mixed'),
	('Yellowstone Universe', 'us'),
	('Yes Theory', 'us'),
	('Your Depression Clinic', 'us'),
	('mmmEnglish', 'au')
ON CONFLICT (channel_name) DO UPDATE SET accent = coalesce(channel_tags.accent, EXCLUDED.accent);

SELECT learn_passage_labels();
