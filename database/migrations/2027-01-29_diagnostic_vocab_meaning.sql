-- Every test measured little but "hearing the words". Each now has 3 vocabulary questions and 3 questions on a long
-- passage (the least a group needs before the result says anything about it). Listen to the new ones in admin > Bài test.
-- Run after 2027-01-28. Safe to run again.

DO $$
DECLARE
	fid uuid; it uuid; sid uuid; q uuid; r record; o text; pos int;
BEGIN
	IF EXISTS (SELECT 1 FROM diag_items i JOIN diag_forms f ON f.id = i.form_id WHERE f.code = 'C' AND i.part = 'vocab') THEN RETURN; END IF;

	-- Vocabulary: pick the phrase with the less common word; the wrong ones only sound like it, so picking one means VOCAB
	CREATE TEMP TABLE _v (form text, lesson text, n int, target text, lvl int, wrong text) ON COMMIT DROP;
	INSERT INTO _v VALUES
	('N', 'afd191f1', 4, 'the ancient', 1, 'the Asian|the engine|the agent'),
	('N', 'c85b8636', 8, 'other dimensions', 1, 'other directions|other decisions|other mentions'),
	('N', '384ac8b6', 6, 'on a branch', 1, 'on a bench|on a brunch|on a ranch'),
	('E', '17dff538', 2, 'patrol our streets', 1, 'petrol our streets|control our streets|pay for our streets'),
	('E', '17dff538', 7, 'much distress', 1, 'much interest|much mistrust|much this stress'),
	('E', '031d6d9e', 9, 'vaporizing our oceans', 1, 'paralyzing our oceans|organizing our oceans|vandalizing our oceans'),
	('A', 'ea9e17e5', 8, 'nocturnal', 1, 'not eternal|not external|knocked in all'),
	('A', '77000c53', 1, 'to catastrophe', 1, 'to category|to cathedral|to cut a trophy'),
	('B', '5f7ed00d', 7, 'an illusion', 1, 'an intrusion|an inclusion|in Louisiana'),
	('B', '40369736', 11, 'chemical concoction', 1, 'chemical connection|chemical combustion|chemical contraption'),
	('C', '43718f29', 1, 'a monstrosity', 2, 'a monster city|a monotony|a must-try tea'),
	('C', 'ff725b00', 5, 'it was immortal', 2, 'it was immoral|it was a mortal|it was in the mortar'),
	('C', '22e9fe59', 9, 'allegedly have', 2, 'already have|elegantly have|allergy have');

	FOR r IN SELECT * FROM _v LOOP
		SELECT id INTO fid FROM diag_forms WHERE code = r.form;
		SELECT s.id INTO sid FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
			WHERE l.short_id = r.lesson AND s.n = r.n AND position(lower(r.target) in lower(s.text)) > 0;
		IF sid IS NULL THEN RAISE EXCEPTION 'sentence not found: % #% %', r.lesson, r.n, r.target; END IF;
		INSERT INTO diag_items (form_id, sort, part, mode, il_sentence_id, target_text, group_code, family_code, level, weight)
			VALUES (fid, (SELECT coalesce(max(sort), 0) + 1 FROM diag_items WHERE form_id = fid), 'vocab', 'choice', sid, r.target, 'VOCAB', 'V1', r.lvl, CASE r.lvl WHEN 2 THEN 1.5 ELSE 1 END)
			RETURNING id INTO it;
		INSERT INTO diag_options (item_id, sort, text, is_right) VALUES (it, 0, r.target, true);
		pos := 1;
		FOREACH o IN ARRAY string_to_array(r.wrong, '|') LOOP
			INSERT INTO diag_options (item_id, sort, text, is_right) VALUES (it, pos, o, false);
			pos := pos + 1;
		END LOOP;
	END LOOP;

	-- Meaning: N and E get a passage with three questions; A, B and C get a third question on theirs
	CREATE TEMP TABLE _q (form text, lesson text, sort int, half int, answers int[], vi text, vi_options jsonb, en text, en_options jsonb) ON COMMIT DROP;
	INSERT INTO _q VALUES
	('N', '8895c2ec', 1, 1, '{2,4}', 'Chó với mèo thì sao?', '["Hai con khác nhau quá, khó mà có con chung", "Nuôi chung từ nhỏ là có con chung được", "Chúng nó đẻ con chung suốt"]',
		'What about dogs and cats?', '["They are too different to have babies together", "They can if raised together", "They have babies together all the time"]'),
	('N', '8895c2ec', 2, 2, '{7,9}', 'Con "Aussiepoo" là lai giữa những con nào?', '["Chó chăn cừu Úc với chó Poodle", "Chó Labrador với mèo", "Chó Poodle với cáo"]',
		'What is an "Aussiepoo" a mix of?', '["Australian Shepherd and Poodle", "Labrador and cat", "Poodle and fox"]'),
	('N', '8895c2ec', 3, 2, '{10}', 'Retriever, Poodle với chó chăn cừu Úc giống nhau chỗ nào?', '["Đều là chó", "Đều lông xoăn", "Đều từ Úc tới"]',
		'What do Retrievers, Poodles and Australian Shepherds have in common?', '["They are all dogs", "They all have curly fur", "They all come from Australia"]'),
	('E', '3bbb3472', 1, 1, '{2,3}', 'Darth Vader thật ra đã nói câu nào?', '["No, I am your father", "Luke, I am your father", "Luke, come to your father"]',
		'What did Darth Vader actually say?', '["No, I am your father", "Luke, I am your father", "Luke, come to your father"]'),
	('E', '3bbb3472', 2, 2, '{6,7}', 'Phim "Sex and the City" hay bị mọi người gọi nhầm thành gì?', '["Sex in the City", "Love and the City", "Sex and a City"]',
		'What do people wrongly call "Sex and the City"?', '["Sex in the City", "Love and the City", "Sex and a City"]'),
	('E', '3bbb3472', 3, 2, '{8}', 'Còn logo KitKat thì sự thật là gì?', '["Trước giờ không hề có dấu gạch ở giữa", "Mới bỏ dấu gạch ở giữa gần đây", "Có tới hai dấu gạch ở giữa"]',
		'What is true about the KitKat logo?', '["It never had a dash", "The dash was removed recently", "It has two dashes"]'),
	('A', '8dce5363', 3, 2, '{7}', 'Sao cây cầu Brooklyn còn phải thật chắc?', '["Để chịu nổi xe cộ qua lại giữa hai thành phố đông nghẹt", "Để chịu được động đất", "Để tàu hỏa chở hàng nặng chạy qua"]',
		'Why did the bridge also have to be very strong?', '["To carry the traffic of two very crowded cities", "To survive earthquakes", "To carry heavy freight trains"]'),
	('B', 'f61fcd0b', 3, 2, '{6,10}', 'Bánh donut hồi đầu khác bây giờ chỗ nào?', '["Chưa có cái lỗ ở giữa", "Không chiên mà đem hấp", "To gấp đôi bây giờ"]',
		'How were the first donuts different from today''s?', '["They had no hole", "They were steamed, not fried", "They were twice as big"]'),
	('C', '99e790d1', 3, 1, '{5,6}', 'Đi đâu nhóm này cũng khoái chuyện gì?', '["Làm quen được với một cụ nào đó", "Tìm được một quán ăn lâu đời", "Quay được video về chỗ mới tới"]',
		'What do they love when they travel?', '["Befriending an elderly person", "Finding an old restaurant", "Filming the new place"]');

	FOR r IN SELECT * FROM _q ORDER BY form, sort LOOP
		SELECT id INTO fid FROM diag_forms WHERE code = r.form;
		INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
			SELECT fid, id, r.sort, r.half, r.answers, 0 FROM il_lessons WHERE short_id = r.lesson RETURNING id INTO q;
		IF q IS NULL THEN RAISE EXCEPTION 'lesson not found: %', r.lesson; END IF;
		INSERT INTO diag_question_translations VALUES (q, 'vi-VN', r.vi, r.vi_options), (q, 'en-US', r.en, r.en_options);
	END LOOP;
END $$;
