-- One test for each answer to "how is your listening", each harder than the one before, with its own score bands:
--   beginner      N  (as before)             -> level 1-2
--   elementary    E  slow sentences, pick    -> level 1-4
--   intermediate  A, B (as before)           -> level 3-7
--   advanced      C  fast speech, type, long passage, no warm-up so no early stop -> level 3-8
-- E and C stay 'draft' until someone has listened to every clip (admin > Bài test > Xuất bản); until then those two
-- answers get form A. Safe to run again.

UPDATE diag_forms SET for_levels = '{intermediate}' WHERE code IN ('A', 'B');

DO $$
DECLARE
	fe uuid; fc uuid; it uuid; sid uuid; q uuid; r record; o record; pos int;
BEGIN
	IF EXISTS (SELECT 1 FROM diag_forms WHERE code IN ('E', 'C')) THEN RETURN; END IF;

	INSERT INTO diag_forms (code, status, title, note, level_bands, for_levels)
		VALUES ('E', 'draft', 'Dạng Dễ', 'Câu ngắn, nói chậm, chỉ chọn đáp án. Chờ nghe duyệt.', '[{"min":85,"level":4},{"min":60,"level":3},{"min":30,"level":2},{"min":0,"level":1}]', '{elementary}')
		RETURNING id INTO fe;
	INSERT INTO diag_forms (code, status, title, note, level_bands, for_levels)
		VALUES ('C', 'draft', 'Dạng Khó', 'Nói nhanh, gõ lại, thêm đoạn dài. Chờ nghe duyệt.', '[{"min":85,"level":8},{"min":65,"level":7},{"min":45,"level":6},{"min":25,"level":5},{"min":0,"level":3}]', '{advanced}')
		RETURNING id INTO fc;

	CREATE TEMP TABLE _items (form text, sort int, part text, mode text, lesson text, pat text, target text, grp text, fam text, skill text, lvl int, wrong text) ON COMMIT DROP;
	-- wrong: "text~GROUP~FAMILY|text~GROUP~FAMILY"
	INSERT INTO _items VALUES
	('E', 1, 'anchor', 'choice', '031d6d9e', 'not happening tomorrow', 'not happening tomorrow', NULL, NULL, NULL, 1, 'not happy tomorrow~~|not happening today~~|now happening tomorrow~~'),
	('E', 2, 'anchor', 'choice', '11935e20', 'about a litre', 'about a litre', NULL, NULL, NULL, 1, 'about a letter~~|about a little~~|a bottle later~~'),
	('E', 3, 'anchor', 'choice', '8546fc7c', 'always keep counting', 'keep counting', NULL, NULL, NULL, 1, 'keep county~~|keep coming~~|keep calling~~'),
	('E', 4, 'decode', 'choice', '031d6d9e', 'sky has caught fire', 'has caught fire', 'DECODE', 'D1', 'weak-forms', 1, 'is caught fire~DECODE~D1|has got fire~DECODE~D5|has cut fire~DECODE~D5'),
	('E', 5, 'decode', 'choice', 'c85b8636', 'll be the first-ever', 'you''ll be', 'DECODE', 'D1', 'contractions', 1, 'you be~DECODE~D1|you''d be~DECODE~D1|you''ve been~DECODE~D1'),
	('E', 6, 'decode', 'choice', 'de5b17a2', 'tell these apart', 'tell these apart', 'DECODE', 'D2', 'linking-words', 1, 'tell this apart~DECODE~D2|tell the spot~DECODE~D2|tell these are part~DECODE~D2'),
	('E', 7, 'decode', 'choice', '17dff538', 'did I choose', 'did I choose', 'DECODE', 'D2', 'linking-words', 1, 'do I choose~DECODE~D1|did I shoot~DECODE~D5|did he choose~DECODE~D2'),
	('E', 8, 'decode', 'choice', '031d6d9e', 'happened right now', 'happened right now', 'DECODE', 'D3', 'ed-endings', 1, 'happen right now~DECODE~D3|happens right now~DECODE~D3|happened tonight~DECODE~D5'),
	('E', 9, 'decode', 'choice', '1e6f730c', 'know for a long time', 'didn''t know', 'DECODE', 'D3', 't-d-dropping', 1, 'did know~DECODE~D3|don''t know~DECODE~D1|didn''t go~DECODE~D5'),
	('E', 10, 'decode', 'choice', '80774795', 'fully get into', 'get into', 'DECODE', 'D4', 'flap-t', 1, 'getting to~DECODE~D4|got into~DECODE~D5|get in two~DECODE~D4'),
	('E', 11, 'decode', 'choice', '384ac8b6', 'different animal', 'a different animal', 'DECODE', 'D5', 'syllable-deletion', 1, 'a different enemy~DECODE~D5|the difference animal~DECODE~D5|a deaf animal~DECODE~D5'),
	('E', 12, 'decode', 'choice', '11935e20', 'probably about two', 'probably about two', 'DECODE', 'D5', 'syllable-deletion', 1, 'proper about two~DECODE~D5|probably about to~DECODE~D1|probably without two~DECODE~D2'),
	('C', 1, 'speed', 'type', '80b0c5ae', 'there was also', 'there was also', 'DECODE', 'D1', 'weak-forms', 2, 'there is also~DECODE~D1|there was so~DECODE~D1|that was also~DECODE~D1'),
	('C', 2, 'decode', 'type', 'ff725b00', 'another would appear', 'another would appear', 'DECODE', 'D1', 'weak-forms', 2, 'another will appear~DECODE~D1|another one appear~DECODE~D1|another would pier~DECODE~D5'),
	('C', 3, 'speed', 'type', '0d43890e', 'what was I talking about', 'what was I talking about', 'DECODE', 'D1', 'weak-forms', 2, 'what was I talking of~DECODE~D1|what I was talking about~DECODE~D2|what was he talking about~DECODE~D2'),
	('C', 4, 'decode', 'type', 'e72cefef', 'foods of all time', 'foods of all time', 'DECODE', 'D2', 'linking-words', 2, 'food of all time~DECODE~D2|foods for all time~DECODE~D1|foods of old time~DECODE~D5'),
	('C', 5, 'decode', 'type', '2897fecd', 'to a cell and', 'to a cell and', 'DECODE', 'D2', 'linking-words', 2, 'to a seller~DECODE~D2|to the cell and~DECODE~D1|to a sell and~DECODE~D5'),
	('C', 6, 'speed', 'type', '870ec014', 'batch of baked goods', 'batch of baked goods', 'DECODE', 'D2', 'linking-words', 2, 'batch of bake goods~DECODE~D3|bad baked goods~DECODE~D2|batch of big goods~DECODE~D5'),
	('C', 7, 'decode', 'type', 'e9cedbd4', 'want to see you', 'I don''t want to see you', 'DECODE', 'D3', 't-d-dropping', 2, 'I don''t wanna say you~DECODE~D3|I want to see you~DECODE~D3|I don''t want to see your~DECODE~D2'),
	('C', 8, 'decode', 'type', '2897fecd', 'cuffs are removed', 'cuffs are removed', 'DECODE', 'D3', 'ed-endings', 2, 'cuffs are remove~DECODE~D3|cuffs removed~DECODE~D1|cups are removed~DECODE~D5'),
	('C', 9, 'speed', 'type', '45765ee5', 'bit alone out there', 'a bit alone out there', 'DECODE', 'D4', 'flap-t', 2, 'a bit alone there~DECODE~D4|a pillow out there~DECODE~D4|a bit long out there~DECODE~D5'),
	('C', 10, 'decode', 'type', '22e9fe59', 'could always plant', 'you could always plant', 'DECODE', 'D4', 'flap-t', 2, 'you can always plant~DECODE~D1|you could always plan~DECODE~D3|you go always plant~DECODE~D4'),
	('C', 11, 'decode', 'type', 'dcca2f4c', 'basically a big', 'basically a big', 'DECODE', 'D5', 'syllable-deletion', 2, 'basically big~DECODE~D1|basic a big~DECODE~D5|basically a bit~DECODE~D3'),
	('C', 12, 'speed', 'type', '43718f29', 'really actually wants this', 'really actually wants this', 'DECODE', 'D5', 'syllable-deletion', 2, 'really actually want this~DECODE~D3|really actual wants this~DECODE~D5|really wants this~DECODE~D5'),
	('C', 13, 'accent', 'type', 'b1ae5038', 'they were like', 'they were like', 'ACCENT', NULL, 'british-english', 2, 'they are like~DECODE~D1|they were alike~ACCENT~|there were like~ACCENT~');

	FOR r IN SELECT * FROM _items ORDER BY form, sort LOOP
		SELECT s.id INTO sid FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
			WHERE l.short_id = r.lesson AND s.text ILIKE '%' || r.pat || '%' ORDER BY s.n LIMIT 1;
		IF sid IS NULL THEN RAISE EXCEPTION 'sentence not found: % %', r.lesson, r.pat; END IF;
		INSERT INTO diag_items (form_id, sort, part, mode, il_sentence_id, target_text, group_code, family_code, skill_slug, level, weight)
			VALUES (CASE r.form WHEN 'E' THEN fe ELSE fc END, r.sort, r.part, r.mode, sid, r.target, r.grp, r.fam, r.skill, r.lvl, CASE r.lvl WHEN 2 THEN 1.5 ELSE 1 END)
			RETURNING id INTO it;
		INSERT INTO diag_options (item_id, sort, text, is_right) VALUES (it, 0, r.target, true);
		pos := 1;
		FOR o IN SELECT split_part(x, '~', 1) AS t, NULLIF(split_part(x, '~', 2), '') AS g, NULLIF(split_part(x, '~', 3), '') AS f FROM unnest(string_to_array(r.wrong, '|')) AS x LOOP
			INSERT INTO diag_options (item_id, sort, text, is_right, cause_group, cause_family) VALUES (it, pos, o.t, false, o.g, o.f);
			pos := pos + 1;
		END LOOP;
	END LOOP;

	-- Form C's long passage: moving into a retirement home (il lesson 99e790d1), one question for each half
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fc, id, 1, 1, '{3,4}', 0 FROM il_lessons WHERE short_id = '99e790d1' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Sao nhóm này nghĩ ai không đến viện dưỡng lão là đang bỏ lỡ?', '["Vì người già biết nhiều điều hay mà chẳng ai để ý", "Vì trong đó nhiều trò vui hơn ở ngoài", "Vì đến thăm thì được trả tiền"]'),
		(q, 'en-US', 'Why do they think people who never visit are missing out?', '["The elderly hold a lot of wisdom nobody values", "There is more fun inside than outside", "Visitors get paid"]');
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fc, id, 2, 2, '{8,9}', 0 FROM il_lessons WHERE short_id = '99e790d1' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Sao Staffan lại mơ được vào ở viện dưỡng lão?', '["Vì hồi nhỏ ở Thụy Điển không được gần ông bà", "Vì ông bà của Staffan đang sống trong đó", "Vì Staffan muốn xin vào đó làm việc"]'),
		(q, 'en-US', 'Why did Staffan dream of entering a retirement home?', '["Growing up in Sweden without grandparents around", "Staffan''s grandparents live there", "Staffan wants a job there"]');
END $$;

-- Names the team can read at a glance (only where the first name is still there)
UPDATE diag_forms f SET title = n.new FROM (VALUES
	('N', 'Dạng Nền', 'Rất dễ'), ('E', 'Dạng Dễ', 'Dễ'), ('A', 'Dạng A', 'Vừa · bộ 1'), ('B', 'Dạng B', 'Vừa · bộ 2'), ('C', 'Dạng Khó', 'Khó')
) AS n(code, old, new) WHERE f.code = n.code AND f.title = n.old;
