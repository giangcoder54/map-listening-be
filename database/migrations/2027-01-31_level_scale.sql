-- Level system, step 1: one skill list, one 1-9 difficulty scale, rules as data
-- (web repo docs/level-db-design.md). Adds only; nothing old is dropped. Safe to run again.
-- Rollback: rollback/2027-01-31_level_scale.down.sql

-- ── 1. New families: D6 (numbers, spelling), M3-M7 (docs/foundation.md 2) ────────────────────────────────────
INSERT INTO diag_groups (code, parent, kind, sort, priority) VALUES
	('D6', 'DECODE', 'error', 6, 5),
	('M3', 'MEANING', 'error', 3, 9), ('M4', 'MEANING', 'error', 4, 10), ('M5', 'MEANING', 'error', 5, 12),
	('M6', 'MEANING', 'error', 6, 14), ('M7', 'MEANING', 'error', 7, 13)
ON CONFLICT (code) DO NOTHING;

INSERT INTO diag_group_translations (group_code, lang, name, short, example, methods) VALUES
	('D6', 'vi-VN', 'Số và chữ', 'Số, ngày, giá, tên đánh vần.', 'fifteen / fifty', '[]'),
	('D6', 'en-US', 'Numbers and letters', 'Numbers, dates, prices, spelt names.', 'fifteen / fifty', '[]'),
	('M3', 'vi-VN', 'Chi tiết', 'Ai, ở đâu, khi nào, bao nhiêu.', NULL, '[]'),
	('M3', 'en-US', 'Details', 'Who, where, when, how much.', NULL, '[]'),
	('M4', 'vi-VN', 'Đổi ý', 'Nói A rồi sửa thành B.', NULL, '[]'),
	('M4', 'en-US', 'Changes of mind', 'They say A, then correct it to B.', NULL, '[]'),
	('M5', 'vi-VN', 'Cùng ý khác chữ', 'Đáp án nói lại ý bằng chữ khác.', NULL, '[]'),
	('M5', 'en-US', 'Paraphrase', 'The answer says it in other words.', NULL, '[]'),
	('M6', 'vi-VN', 'Suy luận, thái độ', 'Ý không nói thẳng.', NULL, '[]'),
	('M6', 'en-US', 'Inference and attitude', 'What is meant but not said.', NULL, '[]'),
	('M7', 'vi-VN', 'Từ nối, mạch bài', 'however, so, the thing is...', NULL, '[]'),
	('M7', 'en-US', 'Signposts', 'however, so, the thing is...', NULL, '[]')
ON CONFLICT (group_code, lang) DO NOTHING;

-- Order in which a main error is picked when two are equal (docs/foundation.md 2.5)
UPDATE diag_groups g SET priority = v.p FROM (VALUES
	('V1', 1), ('D1', 2), ('D3', 3), ('D2', 4), ('D6', 5), ('M1', 6), ('D4', 7), ('D5', 8),
	('M3', 9), ('M4', 10), ('V2', 11), ('M5', 12), ('M7', 13), ('M6', 14), ('M2', 15)
) AS v(code, p) WHERE g.code = v.code;

UPDATE listening_skills SET diag_group = 'DECODE', diag_family = 'D6' WHERE slug IN ('teens-and-tens', 'numbers', 'years-and-decades',
	'prices-and-money', 'dates-and-ordinals', 'confusable-letters', 'phone-numbers-and-codes', 'email-and-usernames', 'spelling-names');
UPDATE listening_skills SET diag_group = 'MEANING', diag_family = 'M4' WHERE slug = 'meaning';

-- ── 2. Clips on the 1-9 scale (listening_clips.difficulty 1-3 stays for the current screens) ─────────────────
CREATE OR REPLACE FUNCTION clip_wpm(transcript text, start_time real, end_time real) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
	SELECT CASE WHEN coalesce(trim(transcript), '') = '' OR end_time IS NULL OR end_time - coalesce(start_time, 0) < 1 THEN NULL
		ELSE LEAST(400, GREATEST(40, round(array_length(regexp_split_to_array(trim(transcript), '\s+'), 1) * 60.0 / (end_time - coalesce(start_time, 0)))))::smallint END
$$;
-- 1/2/3 → 3/5/7, one down for a slow clip (<= 130 words a minute), one up for a fast one (>= 190): the rule Intensive used
CREATE OR REPLACE FUNCTION clip_level9(difficulty smallint, transcript text, start_time real, end_time real) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
	SELECT LEAST(9, GREATEST(1, CASE difficulty WHEN 1 THEN 3 WHEN 3 THEN 7 ELSE 5 END
		+ CASE WHEN clip_wpm(transcript, start_time, end_time) <= 130 THEN -1 WHEN clip_wpm(transcript, start_time, end_time) >= 190 THEN 1 ELSE 0 END))::smallint
$$;
ALTER TABLE listening_clips ADD COLUMN IF NOT EXISTS level9 smallint;
UPDATE listening_clips SET level9 = clip_level9(difficulty, transcript, start_time, end_time) WHERE level9 IS NULL;

-- ── 3. The skills of each level (what the weekly test measures; the team edits this) ──────────────────────────
CREATE TABLE IF NOT EXISTS level_skills (
	level  smallint NOT NULL REFERENCES listen_levels(level) ON DELETE CASCADE,
	family text NOT NULL REFERENCES diag_groups(code) ON DELETE CASCADE,
	sort   smallint NOT NULL DEFAULT 0,
	PRIMARY KEY (level, family)
);
-- First draft from docs/level-week-model.md 6; only into an empty table, so the team's edits are never undone
INSERT INTO level_skills (level, family, sort)
SELECT v.level, v.family, v.sort FROM (VALUES
	(1, 'V1', 1), (1, 'D3', 2),
	(2, 'D3', 1), (2, 'D6', 2), (2, 'D1', 3),
	(3, 'D1', 1), (3, 'D3', 2), (3, 'D6', 3), (3, 'M1', 4),
	(4, 'D2', 1), (4, 'D6', 2), (4, 'M3', 3),
	(5, 'D4', 1), (5, 'D5', 2), (5, 'M4', 3),
	(6, 'M5', 1), (6, 'M7', 2),
	(7, 'M6', 1), (7, 'M1', 2),
	(8, 'M6', 1), (8, 'V2', 2),
	(9, 'M6', 1), (9, 'M1', 2)
) AS v(level, family, sort)
WHERE NOT EXISTS (SELECT 1 FROM level_skills);

-- ── 4. Numbers of the level system, changeable without a deploy ───────────────────────────────────────────────
ALTER TABLE growth_settings ADD COLUMN IF NOT EXISTS level_rules jsonb;
UPDATE growth_settings SET level_rules = '{
	"k0": 0.4, "k_decay": 0.05, "k_test": 1.5, "b_step": 0.02,
	"min_n": 8, "weak_below": 60, "strong_from": 80,
	"forget_after_days": 21, "forget_per_week": 0.1, "forget_max": 0.5,
	"bar_full_at": 80, "bar_cap": 95,
	"seen_days": 30, "stretch_share": 0.2, "sessions_per_day": 2, "stale_days": 3
}'::jsonb WHERE level_rules IS NULL;

-- ── 5. What the learner chose at the start ────────────────────────────────────────────────────────────────────
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS bar       smallint;                       -- % towards the next level, 0-95
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS minutes   smallint NOT NULL DEFAULT 20;   -- a day: 20 / 25 / 30
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS remind_at time;
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS target    text;                           -- e.g. IELTS band wanted
ALTER TABLE learner_profile ADD COLUMN IF NOT EXISTS exam_date date;

-- ── 6. One review queue: review_cards may hold a clip (ref_id = listening_clips.id). The old listening_reviews
--      rows move later, with the review screen (docs/level-db-design.md 2.3) ────────────────────────────────────
ALTER TABLE review_cards DROP CONSTRAINT IF EXISTS review_cards_kind_check;
ALTER TABLE review_cards ADD CONSTRAINT review_cards_kind_check CHECK (kind IN ('word', 'pattern', 'pair', 'spell', 'sentence', 'form', 'clip'));
CREATE OR REPLACE FUNCTION review_card_drop_clip() RETURNS trigger AS $$
BEGIN
	DELETE FROM review_cards WHERE ref_id = OLD.id AND kind = 'clip';
	RETURN OLD;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS listening_clips_card_drop ON listening_clips;
CREATE TRIGGER listening_clips_card_drop AFTER DELETE ON listening_clips FOR EACH ROW EXECUTE FUNCTION review_card_drop_clip();
