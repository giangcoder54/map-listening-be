-- First content of the test (docs/diagnostic-test-spec.md section 2). Form A: 3 anchors, 9 decode/speed items, 1 vocab, 1 accent,
-- 1 long passage with 2 questions. Form N (Nền): slow short phrases only (the single-word and number parts need new
-- audio, see docs/diagnostic-plan.md phase 7). Both stay 'draft' until someone has listened to every clip and the
-- distractors (admin > Bài test > Xuất bản). Safe to run again: it does nothing when the form exists.

DO $$
DECLARE
	fa uuid; fn uuid; it uuid; sid uuid; q uuid; r record; o record; pos int;
BEGIN
	IF EXISTS (SELECT 1 FROM diag_forms WHERE code = 'A') THEN RETURN; END IF;

	INSERT INTO diag_forms (code, status, title, note, level_bands, for_levels)
		VALUES ('A', 'draft', 'Dạng A', 'Soạn từ spec 2026-12-04. Chờ nghe duyệt 15 câu + đoạn dài.', '[{"min":85,"level":7},{"min":60,"level":6},{"min":35,"level":4},{"min":0,"level":3}]', '{elementary,intermediate,advanced}')
		RETURNING id INTO fa;
	INSERT INTO diag_forms (code, status, title, note, level_bands, for_levels)
		VALUES ('N', 'draft', 'Dạng Nền', 'Chỉ có cụm ngắn nói chậm; phần từ đơn và số cần soạn audio mới.', '[{"min":50,"level":2},{"min":0,"level":1}]', '{beginner}')
		RETURNING id INTO fn;

	CREATE TEMP TABLE _items (form text, sort int, part text, lesson text, pat text, target text, grp text, fam text, skill text, lvl int, right_opt text, wrong text) ON COMMIT DROP;
	-- wrong: "text~GROUP~FAMILY|text~GROUP~FAMILY"
	INSERT INTO _items VALUES
	('A', 1, 'anchor', '2ed60ca6', 'understand power', 'understand power', NULL, NULL, NULL, 1, 'understand power', 'understand our~~|understood power~~|under the power~~'),
	('A', 2, 'anchor', '384ac8b6', 'guess it%both', 'I guess it''s both', NULL, NULL, NULL, 1, 'I guess it''s both', 'I get his boat~~|I guess its boat~~|I guessed both~~'),
	('A', 3, 'anchor', '17dff538', 'want to tell you why', 'tell you why', NULL, NULL, NULL, 1, 'tell you why', 'tell you what~~|tell your wife~~|tell you while~~'),
	('A', 4, 'decode', '384ac8b6', 'dog or a bird', 'dog or a', 'DECODE', 'D1', 'weak-forms', 1, 'dog or a', 'dog on a~DECODE~D1|dog for a~DECODE~D1|dog and a~DECODE~D1'),
	('A', 5, 'decode', '8437aeef', 'they''re all poisonous', 'they''re all', 'DECODE', 'D1', 'contractions', 1, 'they''re all', 'there all~DECODE~D1|they all~DECODE~D1|they were all~DECODE~D1'),
	('A', 6, 'decode', 'de5b17a2', 'check this out', 'check this out', 'DECODE', 'D2', 'linking-words', 1, 'check this out', 'check these out~DECODE~D2|check it out~DECODE~D2|check the south~DECODE~D2'),
	('A', 7, 'decode', '973d086a', 'who doesn%t', 'who doesn''t', 'DECODE', 'D3', 't-d-dropping', 1, 'who doesn''t', 'who does~DECODE~D3|who does it~DECODE~D3|who dozen~DECODE~D5'),
	('A', 8, 'decode', 'f228765a', 'closer look', 'get a closer look', 'DECODE', 'D4', 'flap-t', 1, 'get a closer look', 'get closer look~DECODE~D4|get the closer look~DECODE~D1|go to closer look~DECODE~D4'),
	('A', 9, 'decode', '384ac8b6', 'why do you think', 'do you think', 'DECODE', 'D2', 'yod-coalescence', 1, 'do you think', 'did you think~DECODE~D2|you think~DECODE~D2|do we think~DECODE~D1'),
	('A', 10, 'decode', 'b1ae5038', 'hooray, we won', 'we won', 'DECODE', 'D5', 'similar-sounds', 2, 'we won', 'we want~DECODE~D5|we''re on~DECODE~D2|we one~DECODE~D5'),
	('A', 11, 'speed', '5782e7d7', 'cross that one off', 'cross that one off', 'DECODE', 'D2', 'linking-words', 1, 'cross that one off', 'cross that wall off~DECODE~D2|cross the one of~DECODE~D1|close that one off~DECODE~D5'),
	('A', 12, 'speed', '99e790d1', 'gonna do that', 'I''m gonna do that', 'DECODE', 'D1', 'informal-reductions', 2, 'I''m gonna do that', 'I''m going to that~DECODE~D1|I''m gone to do that~DECODE~D1|I wanna do that~DECODE~D1'),
	('A', 13, 'vocab', '80774795', 'squid jerky', 'squid jerky', 'VOCAB', 'V1', NULL, 1, 'squid jerky', 'squeeze turkey~~|squid jelly~~|skid jerky~~'),
	('A', 14, 'decode', 'afd191f1', 'tried dark chocolate', 'tried dark chocolate', 'DECODE', 'D2', 'gemination', 2, 'tried dark chocolate', 'try dark chocolate~DECODE~D3|tried a chocolate~DECODE~D2|tried dark cholate~DECODE~D5'),
	('A', 15, 'accent', '340733eb', 'how was your evening', 'how was your evening', 'ACCENT', NULL, 'british-english', 2, 'how was your evening', 'how is your evening~DECODE~D1|how was the evening~DECODE~D1|how was you evening~ACCENT~'),
	('N', 1, 'phrase', '2ed60ca6', 'it just is', 'just is', 'DECODE', NULL, NULL, 1, 'just is', 'just as~~|juice is~~|just his~~'),
	('N', 2, 'phrase', 'c7a165a6', 'this is it', 'this is it', 'DECODE', NULL, NULL, 1, 'this is it', 'this is hit~~|these is it~~|this is eat~~'),
	('N', 3, 'phrase', 'c7a165a6', 'start panicking', 'start panicking', 'DECODE', NULL, NULL, 1, 'start panicking', 'stop panicking~~|start picnicking~~|star panicking~~'),
	('N', 4, 'phrase', '4d379f77', 'called nectar', 'what''s called nectar', 'DECODE', NULL, NULL, 1, 'what''s called nectar', 'what''s cold nectar~~|what called nectar~~|what''s called neck tar~~'),
	('N', 5, 'phrase', '2ed60ca6', 'understand power', 'understand power', 'DECODE', NULL, NULL, 1, 'understand power', 'understand our~~|understood power~~|under the power~~'),
	('N', 6, 'phrase', '80774795', 'squid jerky', 'selling some squid', 'DECODE', NULL, NULL, 1, 'selling some squid', 'sailing some squid~~|selling sum squid~~|telling some squid~~'),
	('N', 7, 'phrase', '4fbad2c4', 'asking more questions', 'asking more questions', 'DECODE', NULL, NULL, 1, 'asking more questions', 'asking for questions~~|asking more question~~|ask in more questions~~'),
	('N', 8, 'phrase', 'b875cd94', 'never stood a chance', 'never stood a chance', 'DECODE', NULL, NULL, 1, 'never stood a chance', 'never stood the chance~~|never should a chance~~|never stuck a chance~~'),
	('N', 9, 'phrase', '8dce5363', 'river is really wide', 'river is really wide', 'DECODE', NULL, NULL, 1, 'river is really wide', 'river is rarely wide~~|river is really white~~|rivers really wide~~'),
	('N', 10, 'phrase', 'b516947f', 'supports the growth', 'supports the growth', 'DECODE', NULL, NULL, 1, 'supports the growth', 'support the growth~~|reports the growth~~|supports the grow~~'),
	('N', 11, 'phrase', '384ac8b6', 'guess it%both', 'guess it''s both', 'DECODE', NULL, NULL, 1, 'guess it''s both', 'get his both~~|guess its both~~|guessed both~~'),
	('N', 12, 'phrase', '17dff538', 'is not at war', 'is not at war', 'DECODE', NULL, NULL, 1, 'is not at war', 'is not at all~~|is not a wall~~|is not that warm~~');

	FOR r IN SELECT * FROM _items ORDER BY form, sort LOOP
		SELECT s.id INTO sid FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
			WHERE l.short_id = r.lesson AND s.text ILIKE '%' || r.pat || '%' ORDER BY s.n LIMIT 1;
		IF sid IS NULL THEN RAISE EXCEPTION 'sentence not found: % %', r.lesson, r.pat; END IF;
		INSERT INTO diag_items (form_id, sort, part, il_sentence_id, target_text, group_code, family_code, skill_slug, level, weight)
			VALUES (CASE r.form WHEN 'A' THEN fa ELSE fn END, r.sort, r.part, sid, r.target, r.grp, r.fam, r.skill, r.lvl, CASE r.lvl WHEN 2 THEN 1.5 ELSE 1 END)
			RETURNING id INTO it;
		INSERT INTO diag_options (item_id, sort, text, is_right) VALUES (it, 0, r.right_opt, true);
		pos := 1;
		FOR o IN SELECT split_part(x, '~', 1) AS t, NULLIF(split_part(x, '~', 2), '') AS g, NULLIF(split_part(x, '~', 3), '') AS f FROM unnest(string_to_array(r.wrong, '|')) AS x LOOP
			INSERT INTO diag_options (item_id, sort, text, is_right, cause_group, cause_family) VALUES (it, pos, o.t, false, o.g, o.f);
			pos := pos + 1;
		END LOOP;
	END LOOP;

	-- The long passage: Brooklyn Bridge (il lesson 8dce5363), one question for each half
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fa, id, 1, 1, '{5}', 0 FROM il_lessons WHERE short_id = '8dce5363' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Vì sao cây cầu phải xây thật cao?', '["Để tàu lớn chạy qua được bên dưới", "Để nước sông dâng lên cũng không ngập", "Để đứng trên cầu nhìn được cả thành phố"]'),
		(q, 'en-US', 'Why did the bridge have to be so tall?', '["So huge ships could pass underneath", "So it would stay dry when the river rises", "So people could see the whole city from it"]');
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fa, id, 2, 2, '{10}', 0 FROM il_lessons WHERE short_id = '8dce5363' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Mặt cầu Brooklyn được giữ bằng cách nào?', '["Treo vào các dây cáp gắn trên hai tòa tháp cao", "Nổi trên mấy chiếc thuyền lớn", "Đặt trên nhiều trụ nhỏ dọc lòng sông"]'),
		(q, 'en-US', 'How is the deck of the Brooklyn Bridge held up?', '["It hangs from wires attached to two tall towers", "It floats on big boats", "It sits on many small posts along the river bed"]');
END $$;

-- Form A: every phrase after the anchors is typed (a 4-option pick can be guessed from grammar and context). Anchors and Form N stay a pick.
UPDATE diag_items SET mode = 'type' WHERE form_id = (SELECT id FROM diag_forms WHERE code = 'A') AND part IN ('decode', 'speed', 'vocab', 'accent');
