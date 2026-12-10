-- Diagnostic test, listening profile and evidence log (docs/diagnostic-plan.md in the web repo).
-- Rules are data: groups, label map, thresholds (growth_settings.diag_rules), level bands (diag_forms.level_bands).
-- Everything a learner reads lives in a *_translations table (lang = 'vi-VN' | 'en-US').
-- Safe to run again.

-- ── 1. Groups: 3 errors (VOCAB, DECODE, MEANING) with families, and 2 contexts (FAST, ACCENT) ──────────────
CREATE TABLE IF NOT EXISTS diag_groups (
	code      text PRIMARY KEY,
	parent    text REFERENCES diag_groups(code) ON DELETE CASCADE,
	kind      text NOT NULL DEFAULT 'error' CHECK (kind IN ('error', 'context')),
	sort      integer NOT NULL DEFAULT 0,
	-- lower first: the root error is fixed first (VOCAB, DECODE, MEANING)
	priority  integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS diag_group_translations (
	group_code text NOT NULL REFERENCES diag_groups(code) ON DELETE CASCADE,
	lang       text NOT NULL,
	name       text NOT NULL,
	short      text,
	advice     text,
	example    text,
	-- [{ "title": "...", "line": "...", "to": "intensive|connected|review|extensive|words" }]
	methods    jsonb NOT NULL DEFAULT '[]'::jsonb,
	PRIMARY KEY (group_code, lang)
);

INSERT INTO diag_groups (code, parent, kind, sort, priority) VALUES
	('VOCAB', NULL, 'error', 1, 1), ('V1', 'VOCAB', 'error', 1, 1), ('V2', 'VOCAB', 'error', 2, 2),
	('DECODE', NULL, 'error', 2, 2), ('D1', 'DECODE', 'error', 1, 1), ('D2', 'DECODE', 'error', 2, 2), ('D3', 'DECODE', 'error', 3, 3),
	('D4', 'DECODE', 'error', 4, 4), ('D5', 'DECODE', 'error', 5, 5),
	('MEANING', NULL, 'error', 3, 3), ('M1', 'MEANING', 'error', 1, 1), ('M2', 'MEANING', 'error', 2, 2),
	('FAST', NULL, 'context', 4, 4), ('ACCENT', NULL, 'context', 5, 5)
ON CONFLICT (code) DO NOTHING;

INSERT INTO diag_group_translations (group_code, lang, name, short, advice, example, methods) VALUES
('VOCAB', 'vi-VN', 'Từ vựng', 'Bạn nghe rõ nhưng chưa biết từ đó.', 'Bạn nghe ra âm nhưng gặp từ, cụm chưa biết. Cách sửa là gặp từ đó nhiều lần, có nghĩa và có câu thật.', 'squid jerky',
 '[{"title":"Xem video có vietsub, rồi xem lại với sub tiếng Anh","line":"Chọn bài Extensive Level thấp hơn bạn một bậc.","to":"extensive"},{"title":"Lưu từ chưa biết và ôn mỗi ngày","line":"Từ của tôi nhắc lại đúng lúc bạn sắp quên.","to":"words"},{"title":"Nghe lại câu đã sai","line":"3 phút mỗi ngày.","to":"review"}]'),
('VOCAB', 'en-US', 'Vocabulary', 'You hear it clearly but do not know the word.', 'You catch the sounds but meet words or phrases you do not know yet. Meet them again and again, with a meaning and a real sentence.', 'squid jerky',
 '[{"title":"Watch with Vietnamese subtitles, then again with English ones","line":"Pick an Extensive lesson one level below yours.","to":"extensive"},{"title":"Save the words you do not know and review daily","line":"My words brings them back just before you forget.","to":"words"},{"title":"Hear the sentences you missed again","line":"3 minutes a day.","to":"review"}]'),
('DECODE', 'vi-VN', 'Nghe ra từ', 'Bạn biết từ nhưng nghe không ra khi nói nhanh.', 'Người bản xứ nối, nuốt và đọc yếu nhiều âm. Bạn biết từ nhưng tai chưa quen dạng đã bị biến đổi.', 'check this out',
 '[{"title":"Nghe từng câu rồi gõ lại","line":"Mỗi ngày một bài Intensive, chú ý các chỗ được đánh dấu.","to":"intensive"},{"title":"Học quy tắc ngắn","line":"Connected Speech: 5 bài ngắn cho mỗi quy tắc.","to":"connected"},{"title":"Nghe lại câu đã sai","line":"3 phút mỗi ngày.","to":"review"}]'),
('DECODE', 'en-US', 'Hearing the words', 'You know the words but miss them in fast speech.', 'Native speakers link, drop and weaken many sounds. You know the words, but your ear is not used to the changed forms.', 'check this out',
 '[{"title":"Listen to each sentence and type it","line":"One Intensive lesson a day; watch the marked spots.","to":"intensive"},{"title":"Learn a short rule","line":"Connected Speech: 5 short lessons per rule.","to":"connected"},{"title":"Hear the sentences you missed again","line":"3 minutes a day.","to":"review"}]'),
('MEANING', 'vi-VN', 'Hiểu ý', 'Bạn nghe ra chữ nhưng chưa nắm được ý.', 'Tai lấy được chữ mà chưa ghép thành ý chính. Cần nghe cả đoạn và đoán ý, không dừng ở từng từ.', 'Vì sao cây cầu phải xây cao?',
 '[{"title":"Nghe cả bài rồi trả lời câu hỏi ý chính","line":"Extensive, bài thấp hơn bạn một bậc.","to":"extensive"},{"title":"Đọc rồi trả lời lại","line":"Chỗ sai, đọc câu rồi thử lại để biết do tai hay do cấu trúc câu.","to":"extensive"},{"title":"Nghe lại câu đã sai","line":"3 phút mỗi ngày.","to":"review"}]'),
('MEANING', 'en-US', 'Understanding meaning', 'You hear the words but miss the point.', 'Your ear catches words but does not join them into the main idea. Listen to the whole passage and look for the point, not each word.', 'Why must the bridge be so tall?',
 '[{"title":"Listen to the whole lesson and answer the main-idea question","line":"Extensive, one level below yours.","to":"extensive"},{"title":"Read, then answer again","line":"After a miss, read the line and retry to see if it is your ear or the sentence structure.","to":"extensive"},{"title":"Hear the sentences you missed again","line":"3 minutes a day.","to":"review"}]'),
('FAST', 'vi-VN', 'Khi nói nhanh', 'So với câu nói chậm cùng độ khó.', 'So sánh % đúng ở câu trên 180 từ/phút với câu dưới 150 từ/phút.', NULL, '[]'),
('FAST', 'en-US', 'Fast speech', 'Compared with slower sentences of the same difficulty.', 'Your score on sentences over 180 words a minute against those under 150.', NULL, '[]'),
('ACCENT', 'vi-VN', 'Khi giọng lạ', 'So với giọng Mỹ cùng độ khó.', 'So sánh % đúng ở câu giọng Anh, Úc... với giọng Mỹ cùng độ khó.', NULL, '[]'),
('ACCENT', 'en-US', 'Unfamiliar accents', 'Compared with American speakers at the same difficulty.', 'Your score on British, Australian... sentences against American ones at the same difficulty.', NULL, '[]'),
('V1', 'vi-VN', 'Từ chưa biết', 'Một từ bạn chưa gặp.', NULL, 'squid, jerky', '[]'), ('V1', 'en-US', 'Unknown words', 'A word you have not met.', NULL, 'squid, jerky', '[]'),
('V2', 'vi-VN', 'Cụm chưa biết', 'Biết từng từ, không biết nghĩa cả cụm.', NULL, 'cross off, check out', '[]'), ('V2', 'en-US', 'Unknown phrases', 'You know each word, not the phrase.', NULL, 'cross off, check out', '[]'),
('D1', 'vi-VN', 'Từ đọc yếu, rút gọn', 'to, for, of, and... bị đọc lướt.', 'Các từ nhỏ như to, for, of, and bị đọc rất nhẹ và nhanh, có trong hầu hết các câu.', 'dog or a bird', '[]'), ('D1', 'en-US', 'Weak and reduced words', 'to, for, of, and... said lightly.', 'Small words like to, for, of, and are said very lightly and fast, in almost every sentence.', 'dog or a bird', '[]'),
('D2', 'vi-VN', 'Nối âm', 'Hai từ dính thành một.', 'Âm cuối của từ trước dính sang từ sau nên nghe như một từ dài.', 'check it out', '[]'), ('D2', 'en-US', 'Linking', 'Two words run into one.', 'The end of one word joins the next, so they sound like one long word.', 'check it out', '[]'),
('D3', 'vi-VN', 'Mất t/d và đuôi từ', 'Âm cuối t, d, s, ed không nghe thấy.', 'Âm t, d và đuôi -ed, -s ở cuối từ thường bị nuốt.', 'who doesn''t', '[]'), ('D3', 'en-US', 'Lost t/d and endings', 'Final t, d, s, ed disappear.', 'Final t and d, and -ed and -s endings, are often swallowed.', 'who doesn''t', '[]'),
('D4', 'vi-VN', 'T thành đ', 'Chữ t giữa hai nguyên âm nghe như đ.', 'Giữa hai nguyên âm, t được đọc nhẹ và mềm, gần giống d.', 'get a closer look', '[]'), ('D4', 'en-US', 'T like d', 'A t between vowels sounds like d.', 'Between two vowels a t is said lightly and softly, close to d.', 'get a closer look', '[]'),
('D5', 'vi-VN', 'Âm bị nuốt, từ dễ nhầm', 'Từ nghe giống nhau: we won / we want.', 'Một số âm tiết biến mất, và nhiều từ nghe gần giống nhau, như fifteen và fifty.', 'we won', '[]'), ('D5', 'en-US', 'Dropped sounds, look-alike words', 'Words that sound alike: we won / we want.', 'Some syllables vanish and many words sound close, like fifteen and fifty.', 'we won', '[]'),
('M1', 'vi-VN', 'Chưa lấy được ý chính', 'Nghe xong chưa biết đoạn nói gì.', NULL, NULL, '[]'), ('M1', 'en-US', 'Missing the main idea', 'You cannot say what it was about.', NULL, NULL, '[]'),
('M2', 'vi-VN', 'Cấu trúc câu', 'Đọc từng từ đều biết nhưng không hiểu cả câu.', NULL, NULL, '[]'), ('M2', 'en-US', 'Sentence structure', 'You know each word but not the sentence.', NULL, NULL, '[]')
ON CONFLICT (group_code, lang) DO NOTHING;

-- ── 2. Which skill / label counts for which group ───────────────────────────────────────────────────────────
ALTER TABLE listening_skills ADD COLUMN IF NOT EXISTS diag_group  text REFERENCES diag_groups(code) ON DELETE SET NULL;
ALTER TABLE listening_skills ADD COLUMN IF NOT EXISTS diag_family text REFERENCES diag_groups(code) ON DELETE SET NULL;

UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D1' WHERE diag_family IS NULL AND slug IN ('weak-forms', 'contractions', 'informal-reductions', 'h-dropping', 'clipped-words');
UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D2' WHERE diag_family IS NULL AND slug IN ('linking-words', 'gemination', 'yod-coalescence', 'intrusion', 'assimilation');
UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D3' WHERE diag_family IS NULL AND slug IN ('t-d-dropping', 'ed-endings', 'stop-t', 'silent-t-after-n', 'final-consonants', 's-endings');
UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D4' WHERE diag_family IS NULL AND slug IN ('flap-t');
UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D5' WHERE diag_family IS NULL AND slug IN ('syllable-deletion', 'similar-sounds', 'teens-and-tens', 'numbers', 'years-and-decades', 'prices-and-money', 'dates-and-ordinals', 'confusable-letters', 'phone-numbers-and-codes', 'email-and-usernames', 'spelling-names');
UPDATE listening_skills SET diag_group = 'ACCENT', diag_family = NULL WHERE diag_group IS NULL AND slug IN ('british-english', 'australian-english');

-- Intensive labels (lib/intensive.ts) → group / family. counted = false: not a listening miss.
CREATE TABLE IF NOT EXISTS diag_label_map (
	label        text PRIMARY KEY,
	group_code   text REFERENCES diag_groups(code) ON DELETE CASCADE,
	family_code  text REFERENCES diag_groups(code) ON DELETE SET NULL,
	counted      boolean NOT NULL DEFAULT true
);
INSERT INTO diag_label_map (label, group_code, family_code, counted) VALUES
	('vocab', 'VOCAB', 'V1', true), ('speed', 'DECODE', NULL, true), ('linking', 'DECODE', 'D2', true), ('confusable', 'DECODE', 'D5', true),
	('ending', 'DECODE', 'D3', true), ('weak', 'DECODE', 'D1', true), ('sound', 'DECODE', 'D5', true),
	('imagine', NULL, NULL, false), ('overload', NULL, NULL, false), ('spelling', NULL, NULL, false)
ON CONFLICT (label) DO NOTHING;

-- ── 3. Accent, speed (words a minute) and a 1-9 difficulty on Intensive ─────────────────────────────────────
ALTER TABLE il_lessons   ADD COLUMN IF NOT EXISTS accent text;   -- us | uk | au, null = no single accent (tools/tag_accent.py)
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS accent text;                -- null = the lesson's
ALTER TABLE il_lessons   ADD COLUMN IF NOT EXISTS level9 smallint;             -- difficulty on the learner scale 1-9
ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS wpm smallint;

UPDATE il_sentences SET wpm = LEAST(400, GREATEST(40, round(array_length(regexp_split_to_array(trim(text), '\s+'), 1) * 60000.0 / NULLIF(end_ms - start_ms, 0))))
	WHERE wpm IS NULL AND end_ms > start_ms;

-- Level 1-3 → 2 / 5 / 8, one step down for a slow lesson (median <= 130 wpm), one up for a fast one (>= 190)
UPDATE il_lessons l SET level9 = LEAST(9, GREATEST(1,
		CASE l.level WHEN 1 THEN 2 WHEN 2 THEN 5 ELSE 8 END
		+ CASE WHEN m.med <= 130 THEN -1 WHEN m.med >= 190 THEN 1 ELSE 0 END))
	FROM (SELECT lesson_id, percentile_cont(0.5) WITHIN GROUP (ORDER BY wpm) AS med FROM il_sentences WHERE wpm IS NOT NULL GROUP BY lesson_id) m
	WHERE m.lesson_id = l.id AND l.level9 IS NULL;
UPDATE il_lessons SET level9 = CASE level WHEN 1 THEN 2 WHEN 2 THEN 5 ELSE 8 END WHERE level9 IS NULL;

-- il_sentences_v (the view the app reads) is left as it is: read accent and wpm from il_sentences by id.

-- ── 4. Levels of the learner (one scale, 1-9) ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS listen_levels (
	level smallint PRIMARY KEY CHECK (level BETWEEN 1 AND 9),
	cefr  text NOT NULL
);
CREATE TABLE IF NOT EXISTS listen_level_translations (
	level smallint NOT NULL REFERENCES listen_levels(level) ON DELETE CASCADE,
	lang  text NOT NULL,
	name  text NOT NULL,
	text  text,
	PRIMARY KEY (level, lang)
);
INSERT INTO listen_levels (level, cefr) VALUES (1, 'A1'), (2, 'A1+'), (3, 'A2'), (4, 'B1'), (5, 'B1+'), (6, 'B2'), (7, 'C1'), (8, 'C1+'), (9, 'C2') ON CONFLICT (level) DO NOTHING;
INSERT INTO listen_level_translations (level, lang, name, text) VALUES
	(1, 'vi-VN', 'Mới bắt đầu', 'Nghe được từ đơn và cụm rất ngắn, nói chậm.'), (1, 'en-US', 'Just starting', 'You can follow single words and very short, slow phrases.'),
	(2, 'vi-VN', 'Sơ cấp', 'Nghe được câu ngắn, nói chậm và rõ.'), (2, 'en-US', 'Elementary', 'You can follow short, slow and clear sentences.'),
	(3, 'vi-VN', 'Cơ bản', 'Nghe được hội thoại chậm, quen thuộc.'), (3, 'en-US', 'Basic', 'You can follow slow, familiar conversations.'),
	(4, 'vi-VN', 'Trung cấp', 'Nghe được hội thoại chậm, rõ, đời thường.'), (4, 'en-US', 'Intermediate', 'You can follow slow, clear everyday talk.'),
	(5, 'vi-VN', 'Trung cấp khá', 'Nghe được phần lớn hội thoại đời thường.'), (5, 'en-US', 'Upper intermediate', 'You can follow most everyday talk.'),
	(6, 'vi-VN', 'Khá', 'Nghe được video, phim ở tốc độ bình thường.'), (6, 'en-US', 'Good', 'You can follow videos and films at normal speed.'),
	(7, 'vi-VN', 'Giỏi', 'Nghe được người bản xứ nói nhanh, nhiều nối âm.'), (7, 'en-US', 'Advanced', 'You can follow fast native speech with a lot of linking.'),
	(8, 'vi-VN', 'Rất giỏi', 'Nghe được nhiều giọng và tình huống khó.'), (8, 'en-US', 'Very advanced', 'You can follow many accents and hard situations.'),
	(9, 'vi-VN', 'Gần như bản xứ', 'Nghe hầu hết mọi thứ.'), (9, 'en-US', 'Near native', 'You can follow almost anything.')
ON CONFLICT (level, lang) DO NOTHING;

-- ── 5. The test: forms, items, options, passage questions ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS diag_forms (
	id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	code        text NOT NULL UNIQUE,            -- 'A', 'B', 'N' (Nền)
	status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
	version     integer NOT NULL DEFAULT 1,
	title       text,
	note        text,
	-- [{ "min": 0, "level": 3 }, ...] highest min first; the % of weighted points → level
	level_bands jsonb NOT NULL DEFAULT '[]'::jsonb,
	-- the answer to the self-assessment question (listening_level) that picks this form
	for_levels  text[] NOT NULL DEFAULT '{}',
	date_updated timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS diag_items (
	id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	form_id       uuid NOT NULL REFERENCES diag_forms(id) ON DELETE CASCADE,
	sort          integer NOT NULL DEFAULT 0,
	part          text NOT NULL CHECK (part IN ('anchor', 'decode', 'speed', 'vocab', 'accent', 'word', 'number', 'phrase', 'meaning')),
	il_sentence_id uuid REFERENCES il_sentences(id) ON DELETE SET NULL,
	target_text   text NOT NULL,                  -- the phrase to hear
	group_code    text REFERENCES diag_groups(code),
	family_code   text REFERENCES diag_groups(code),
	skill_slug    text,
	level         smallint NOT NULL DEFAULT 1,    -- points: 1 = 1.0, 2 = 1.5
	weight        real NOT NULL DEFAULT 1,
	status        text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published'))
);
CREATE INDEX IF NOT EXISTS diag_items_form ON diag_items (form_id, sort);
CREATE TABLE IF NOT EXISTS diag_options (
	id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	item_id     uuid NOT NULL REFERENCES diag_items(id) ON DELETE CASCADE,
	sort        integer NOT NULL DEFAULT 0,
	text        text NOT NULL,
	is_right    boolean NOT NULL DEFAULT false,
	cause_group text REFERENCES diag_groups(code),   -- the error this wrong answer stands for
	cause_family text REFERENCES diag_groups(code)
);
CREATE INDEX IF NOT EXISTS diag_options_item ON diag_options (item_id, sort);
CREATE TABLE IF NOT EXISTS diag_option_translations (
	option_id uuid NOT NULL REFERENCES diag_options(id) ON DELETE CASCADE,
	lang      text NOT NULL,
	text      text NOT NULL,
	PRIMARY KEY (option_id, lang)
);
CREATE TABLE IF NOT EXISTS diag_questions (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	form_id      uuid NOT NULL REFERENCES diag_forms(id) ON DELETE CASCADE,
	il_lesson_id uuid REFERENCES il_lessons(id) ON DELETE SET NULL,
	sort         integer NOT NULL DEFAULT 0,
	half         smallint NOT NULL CHECK (half IN (1, 2)),
	-- sentences (n) holding the answer: shown on "read, then answer again"
	answer_sentences integer[] NOT NULL DEFAULT '{}',
	right_index  smallint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS diag_question_translations (
	question_id uuid NOT NULL REFERENCES diag_questions(id) ON DELETE CASCADE,
	lang        text NOT NULL,
	prompt      text NOT NULL,
	options     jsonb NOT NULL DEFAULT '[]'::jsonb,
	PRIMARY KEY (question_id, lang)
);

CREATE TABLE IF NOT EXISTS diag_attempts (
	id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	user_id      uuid NOT NULL,
	form_id      uuid NOT NULL REFERENCES diag_forms(id),
	kind         text NOT NULL DEFAULT 'first' CHECK (kind IN ('first', 'retest')),
	self_level   text,
	stopped_early boolean NOT NULL DEFAULT false,
	read_ok      boolean,
	level        smallint,
	percent      real,
	result       jsonb,
	started_at   timestamptz,
	finished_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diag_attempts_user ON diag_attempts (user_id, finished_at DESC);
CREATE TABLE IF NOT EXISTS diag_answers (
	attempt_id  uuid NOT NULL REFERENCES diag_attempts(id) ON DELETE CASCADE,
	item_id     uuid NOT NULL,
	option_id   uuid,
	is_right    boolean NOT NULL,
	listens     smallint NOT NULL DEFAULT 1,
	unknown_words text[] NOT NULL DEFAULT '{}',
	slow_option_id uuid,
	slow_is_right boolean,
	ms          integer,
	PRIMARY KEY (attempt_id, item_id)
);

-- Typed answers: the learner types the phrase that fills the blank (no options shown; a choice item is picked from options)
ALTER TABLE diag_items   ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'choice';
ALTER TABLE diag_items   DROP CONSTRAINT IF EXISTS diag_items_mode_check;
ALTER TABLE diag_items   ADD CONSTRAINT diag_items_mode_check CHECK (mode IN ('choice', 'type'));
ALTER TABLE diag_answers ADD COLUMN IF NOT EXISTS typed text;
ALTER TABLE diag_answers ADD COLUMN IF NOT EXISTS slow_typed text;

CREATE INDEX IF NOT EXISTS diag_answers_item ON diag_answers (item_id);

-- ── 6. Profile (the one row every screen reads) and the evidence log (append only) ──────────────────────────
CREATE TABLE IF NOT EXISTS learner_profile (
	user_id        uuid PRIMARY KEY,
	level          smallint,
	level_at       timestamptz,
	-- { "DECODE": { "last": [1,0,1...], "n": 22, "lessons": 4, "pct": 62 }, "D2": {...}, "FAST": {...} }
	groups         jsonb NOT NULL DEFAULT '{}'::jsonb,
	primary_group  text,
	primary_family text,
	secondary_group text,
	track          text NOT NULL DEFAULT 'normal' CHECK (track IN ('normal', 'foundation')),
	-- 30 places above the level: { "n": 12, "right": 10, "lessons": [..] } towards a level up
	climb          jsonb NOT NULL DEFAULT '{}'::jsonb,
	first_form     text,
	next_full_test_at timestamptz,
	updated_at     timestamptz NOT NULL DEFAULT now()
);
-- smallint codes keep the rows small (docs/diagnostic-design.md 6.8)
CREATE TABLE IF NOT EXISTS profile_evidence (
	id            bigserial PRIMARY KEY,
	user_id       uuid NOT NULL,
	source        text NOT NULL,                -- diag | il | el | bank | duel | coop
	ref_id        text NOT NULL,                -- the attempt / lesson it came from (one writing per ref)
	group_code    text NOT NULL,
	family_code   text,
	value         smallint NOT NULL CHECK (value IN (0, 1)),
	learner_level smallint,
	item_level    smallint,
	wpm           smallint,
	accent        text,
	created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profile_evidence_user ON profile_evidence (user_id, group_code, created_at DESC);
CREATE INDEX IF NOT EXISTS profile_evidence_ref ON profile_evidence (source, ref_id);
CREATE TABLE IF NOT EXISTS lesson_difficulty_stats (
	source       text NOT NULL,
	item_id      text NOT NULL,
	learner_level smallint NOT NULL,
	n            integer NOT NULL DEFAULT 0,
	n_right      integer NOT NULL DEFAULT 0,
	PRIMARY KEY (source, item_id, learner_level)
);

-- ── 7. Rules that can be changed in Directus without a deploy ─────────────────────────────────────────────────
ALTER TABLE growth_settings ADD COLUMN IF NOT EXISTS diag_rules jsonb;
UPDATE growth_settings SET diag_rules = '{
	"window": 20, "min_n": 10, "weak_below": 60, "strong_from": 80,
	"lift_n": 10, "lift_lessons": 3,
	"level_up_n": 30, "level_up_lessons": 5, "level_up_pct": 80,
	"fast_wpm": 180, "slow_wpm": 150, "context_gap": 15, "context_min_n": 8,
	"retest_days": 30, "early_stop_wrong": 2, "slow_listens_max": 4
}'::jsonb WHERE diag_rules IS NULL;
