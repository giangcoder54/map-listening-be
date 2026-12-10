-- Form B, for the retest: same shape as form A (3 anchors, 12 phrases, 1 long passage with 2 questions), none of A's or N's
-- sentences. Stays 'draft' until someone has listened to every clip and checked that no picture shows the answer
-- (admin > Bài test > Xuất bản). Safe to run again: it does nothing when the form exists.

DO $$
DECLARE
	fb uuid; it uuid; sid uuid; q uuid; r record; o record; pos int;
BEGIN
	IF EXISTS (SELECT 1 FROM diag_forms WHERE code = 'B') THEN RETURN; END IF;

	INSERT INTO diag_forms (code, status, title, note, level_bands, for_levels)
		SELECT 'B', 'draft', 'Dạng B', 'Dùng để test lại. Chờ nghe duyệt 15 câu + đoạn dài.', level_bands, for_levels FROM diag_forms WHERE code = 'A'
		RETURNING id INTO fb;

	CREATE TEMP TABLE _items (sort int, part text, mode text, lesson text, pat text, target text, grp text, fam text, skill text, lvl int, wrong text) ON COMMIT DROP;
	-- wrong: "text~GROUP~FAMILY|text~GROUP~FAMILY"
	INSERT INTO _items VALUES
	(1, 'anchor', 'choice', '031d6d9e', 'going to get hot', 'going to get hot', NULL, NULL, NULL, 1, 'going to get hurt~~|going to get out~~|growing to be hot~~'),
	(2, 'anchor', 'choice', '54b9a61b', 'like elephants exist', 'like elephants', NULL, NULL, NULL, 1, 'like elegance~~|light elephants~~|like elements~~'),
	(3, 'anchor', 'choice', '71d26509', 'become the blood moon', 'the blood moon', NULL, NULL, NULL, 1, 'the blue moon~~|the blood mood~~|a bloody moon~~'),
	(4, 'decode', 'type', '363184ca', 're alert', 'they''re alert', 'DECODE', 'D1', 'contractions', 1, 'they alert~DECODE~D1|there a lot~DECODE~D1|they learn~DECODE~D5'),
	(5, 'decode', 'type', 'b77adf95', 'rather than talk', 'rather than talk', 'DECODE', 'D1', 'weak-forms', 1, 'rather talk~DECODE~D1|rather and talk~DECODE~D1|rather than took~DECODE~D5'),
	(6, 'decode', 'type', '75454d45', 'places on earth', 'places on earth', 'DECODE', 'D2', 'linking-words', 1, 'places on air~DECODE~D2|places in earth~DECODE~D1|place is on earth~DECODE~D2'),
	(7, 'decode', 'type', '660fe41b', 'soft snack', 'a soft snack', 'DECODE', 'D3', 't-d-dropping', 1, 'a soft neck~DECODE~D3|a sofa snack~DECODE~D3|a soft snake~DECODE~D5'),
	(8, 'decode', 'type', 'd604114e', 'thought about where metal', 'thought about', 'DECODE', 'D4', 'flap-t', 1, 'thought of out~DECODE~D4|saw a boat~DECODE~D4|thought a bout~DECODE~D4'),
	(9, 'decode', 'type', '11935e20', 'water do you drink', 'do you drink', 'DECODE', 'D2', 'yod-coalescence', 1, 'did you drink~DECODE~D2|you drink~DECODE~D2|do we drink~DECODE~D1'),
	(10, 'decode', 'type', 'c7d56bfa', 'actually a surprisingly', 'actually a surprisingly', 'DECODE', 'D5', 'syllable-deletion', 2, 'actually surprisingly~DECODE~D1|actual surprisingly~DECODE~D5|ashley a surprisingly~DECODE~D5'),
	(11, 'speed', 'type', '71d26509', 'not up for it', 'not up for it', 'DECODE', 'D4', 'flap-t', 2, 'not up for that~DECODE~D4|not a puppet~DECODE~D4|not up forty~DECODE~D4'),
	(12, 'speed', 'type', '11935e20', 'made up of it', 'made up of it', 'DECODE', 'D2', 'linking-words', 2, 'made of it~DECODE~D2|made up of a~DECODE~D1|may double it~DECODE~D2'),
	(13, 'vocab', 'choice', 'a77a2187', 'called denaturing', 'denaturing', 'VOCAB', 'V1', NULL, 1, 'the nature in~~|dinner trading~~|detaining~~'),
	(14, 'decode', 'type', '660fe41b', 'climate defines', 'climate defines', 'DECODE', 'D2', 'gemination', 2, 'climate fines~DECODE~D2|climb it defines~DECODE~D2|climate design~DECODE~D5'),
	(15, 'accent', 'type', '3bbb3472', 'never said in the films', 'never said in the films', 'ACCENT', NULL, 'british-english', 2, 'never sat in the films~ACCENT~|never said in the fields~DECODE~D5|never set in the films~ACCENT~');

	FOR r IN SELECT * FROM _items ORDER BY sort LOOP
		SELECT s.id INTO sid FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
			WHERE l.short_id = r.lesson AND s.text ILIKE '%' || r.pat || '%' ORDER BY s.n LIMIT 1;
		IF sid IS NULL THEN RAISE EXCEPTION 'sentence not found: % %', r.lesson, r.pat; END IF;
		INSERT INTO diag_items (form_id, sort, part, mode, il_sentence_id, target_text, group_code, family_code, skill_slug, level, weight)
			VALUES (fb, r.sort, r.part, r.mode, sid, r.target, r.grp, r.fam, r.skill, r.lvl, CASE r.lvl WHEN 2 THEN 1.5 ELSE 1 END)
			RETURNING id INTO it;
		INSERT INTO diag_options (item_id, sort, text, is_right) VALUES (it, 0, r.target, true);
		pos := 1;
		FOR o IN SELECT split_part(x, '~', 1) AS t, NULLIF(split_part(x, '~', 2), '') AS g, NULLIF(split_part(x, '~', 3), '') AS f FROM unnest(string_to_array(r.wrong, '|')) AS x LOOP
			INSERT INTO diag_options (item_id, sort, text, is_right, cause_group, cause_family) VALUES (it, pos, o.t, false, o.g, o.f);
			pos := pos + 1;
		END LOOP;
	END LOOP;

	-- The long passage: why donuts are called donuts (il lesson f61fcd0b), one question for each half
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fb, id, 1, 1, '{1,2}', 0 FROM il_lessons WHERE short_id = 'f61fcd0b' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Món "oil cake" của người Hà Lan làm kiểu gì?', '["Lấy bột đem chiên ngập dầu là thành bánh", "Nướng bánh trong lò xong quét dầu lên", "Xay hạt ép dầu ra rồi làm bánh"]'),
		(q, 'en-US', 'How was the Dutch "oil cake" made?', '["Dough was fried in oil until it became cake", "It was baked, then brushed with oil", "It was made from crushed oil seeds"]');
	INSERT INTO diag_questions (form_id, il_lesson_id, sort, half, answer_sentences, right_index)
		SELECT fb, id, 2, 2, '{11,12}', 0 FROM il_lessons WHERE short_id = 'f61fcd0b' RETURNING id INTO q;
	INSERT INTO diag_question_translations VALUES
		(q, 'vi-VN', 'Sao người ta lại liên tưởng cái bánh với hạt (nut)?', '["Vì hồi đó nó là một cục bột tròn, nhìn y như cái hạt", "Vì bên trong bánh có nhét hạt hạnh nhân", "Vì cái lỗ ở giữa giống con ốc vặn"]'),
		(q, 'en-US', 'Why did people connect the cake with a nut?', '["It used to be a round lump of dough that looked like a nut", "It had almonds inside", "The hole in the middle looked like a metal nut"]');
END $$;
