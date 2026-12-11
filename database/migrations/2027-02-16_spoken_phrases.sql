-- Spoken expressions and idioms said in Extensive videos get a level, so the "new words" stage teaches them.
-- Meanings written for the sentence each one is heard in (source claude, reviewed false: the team checks them
-- in /admin/library?tab=words). The short fragments of kind chunk ("and i", "did you") stay without a level.
BEGIN;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'a little bit', 'a little bit', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'a little bit');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'a little bit' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'slightly, to a small degree', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'a little bit' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'slightly, to a small degree');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'a little bit' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'slightly, to a small degree' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'một chút, hơi hơi', 'một chút, hơi hơi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'a little bit' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'slightly, to a small degree' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'a little bit', 132683, 134952 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'a little bit' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'slightly, to a small degree' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97' AND o.start_ms = 132683);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'absolutely not', 'absolutely not', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'absolutely not');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'absolutely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'certainly not', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'absolutely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'certainly not');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'absolutely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tuyệt đối không', 'tuyệt đối không', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'absolutely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '454808c0-5677-4b9d-8635-7715cd2ab380', 'absolutely not', 601846, 606346 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'absolutely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '454808c0-5677-4b9d-8635-7715cd2ab380')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '454808c0-5677-4b9d-8635-7715cd2ab380' AND o.start_ms = 601846);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'and so on', 'and so on', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'and so on');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'and so on' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'and more things like that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'and so on' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'and more things like that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and so on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and more things like that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vân vân, cứ thế tiếp', 'vân vân, cứ thế tiếp', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and so on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and more things like that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0e8ea153-334e-48fd-9d4f-e3114f270777', 'and so on', 88070, 91162 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and so on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and more things like that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0e8ea153-334e-48fd-9d4f-e3114f270777')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0e8ea153-334e-48fd-9d4f-e3114f270777' AND o.start_ms = 88070);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'and stuff', 'and stuff', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'and stuff');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'and stuff' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'and other things like that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'and stuff' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'and other things like that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and stuff' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and other things like that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'này nọ, đại loại vậy', 'này nọ, đại loại vậy', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and stuff' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and other things like that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b', 'and stuff', 243534, 247316 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'and stuff' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and other things like that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b' AND o.start_ms = 243534);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'are you okay', 'are you okay', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'are you okay');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'are you okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'are you all right?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'are you okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'are you all right?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'are you okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you all right?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bạn có sao không?', 'bạn có sao không?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'are you okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you all right?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '7730443d-cfe1-44f8-b4bb-ed1422ae252d', 'are you okay', 246239, 249879 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'are you okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you all right?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '7730443d-cfe1-44f8-b4bb-ed1422ae252d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '7730443d-cfe1-44f8-b4bb-ed1422ae252d' AND o.start_ms = 246239);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'be honest', 'be honest', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'be honest');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'if I say what I really think', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'if I say what I really think');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I say what I really think' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nói thật là', 'nói thật là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I say what I really think' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd1812c45-1ed1-477b-b3c6-e4d1f835061b', 'be honest', 362486, 364710 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I say what I really think' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b' AND o.start_ms = 362486);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'be okay', 'be okay', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'be okay');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'be okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'will be all right', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'be okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'will be all right');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'will be all right' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sẽ ổn thôi', 'sẽ ổn thôi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'will be all right' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1093e7aa-858f-4bc6-8d59-6be54375e875', 'be okay', 305346, 307848 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'be okay' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'will be all right' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1093e7aa-858f-4bc6-8d59-6be54375e875')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1093e7aa-858f-4bc6-8d59-6be54375e875' AND o.start_ms = 305346);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'believe it or not', 'believe it or not', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'believe it or not');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'believe it or not' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is surprising but true', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'believe it or not' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is surprising but true');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'believe it or not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is surprising but true' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tin hay không thì tuỳ', 'tin hay không thì tuỳ', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'believe it or not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is surprising but true' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2b50acc3-368f-42d7-a4d2-0940eefb43d3', 'believe it or not', 218040, 220690 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'believe it or not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is surprising but true' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2b50acc3-368f-42d7-a4d2-0940eefb43d3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2b50acc3-368f-42d7-a4d2-0940eefb43d3' AND o.start_ms = 218040);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'bet you', 'bet you', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'bet you');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'bet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I am sure that you…', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'bet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I am sure that you…');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'bet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am sure that you…' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi cá là bạn…', 'tôi cá là bạn…', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'bet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am sure that you…' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'ee8c05e0-0809-400c-9017-78472619f2b3', 'bet you', 73350, 77579 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'bet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am sure that you…' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ee8c05e0-0809-400c-9017-78472619f2b3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'ee8c05e0-0809-400c-9017-78472619f2b3' AND o.start_ms = 73350);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'big deal', 'big deal', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'big deal');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'big deal' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'why does it matter so much', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'big deal' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'why does it matter so much');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'big deal' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why does it matter so much' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thì có gì to tát đâu', 'thì có gì to tát đâu', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'big deal' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why does it matter so much' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715', 'big deal', 19171, 20927 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'big deal' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why does it matter so much' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715' AND o.start_ms = 19171);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'can''t believe', 'can''t believe', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'can''t believe');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'can''t believe' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I am very surprised that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'can''t believe' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I am very surprised that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t believe' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am very surprised that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không thể tin được là', 'không thể tin được là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t believe' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am very surprised that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6', 'can''t believe', 12400, 15000 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t believe' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am very surprised that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6' AND o.start_ms = 12400);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'can''t wait', 'can''t wait', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'can''t wait');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'can''t wait' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to be very excited for something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'can''t wait' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to be very excited for something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t wait' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to be very excited for something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nóng lòng, mong quá', 'nóng lòng, mong quá', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t wait' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to be very excited for something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '40df2e9b-f62b-4781-b0ae-c47bce77da04', 'can''t wait', 55523, 60070 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'can''t wait' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to be very excited for something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '40df2e9b-f62b-4781-b0ae-c47bce77da04')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '40df2e9b-f62b-4781-b0ae-c47bce77da04' AND o.start_ms = 55523);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'check it out', 'check it out', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'check it out');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'check it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'take a look at it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'check it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'take a look at it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'take a look at it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xem thử đi', 'xem thử đi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'take a look at it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1268b5c0-e752-4f47-b7ca-9e516f89b0ca', 'check it out', 382910, 384810 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'take a look at it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1268b5c0-e752-4f47-b7ca-9e516f89b0ca')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1268b5c0-e752-4f47-b7ca-9e516f89b0ca' AND o.start_ms = 382910);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'check this out', 'check this out', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'check this out');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'check this out' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'look at this', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'check this out' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'look at this');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check this out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at this' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xem cái này nè', 'xem cái này nè', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check this out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at this' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'be3b8bee-e7c9-4609-a3bc-7e3655de25f6', 'check this out', 51660, 53460 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'check this out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at this' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'be3b8bee-e7c9-4609-a3bc-7e3655de25f6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'be3b8bee-e7c9-4609-a3bc-7e3655de25f6' AND o.start_ms = 51660);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'cut it out', 'cut it out', 'chunk', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'cut it out');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'cut it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'stop doing that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'cut it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'stop doing that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'cut it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop doing that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thôi đi, đừng làm vậy', 'thôi đi, đừng làm vậy', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'cut it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop doing that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '7730443d-cfe1-44f8-b4bb-ed1422ae252d', 'cut it out', 34399, 35840 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'cut it out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop doing that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '7730443d-cfe1-44f8-b4bb-ed1422ae252d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '7730443d-cfe1-44f8-b4bb-ed1422ae252d' AND o.start_ms = 34399);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'definitely not', 'definitely not', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'definitely not');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'definitely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'certainly not', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'definitely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'certainly not');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'definitely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chắc chắn không phải', 'chắc chắn không phải', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'definitely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2393c35a-4cfc-4408-82c2-0a138168b4b0', 'definitely not', 220300, 222190 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'definitely not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly not' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2393c35a-4cfc-4408-82c2-0a138168b4b0')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2393c35a-4cfc-4408-82c2-0a138168b4b0' AND o.start_ms = 220300);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'do you mind', 'do you mind', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'do you mind');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'do you mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'does it bother you?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'do you mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'does it bother you?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'do you mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'does it bother you?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bạn có phiền không?', 'bạn có phiền không?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'do you mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'does it bother you?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'aa761743-b6f0-4880-8a80-60092babd9f7', 'Do you mind', 209280, 210480 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'do you mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'does it bother you?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'aa761743-b6f0-4880-8a80-60092babd9f7')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'aa761743-b6f0-4880-8a80-60092babd9f7' AND o.start_ms = 209280);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'doesn''t matter', 'doesn''t matter', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'doesn''t matter');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'doesn''t matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is not important', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'doesn''t matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is not important');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'doesn''t matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is not important' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không quan trọng', 'không quan trọng', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'doesn''t matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is not important' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '608a6e2d-120d-4f4e-a693-6262b045a7a3', 'Doesn''t matter', 269160, 270260 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'doesn''t matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is not important' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '608a6e2d-120d-4f4e-a693-6262b045a7a3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '608a6e2d-120d-4f4e-a693-6262b045a7a3' AND o.start_ms = 269160);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'don''t get me wrong', 'don''t get me wrong', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'don''t get me wrong');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'don''t get me wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'do not think I mean the wrong thing', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'don''t get me wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'do not think I mean the wrong thing');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t get me wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not think I mean the wrong thing' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đừng hiểu lầm nha', 'đừng hiểu lầm nha', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t get me wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not think I mean the wrong thing' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c', 'Don''t get me wrong', 187006, 189404 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t get me wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not think I mean the wrong thing' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c' AND o.start_ms = 187006);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'don''t worry', 'don''t worry', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'don''t worry');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'don''t worry' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'do not be worried', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'don''t worry' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'do not be worried');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t worry' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not be worried' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đừng lo', 'đừng lo', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t worry' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not be worried' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0d9def83-4410-457c-8a81-89e81386ec89', 'don''t worry', 356600, 362129 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'don''t worry' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do not be worried' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0d9def83-4410-457c-8a81-89e81386ec89')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0d9def83-4410-457c-8a81-89e81386ec89' AND o.start_ms = 356600);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'excuse me', 'excuse me', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'excuse me');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'excuse me' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said politely to get attention', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'excuse me' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said politely to get attention');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'excuse me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said politely to get attention' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xin lỗi, cho hỏi', 'xin lỗi, cho hỏi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'excuse me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said politely to get attention' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0280c3af-6ac5-44f2-96fe-ba07de72af75', 'Excuse me', 82117, 84160 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'excuse me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said politely to get attention' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0280c3af-6ac5-44f2-96fe-ba07de72af75')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0280c3af-6ac5-44f2-96fe-ba07de72af75' AND o.start_ms = 82117);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fair enough', 'fair enough', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fair enough');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'fair enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I agree, that is reasonable', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'fair enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I agree, that is reasonable');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'fair enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, that is reasonable' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ừ, cũng đúng', 'ừ, cũng đúng', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'fair enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, that is reasonable' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'a3a2c9c1-d801-4a62-a1c9-0d2f0a16e73a', 'Fair enough', 308990, 309902 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'fair enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, that is reasonable' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a3a2c9c1-d801-4a62-a1c9-0d2f0a16e73a')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'a3a2c9c1-d801-4a62-a1c9-0d2f0a16e73a' AND o.start_ms = 308990);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'for a second', 'for a second', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'for a second');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'for a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'for a very short time', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'for a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'for a very short time');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'for a very short time' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'một lát, một chút', 'một lát, một chút', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'for a very short time' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce', 'for a second', 13650, 18060 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'for a very short time' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce' AND o.start_ms = 13650);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'for sure', 'for sure', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'for sure');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'for sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'certainly', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'for sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'certainly');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chắc chắn, biết rõ', 'chắc chắn, biết rõ', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '6ecf2a93-e820-4244-88bd-14f7b2020b54', 'for sure', 217437, 219548 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'certainly' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '6ecf2a93-e820-4244-88bd-14f7b2020b54')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '6ecf2a93-e820-4244-88bd-14f7b2020b54' AND o.start_ms = 217437);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'go for it', 'go for it', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'go for it');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'go for it' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'go on and try it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'go for it' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'go on and try it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'go for it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'go on and try it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm tới đi', 'làm tới đi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'go for it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'go on and try it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1d065ad0-b695-49c2-a47c-5eeb7982cd88', 'go for it', 150852, 152338 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'go for it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'go on and try it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d065ad0-b695-49c2-a47c-5eeb7982cd88')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1d065ad0-b695-49c2-a47c-5eeb7982cd88' AND o.start_ms = 150852);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'good job', 'good job', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'good job');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'good job' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to do something well', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'good job' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to do something well');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'good job' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to do something well' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm tốt lắm', 'làm tốt lắm', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'good job' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to do something well' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'c4fb5433-5b1b-4fc7-b653-ad904afc269b', 'good job', 17580, 20280 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'good job' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to do something well' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c4fb5433-5b1b-4fc7-b653-ad904afc269b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'c4fb5433-5b1b-4fc7-b653-ad904afc269b' AND o.start_ms = 17580);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'guess what', 'guess what', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'guess what');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'guess what' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used before surprising news', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'guess what' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used before surprising news');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'guess what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before surprising news' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đoán xem', 'đoán xem', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'guess what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before surprising news' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2066f0ff-5f3d-4563-998a-676176983548', 'guess what', 241220, 244990 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'guess what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before surprising news' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2066f0ff-5f3d-4563-998a-676176983548')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2066f0ff-5f3d-4563-998a-676176983548' AND o.start_ms = 241220);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'have a look', 'have a look', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'have a look');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'have a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'let us look at it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'have a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'let us look at it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'have a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let us look at it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xem thử nào', 'xem thử nào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'have a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let us look at it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e7f0a967-0da2-47b9-94fe-95ba2a102372', 'have a look', 272650, 275560 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'have a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let us look at it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e7f0a967-0da2-47b9-94fe-95ba2a102372')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e7f0a967-0da2-47b9-94fe-95ba2a102372' AND o.start_ms = 272650);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'here you go', 'here you go', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'here you go');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'here you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when giving something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'here you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when giving something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when giving something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'của bạn đây', 'của bạn đây', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when giving something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '608a6e2d-120d-4f4e-a693-6262b045a7a3', 'Here you go', 423450, 424950 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when giving something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '608a6e2d-120d-4f4e-a693-6262b045a7a3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '608a6e2d-120d-4f4e-a693-6262b045a7a3' AND o.start_ms = 423450);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'here''s the thing', 'here''s the thing', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'here''s the thing');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'here''s the thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used before the important point', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'here''s the thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used before the important point');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here''s the thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before the important point' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhưng vấn đề là', 'nhưng vấn đề là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here''s the thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before the important point' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc', 'here''s the thing', 278760, 282180 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'here''s the thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before the important point' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc' AND o.start_ms = 278760);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'how about', 'how about', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'how about');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'how about' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to suggest something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'how about' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to suggest something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how about' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'còn… thì sao?', 'còn… thì sao?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how about' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '995d37c5-461a-473a-9fbe-cccc52593c05', 'how about', 360390, 363690 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how about' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '995d37c5-461a-473a-9fbe-cccc52593c05')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '995d37c5-461a-473a-9fbe-cccc52593c05' AND o.start_ms = 360390);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'how are you doing', 'how are you doing', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'how are you doing');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'how are you doing' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a friendly greeting', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'how are you doing' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a friendly greeting');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how are you doing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dạo này sao rồi?', 'dạo này sao rồi?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how are you doing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '608a6e2d-120d-4f4e-a693-6262b045a7a3', 'how are you doing', 2626, 4380 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how are you doing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '608a6e2d-120d-4f4e-a693-6262b045a7a3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '608a6e2d-120d-4f4e-a693-6262b045a7a3' AND o.start_ms = 2626);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'how come', 'how come', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'how come');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'how come' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'why?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'how come' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'why?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how come' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sao lại…?', 'sao lại…?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how come' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6', 'how come', 81200, 83200 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how come' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'bcf08a42-d6eb-4b3e-ab4e-29573d3b3da6' AND o.start_ms = 81200);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'how''s it going', 'how''s it going', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'how''s it going');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'how''s it going' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a friendly greeting', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'how''s it going' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a friendly greeting');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how''s it going' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khoẻ không, sao rồi?', 'khoẻ không, sao rồi?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how''s it going' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e620a13f-daf9-48bc-8b55-d61b9bb376eb', 'how''s it going', 66810, 68930 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'how''s it going' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a friendly greeting' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e620a13f-daf9-48bc-8b55-d61b9bb376eb')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e620a13f-daf9-48bc-8b55-d61b9bb376eb' AND o.start_ms = 66810);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i bet', 'i bet', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i bet');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I am almost sure', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I am almost sure');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am almost sure' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi cá là', 'tôi cá là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am almost sure' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '580141fc-a8ec-47a5-80c1-35d713eff541', 'I bet', 185370, 188692 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am almost sure' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '580141fc-a8ec-47a5-80c1-35d713eff541')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '580141fc-a8ec-47a5-80c1-35d713eff541' AND o.start_ms = 185370);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i don''t know', 'i don''t know', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i don''t know');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i don''t know' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I have no information', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i don''t know' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I have no information');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i don''t know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I have no information' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi không biết', 'tôi không biết', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i don''t know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I have no information' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '40df2e9b-f62b-4781-b0ae-c47bce77da04', 'I don''t know', 293290, 296017 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i don''t know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I have no information' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '40df2e9b-f62b-4781-b0ae-c47bce77da04')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '40df2e9b-f62b-4781-b0ae-c47bce77da04' AND o.start_ms = 293290);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i dunno', 'i dunno', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i dunno');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i dunno' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a quick way to say "I don''t know"', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i dunno' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a quick way to say "I don''t know"');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i dunno' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a quick way to say "I don''t know"' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi cũng không biết nữa', 'tôi cũng không biết nữa', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i dunno' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a quick way to say "I don''t know"' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e620a13f-daf9-48bc-8b55-d61b9bb376eb', 'I dunno', 172010, 178010 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i dunno' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a quick way to say "I don''t know"' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e620a13f-daf9-48bc-8b55-d61b9bb376eb')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e620a13f-daf9-48bc-8b55-d61b9bb376eb' AND o.start_ms = 172010);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i guess', 'i guess', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i guess');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i guess' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I think, but I am not sure', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i guess' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I think, but I am not sure');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i guess' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think, but I am not sure' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chắc là, có lẽ', 'chắc là, có lẽ', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i guess' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think, but I am not sure' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a2457b5-d321-47dc-8398-3096d9f9f04a', 'I guess', 169776, 173674 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i guess' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think, but I am not sure' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a2457b5-d321-47dc-8398-3096d9f9f04a')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a2457b5-d321-47dc-8398-3096d9f9f04a' AND o.start_ms = 169776);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i made it', 'i made it', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i made it');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i made it' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I managed to arrive or succeed', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i made it' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I managed to arrive or succeed');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i made it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I managed to arrive or succeed' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vừa kịp lúc, làm được rồi', 'vừa kịp lúc, làm được rồi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i made it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I managed to arrive or succeed' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'I made it', 146170, 150490 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i made it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I managed to arrive or succeed' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41681fc6-bcc2-4af6-b62e-708f40d1d391' AND o.start_ms = 146170);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i mean', 'i mean', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i mean');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to explain what you said', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to explain what you said');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to explain what you said' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ý tôi là', 'ý tôi là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to explain what you said' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5707d426-c6c7-4124-a51f-50edf5f5b20b', 'I mean', 142858, 144394 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to explain what you said' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5707d426-c6c7-4124-a51f-50edf5f5b20b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5707d426-c6c7-4124-a51f-50edf5f5b20b' AND o.start_ms = 142858);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i suppose', 'i suppose', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i suppose');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i suppose' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I think it is likely', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i suppose' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I think it is likely');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i suppose' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think it is likely' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi cho là', 'tôi cho là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i suppose' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think it is likely' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd5c9224a-c033-4bab-8eed-a75daad50d8e', 'I suppose', 464927, 468180 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i suppose' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I think it is likely' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e' AND o.start_ms = 464927);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i think so', 'i think so', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i think so');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i think so' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I agree, probably', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i think so' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I agree, probably');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i think so' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, probably' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi cũng nghĩ vậy', 'tôi cũng nghĩ vậy', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i think so' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, probably' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'bba47ce3-a08b-4138-9e88-bebc3f8075e1', 'I THINK SO', 296150, 297250 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i think so' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I agree, probably' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1' AND o.start_ms = 296150);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''d rather', 'i''d rather', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''d rather');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''d rather' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I would prefer to', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''d rather' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I would prefer to');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''d rather' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I would prefer to' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi thà, tôi muốn… hơn', 'tôi thà, tôi muốn… hơn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''d rather' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I would prefer to' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9', 'I''d rather', 207394, 211539 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''d rather' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I would prefer to' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9' AND o.start_ms = 207394);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''m afraid', 'i''m afraid', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''m afraid');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''m afraid' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'sorry to say', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''m afraid' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'sorry to say');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m afraid' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'sorry to say' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tiếc là, e là', 'tiếc là, e là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m afraid' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'sorry to say' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e2559283-3e7e-4bdd-9e9c-7596f428d308', 'I’m afraid', 305070, 306450 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m afraid' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'sorry to say' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e2559283-3e7e-4bdd-9e9c-7596f428d308')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e2559283-3e7e-4bdd-9e9c-7596f428d308' AND o.start_ms = 305070);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''m fine', 'i''m fine', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''m fine');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''m fine' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I am all right', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''m fine' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I am all right');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m fine' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am all right' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi không sao', 'tôi không sao', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m fine' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am all right' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3de426e5-fbce-438c-b5d5-58cdc74d83c1', 'I''m fine', 72250, 74800 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m fine' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I am all right' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3de426e5-fbce-438c-b5d5-58cdc74d83c1')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3de426e5-fbce-438c-b5d5-58cdc74d83c1' AND o.start_ms = 72250);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''m good', 'i''m good', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''m good');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''m good' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I do not need any more', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''m good' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I do not need any more');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not need any more' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thôi đủ rồi, không cần đâu', 'thôi đủ rồi, không cần đâu', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not need any more' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e497c2e2-ea3c-45e5-a809-a8c545483051', 'I''m good', 124810, 125830 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not need any more' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e497c2e2-ea3c-45e5-a809-a8c545483051')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e497c2e2-ea3c-45e5-a809-a8c545483051' AND o.start_ms = 124810);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''m not sure', 'i''m not sure', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''m not sure');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''m not sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I do not know for certain', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''m not sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I do not know for certain');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m not sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not know for certain' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tôi không chắc', 'tôi không chắc', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m not sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not know for certain' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce', 'I''m not sure', 94800, 96360 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m not sure' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I do not know for certain' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce' AND o.start_ms = 94800);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'i''m telling you', 'i''m telling you', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'i''m telling you');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'i''m telling you' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to stress that it is true', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'i''m telling you' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to stress that it is true');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m telling you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to stress that it is true' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thiệt đó, nói cho nghe', 'thiệt đó, nói cho nghe', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m telling you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to stress that it is true' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1d29c4be-a57c-44a9-b8b2-ace37b17767f', 'I''m telling you', 203524, 206656 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'i''m telling you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to stress that it is true' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d29c4be-a57c-44a9-b8b2-ace37b17767f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1d29c4be-a57c-44a9-b8b2-ace37b17767f' AND o.start_ms = 203524);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in my opinion', 'in my opinion', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in my opinion');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'in my opinion' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'this is what I think', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'in my opinion' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'this is what I think');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in my opinion' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'this is what I think' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'theo tôi thì', 'theo tôi thì', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in my opinion' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'this is what I think' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '118db41d-e657-4489-a641-ddd4e63c898b', 'in my opinion', 151280, 155480 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in my opinion' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'this is what I think' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '118db41d-e657-4489-a641-ddd4e63c898b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '118db41d-e657-4489-a641-ddd4e63c898b' AND o.start_ms = 151280);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'it depends', 'it depends', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'it depends');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'it depends' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the answer changes with', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'it depends' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the answer changes with');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it depends' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the answer changes with' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'còn tuỳ vào', 'còn tuỳ vào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it depends' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the answer changes with' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '9ba0019b-1061-4a9c-9db5-6e220edcbd07', 'It depends', 538892, 542326 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it depends' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the answer changes with' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07' AND o.start_ms = 538892);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'it''s up to you', 'it''s up to you', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'it''s up to you');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'it''s up to you' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you can decide', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'it''s up to you' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you can decide');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it''s up to you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can decide' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tuỳ bạn', 'tuỳ bạn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it''s up to you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can decide' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'It''s up to you', 543834, 544558 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'it''s up to you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can decide' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2cd58582-7663-4312-ab4d-fbf712d9911f' AND o.start_ms = 543834);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'just kidding', 'just kidding', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'just kidding');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'just kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I was only joking', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'just kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I was only joking');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I was only joking' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đùa thôi', 'đùa thôi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I was only joking' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '63179519-522e-487a-b5f2-b906aa914c60', 'Just kidding', 311093, 312228 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I was only joking' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '63179519-522e-487a-b5f2-b906aa914c60')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '63179519-522e-487a-b5f2-b906aa914c60' AND o.start_ms = 311093);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'just like', 'just like', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'just like');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'just like' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'in the same way as', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'just like' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'in the same way as');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'in the same way as' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'y như, giống hệt', 'y như, giống hệt', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'in the same way as' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '9553073a-524d-4325-9722-f786464465d4', 'just like', 194547, 200393 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'in the same way as' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '9553073a-524d-4325-9722-f786464465d4')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '9553073a-524d-4325-9722-f786464465d4' AND o.start_ms = 194547);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'just saying', 'just saying', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'just saying');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'just saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'all I mean is', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'just saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'all I mean is');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'all I mean is' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ý tôi chỉ là', 'ý tôi chỉ là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'all I mean is' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'just saying', 559339, 562506 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'just saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'all I mean is' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41681fc6-bcc2-4af6-b62e-708f40d1d391' AND o.start_ms = 559339);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'kind of', 'kind of', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'kind of');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'kind of' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a little, in a way', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'kind of' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a little, in a way');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a little, in a way' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'kiểu như, hơi hơi', 'kiểu như, hơi hơi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a little, in a way' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9', 'kind of', 214590, 216493 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a little, in a way' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9' AND o.start_ms = 214590);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'kind of like', 'kind of like', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'kind of like');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'kind of like' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'similar to', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'kind of like' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'similar to');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'similar to' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giống như là', 'giống như là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'similar to' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc', 'Kind of like', 126600, 131640 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'kind of like' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'similar to' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc' AND o.start_ms = 126600);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'know what i''m saying', 'know what i''m saying', 'chunk', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'know what i''m saying');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'know what i''m saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'do you understand me?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'know what i''m saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'do you understand me?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'know what i''m saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do you understand me?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hiểu ý tui không', 'hiểu ý tui không', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'know what i''m saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do you understand me?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'c7df83e0-0514-423a-8aef-213c07f30a6b', 'know what I''m saying', 29960, 33043 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'know what i''m saying' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'do you understand me?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c7df83e0-0514-423a-8aef-213c07f30a6b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'c7df83e0-0514-423a-8aef-213c07f30a6b' AND o.start_ms = 29960);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let me know', 'let me know', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let me know');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'let me know' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'tell me', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'let me know' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'tell me');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'tell me' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nói cho tôi biết nhé', 'nói cho tôi biết nhé', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'tell me' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a04718d-aca1-4f69-b103-e1a4ff4faebc', 'let me know', 616272, 619547 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me know' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'tell me' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a04718d-aca1-4f69-b103-e1a4ff4faebc')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a04718d-aca1-4f69-b103-e1a4ff4faebc' AND o.start_ms = 616272);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let me see', 'let me see', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let me see');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'let me see' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'let me check', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'let me see' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'let me check');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me check' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để tôi xem', 'để tôi xem', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me check' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5707d426-c6c7-4124-a51f-50edf5f5b20b', 'let me see', 27143, 30179 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me check' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5707d426-c6c7-4124-a51f-50edf5f5b20b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5707d426-c6c7-4124-a51f-50edf5f5b20b' AND o.start_ms = 27143);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let me think', 'let me think', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let me think');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'let me think' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'give me time to think', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'let me think' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'give me time to think');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'give me time to think' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để tôi nghĩ đã', 'để tôi nghĩ đã', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'give me time to think' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0d9def83-4410-457c-8a81-89e81386ec89', 'Let me think', 16110, 17152 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let me think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'give me time to think' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0d9def83-4410-457c-8a81-89e81386ec89')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0d9def83-4410-457c-8a81-89e81386ec89' AND o.start_ms = 16110);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let''s go', 'let''s go', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let''s go');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'let''s go' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'we should leave now', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'let''s go' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'we should leave now');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'we should leave now' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đi thôi', 'đi thôi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'we should leave now' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6', 'let''s go', 343640, 346751 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'we should leave now' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6' AND o.start_ms = 343640);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let''s see', 'let''s see', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let''s see');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'let''s see' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to find out something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'let''s see' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to find out something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to find out something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xem nào', 'xem nào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to find out something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'bba47ce3-a08b-4138-9e88-bebc3f8075e1', 'LET''S SEE', 351783, 354616 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'let''s see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to find out something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1' AND o.start_ms = 351783);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look at that', 'look at that', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look at that');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'look at that' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to make someone look', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'look at that' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to make someone look');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look at that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to make someone look' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhìn kìa', 'nhìn kìa', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look at that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to make someone look' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '40df2e9b-f62b-4781-b0ae-c47bce77da04', 'Look at that', 364862, 368710 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look at that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to make someone look' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '40df2e9b-f62b-4781-b0ae-c47bce77da04')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '40df2e9b-f62b-4781-b0ae-c47bce77da04' AND o.start_ms = 364862);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look out', 'look out', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look out');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'look out' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to watch for something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'look out' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to watch for something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch for something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để ý, tìm xem', 'để ý, tìm xem', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch for something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '60e36928-e61e-4c2a-b4d8-203e99a29e0e', 'look out', 623680, 626529 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'look out' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch for something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '60e36928-e61e-4c2a-b4d8-203e99a29e0e')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '60e36928-e61e-4c2a-b4d8-203e99a29e0e' AND o.start_ms = 623680);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'might as well', 'might as well', 'chunk', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'might as well');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'might as well' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is almost the same as being', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'might as well' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is almost the same as being');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'might as well' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is almost the same as being' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'có khi cũng như', 'có khi cũng như', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'might as well' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is almost the same as being' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '7391102b-e3dc-4703-9c0d-f71b28c378f6', 'might as well', 240330, 245210 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'might as well' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is almost the same as being' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '7391102b-e3dc-4703-9c0d-f71b28c378f6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '7391102b-e3dc-4703-9c0d-f71b28c378f6' AND o.start_ms = 240330);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'my goodness', 'my goodness', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'my goodness');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'my goodness' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when surprised or worried', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'my goodness' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when surprised or worried');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'my goodness' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or worried' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trời đất ơi', 'trời đất ơi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'my goodness' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or worried' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '14ede422-4c4a-4997-b158-ec6d1d89c797', 'my goodness', 149948, 154009 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'my goodness' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or worried' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '14ede422-4c4a-4997-b158-ec6d1d89c797')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '14ede422-4c4a-4997-b158-ec6d1d89c797' AND o.start_ms = 149948);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'never mind', 'never mind', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'never mind');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'never mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'forget it, it is not important', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'never mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'forget it, it is not important');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'never mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'forget it, it is not important' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thôi bỏ đi', 'thôi bỏ đi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'never mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'forget it, it is not important' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'never mind', 409526, 411795 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'never mind' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'forget it, it is not important' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97' AND o.start_ms = 409526);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'nice to meet you', 'nice to meet you', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'nice to meet you');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'nice to meet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when meeting someone new', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'nice to meet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when meeting someone new');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'nice to meet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when meeting someone new' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'rất vui được gặp bạn', 'rất vui được gặp bạn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'nice to meet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when meeting someone new' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '63179519-522e-487a-b5f2-b906aa914c60', 'Nice to meet you', 154881, 155605 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'nice to meet you' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when meeting someone new' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '63179519-522e-487a-b5f2-b906aa914c60')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '63179519-522e-487a-b5f2-b906aa914c60' AND o.start_ms = 154881);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no doubt', 'no doubt', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no doubt');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'no doubt' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is certainly true', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'no doubt' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is certainly true');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no doubt' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is certainly true' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chắc chắn rồi, khỏi bàn', 'chắc chắn rồi, khỏi bàn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no doubt' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is certainly true' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3de426e5-fbce-438c-b5d5-58cdc74d83c1', 'no doubt', 166630, 168600 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no doubt' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is certainly true' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3de426e5-fbce-438c-b5d5-58cdc74d83c1')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3de426e5-fbce-438c-b5d5-58cdc74d83c1' AND o.start_ms = 166630);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no idea', 'no idea', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no idea');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'no idea' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to not know at all', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'no idea' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to not know at all');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no idea' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not know at all' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không biết gì hết', 'không biết gì hết', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no idea' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not know at all' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '349ff75f-3bd6-4fb8-8b44-b23a37b789b3', 'no idea', 94370, 98600 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no idea' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not know at all' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '349ff75f-3bd6-4fb8-8b44-b23a37b789b3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '349ff75f-3bd6-4fb8-8b44-b23a37b789b3' AND o.start_ms = 94370);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no problem', 'no problem', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no problem');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'no problem' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'yes, that is easy to do', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'no problem' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'yes, that is easy to do');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no problem' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, that is easy to do' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không có gì, được thôi', 'không có gì, được thôi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no problem' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, that is easy to do' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'cc85d6cd-f9fe-4621-a747-4dc8936387f7', 'No problem', 78601, 80382 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no problem' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, that is easy to do' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'cc85d6cd-f9fe-4621-a747-4dc8936387f7')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'cc85d6cd-f9fe-4621-a747-4dc8936387f7' AND o.start_ms = 78601);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no way', 'no way', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no way');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'no way' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is impossible', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'no way' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is impossible');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no way' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is impossible' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không đời nào', 'không đời nào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no way' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is impossible' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'ed2c4d48-5525-4f1a-a187-0d34588b7f2e', 'no way', 65500, 68853 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'no way' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is impossible' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ed2c4d48-5525-4f1a-a187-0d34588b7f2e')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'ed2c4d48-5525-4f1a-a187-0d34588b7f2e' AND o.start_ms = 65500);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'not at all', 'not at all', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'not at all');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'not at all' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you are welcome, it was fine', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'not at all' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you are welcome, it was fine');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not at all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are welcome, it was fine' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không có gì đâu', 'không có gì đâu', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not at all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are welcome, it was fine' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'aa761743-b6f0-4880-8a80-60092babd9f7', 'not at all', 66560, 73159 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not at all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are welcome, it was fine' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'aa761743-b6f0-4880-8a80-60092babd9f7')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'aa761743-b6f0-4880-8a80-60092babd9f7' AND o.start_ms = 66560);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'not exactly', 'not exactly', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'not exactly');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'not exactly' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'not completely', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'not exactly' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'not completely');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not exactly' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not completely' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không hẳn là', 'không hẳn là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not exactly' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not completely' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a04718d-aca1-4f69-b103-e1a4ff4faebc', 'not exactly', 570658, 574944 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not exactly' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not completely' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a04718d-aca1-4f69-b103-e1a4ff4faebc')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a04718d-aca1-4f69-b103-e1a4ff4faebc' AND o.start_ms = 570658);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'not necessarily', 'not necessarily', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'not necessarily');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'not necessarily' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'not always', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'not necessarily' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'not always');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not necessarily' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not always' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không nhất thiết', 'không nhất thiết', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not necessarily' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not always' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '9ba0019b-1061-4a9c-9db5-6e220edcbd07', 'Not necessarily', 507227, 510901 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not necessarily' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not always' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07' AND o.start_ms = 507227);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'not really', 'not really', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'not really');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'not really' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'not very much', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'not really' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'not very much');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not really' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not very much' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không hẳn', 'không hẳn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not really' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not very much' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2eba00c2-e575-4c6d-aa20-af67ddad6da9', 'not really', 101322, 104375 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not really' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not very much' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9' AND o.start_ms = 101322);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'not yet', 'not yet', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'not yet');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'not yet' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'not until now, but maybe later', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'not yet' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'not until now, but maybe later');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not yet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not until now, but maybe later' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chưa', 'chưa', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not yet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not until now, but maybe later' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'ff6708e3-1e91-43e9-b0d2-30769af81a0b', 'Not yet', 349820, 353220 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'not yet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not until now, but maybe later' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ff6708e3-1e91-43e9-b0d2-30769af81a0b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'ff6708e3-1e91-43e9-b0d2-30769af81a0b' AND o.start_ms = 349820);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'of course', 'of course', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'of course');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'of course' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'yes, certainly', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'of course' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'yes, certainly');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'of course' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, certainly' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tất nhiên rồi', 'tất nhiên rồi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'of course' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, certainly' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'of course', 351135, 353037 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'of course' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, certainly' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97' AND o.start_ms = 351135);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'oh my god', 'oh my god', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'oh my god');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'oh my god' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when surprised or excited', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'oh my god' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when surprised or excited');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my god' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trời ơi', 'trời ơi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my god' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '40df2e9b-f62b-4781-b0ae-c47bce77da04', 'Oh my god', 207330, 211080 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my god' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '40df2e9b-f62b-4781-b0ae-c47bce77da04')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '40df2e9b-f62b-4781-b0ae-c47bce77da04' AND o.start_ms = 207330);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'oh my gosh', 'oh my gosh', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'oh my gosh');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'oh my gosh' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when surprised or excited', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'oh my gosh' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when surprised or excited');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my gosh' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trời ơi', 'trời ơi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my gosh' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3db6d11a-45ec-4c7f-828e-ec5581934049', 'Oh my gosh', 40300, 42740 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'oh my gosh' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when surprised or excited' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3db6d11a-45ec-4c7f-828e-ec5581934049')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3db6d11a-45ec-4c7f-828e-ec5581934049' AND o.start_ms = 40300);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'one second', 'one second', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'one second');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'one second' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'wait a moment', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'one second' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'wait a moment');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'one second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'wait a moment' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chờ một giây', 'chờ một giây', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'one second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'wait a moment' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0280c3af-6ac5-44f2-96fe-ba07de72af75', 'one second', 14673, 16200 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'one second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'wait a moment' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0280c3af-6ac5-44f2-96fe-ba07de72af75')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0280c3af-6ac5-44f2-96fe-ba07de72af75' AND o.start_ms = 14673);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'or something', 'or something', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'or something');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'or something' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'or a similar thing', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'or something' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'or a similar thing');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or something' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or a similar thing' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hay gì đó', 'hay gì đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or something' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or a similar thing' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2066f0ff-5f3d-4563-998a-676176983548', 'or something', 202130, 205740 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or something' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or a similar thing' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2066f0ff-5f3d-4563-998a-676176983548')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2066f0ff-5f3d-4563-998a-676176983548' AND o.start_ms = 202130);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'or whatever', 'or whatever', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'or whatever');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'or whatever' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'or anything like that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'or whatever' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'or anything like that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or whatever' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or anything like that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hay gì cũng được', 'hay gì cũng được', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or whatever' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or anything like that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd1812c45-1ed1-477b-b3c6-e4d1f835061b', 'or whatever', 41332, 43936 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'or whatever' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'or anything like that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b' AND o.start_ms = 41332);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'out of time', 'out of time', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'out of time');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'out of time' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'there is no time left', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'out of time' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'there is no time left');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of time' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is no time left' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hết giờ', 'hết giờ', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of time' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is no time left' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '88e1c40b-926c-492b-a141-169d96a45376', 'OUT OF TIME', 233083, 234416 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of time' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is no time left' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '88e1c40b-926c-492b-a141-169d96a45376')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '88e1c40b-926c-492b-a141-169d96a45376' AND o.start_ms = 233083);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'see ya', 'see ya', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'see ya');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'see ya' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'goodbye for now', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'see ya' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'goodbye for now');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see ya' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'gặp lại sau nha', 'gặp lại sau nha', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see ya' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1381bc9f-152d-4f8d-9f6f-88cb6138a735', 'see ya', 357330, 359490 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see ya' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1381bc9f-152d-4f8d-9f6f-88cb6138a735')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1381bc9f-152d-4f8d-9f6f-88cb6138a735' AND o.start_ms = 357330);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'see you later', 'see you later', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'see you later');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'see you later' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'goodbye for now', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'see you later' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'goodbye for now');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see you later' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hẹn gặp lại', 'hẹn gặp lại', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see you later' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd1812c45-1ed1-477b-b3c6-e4d1f835061b', 'See you later', 408889, 410158 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'see you later' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'goodbye for now' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b' AND o.start_ms = 408889);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'something like that', 'something like that', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'something like that');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'something like that' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'something similar to that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'something like that' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'something similar to that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'something like that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'something similar to that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đại loại vậy', 'đại loại vậy', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'something like that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'something similar to that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '453b534c-1b20-407b-835b-1d5d1f998841', 'something like that', 351801, 354304 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'something like that' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'something similar to that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '453b534c-1b20-407b-835b-1d5d1f998841')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '453b534c-1b20-407b-835b-1d5d1f998841' AND o.start_ms = 351801);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sort of', 'sort of', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sort of');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'sort of' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a kind of', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'sort of' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a kind of');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sort of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a kind of' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'một kiểu, đại loại là', 'một kiểu, đại loại là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sort of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a kind of' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b', 'sort of', 171230, 177050 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sort of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a kind of' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b' AND o.start_ms = 171230);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sounds good', 'sounds good', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sounds good');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'sounds good' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'I like that idea', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'sounds good' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'I like that idea');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I like that idea' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nghe hay đó', 'nghe hay đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I like that idea' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'acd1b616-0b66-4f24-80cf-04b10c88e52b', 'sounds good', 117280, 118700 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds good' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'I like that idea' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'acd1b616-0b66-4f24-80cf-04b10c88e52b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'acd1b616-0b66-4f24-80cf-04b10c88e52b' AND o.start_ms = 117280);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sounds great', 'sounds great', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sounds great');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'sounds great' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'that seems very good', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'sounds great' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'that seems very good');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds great' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that seems very good' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nghe tuyệt đó', 'nghe tuyệt đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds great' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that seems very good' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '34309a6c-a2e0-424e-84f4-9b7f866ec379', 'sounds great', 380950, 383411 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sounds great' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that seems very good' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '34309a6c-a2e0-424e-84f4-9b7f866ec379')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '34309a6c-a2e0-424e-84f4-9b7f866ec379' AND o.start_ms = 380950);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'speaking of', 'speaking of', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'speaking of');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'speaking of' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'on the subject just mentioned', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'speaking of' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'on the subject just mentioned');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'speaking of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'on the subject just mentioned' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhắc mới nhớ, nói tới đó', 'nhắc mới nhớ, nói tới đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'speaking of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'on the subject just mentioned' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5e28580f-02cd-4270-98fd-7f55f69c6a70', 'Speaking of', 292837, 297390 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'speaking of' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'on the subject just mentioned' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5e28580f-02cd-4270-98fd-7f55f69c6a70')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5e28580f-02cd-4270-98fd-7f55f69c6a70' AND o.start_ms = 292837);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take a look', 'take a look', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take a look');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'take a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'look at it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'take a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'look at it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhìn thử đi', 'nhìn thử đi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'c4fb5433-5b1b-4fc7-b653-ad904afc269b', 'take a look', 211090, 213360 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take a look' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'look at it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c4fb5433-5b1b-4fc7-b653-ad904afc269b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'c4fb5433-5b1b-4fc7-b653-ad904afc269b' AND o.start_ms = 211090);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take care', 'take care', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take care');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'take care' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to look after', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'take care' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to look after');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take care' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to look after' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chăm sóc, giữ gìn', 'chăm sóc, giữ gìn', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take care' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to look after' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce', 'take care', 374220, 378330 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take care' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to look after' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce' AND o.start_ms = 374220);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'tell you what', 'tell you what', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'tell you what');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'tell you what' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'let me tell you something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'tell you what' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'let me tell you something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'tell you what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me tell you something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để tôi nói cho nghe', 'để tôi nói cho nghe', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'tell you what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me tell you something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'fe99cd21-5295-4867-a3d2-fff5f306707d', 'tell you what', 165519, 168720 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'tell you what' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'let me tell you something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe99cd21-5295-4867-a3d2-fff5f306707d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'fe99cd21-5295-4867-a3d2-fff5f306707d' AND o.start_ms = 165519);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that makes sense', 'that makes sense', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that makes sense');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that makes sense' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'that is easy to understand and reasonable', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that makes sense' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'that is easy to understand and reasonable');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that makes sense' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is easy to understand and reasonable' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cũng hợp lý', 'cũng hợp lý', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that makes sense' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is easy to understand and reasonable' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2eba00c2-e575-4c6d-aa20-af67ddad6da9', 'that makes sense', 193188, 194850 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that makes sense' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is easy to understand and reasonable' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9' AND o.start_ms = 193188);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that sort of thing', 'that sort of thing', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that sort of thing');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that sort of thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'things like that', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that sort of thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'things like that');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that sort of thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'things like that' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mấy thứ kiểu đó', 'mấy thứ kiểu đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that sort of thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'things like that' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'c7df83e0-0514-423a-8aef-213c07f30a6b', 'that sort of thing', 396920, 399110 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that sort of thing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'things like that' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c7df83e0-0514-423a-8aef-213c07f30a6b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'c7df83e0-0514-423a-8aef-213c07f30a6b' AND o.start_ms = 396920);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s all', 'that''s all', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s all');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s all' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'there is nothing more', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s all' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'there is nothing more');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is nothing more' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hết rồi đó', 'hết rồi đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is nothing more' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce', 'That''s all', 381594, 383640 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s all' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'there is nothing more' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce' AND o.start_ms = 381594);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s enough', 'that''s enough', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s enough');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'stop now', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'stop now');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop now' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đủ rồi', 'đủ rồi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop now' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '63179519-522e-487a-b5f2-b906aa914c60', 'that''s enough', 119702, 120961 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s enough' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop now' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '63179519-522e-487a-b5f2-b906aa914c60')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '63179519-522e-487a-b5f2-b906aa914c60' AND o.start_ms = 119702);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s it', 'that''s it', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s it');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s it' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'that is the end', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s it' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'that is the end');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the end' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hết rồi, chỉ vậy thôi', 'hết rồi, chỉ vậy thôi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the end' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '350a4bc9-2fc3-4964-b5cd-c3df71b5a9ac', 'that''s it', 373490, 374810 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the end' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '350a4bc9-2fc3-4964-b5cd-c3df71b5a9ac')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '350a4bc9-2fc3-4964-b5cd-c3df71b5a9ac' AND o.start_ms = 373490);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s right', 'that''s right', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s right');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s right' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'that is correct', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s right' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'that is correct');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is correct' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đúng vậy', 'đúng vậy', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is correct' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'That''s right', 590050, 594250 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is correct' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41681fc6-bcc2-4af6-b62e-708f40d1d391' AND o.start_ms = 590050);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s the point', 'that''s the point', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s the point');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s the point' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'that is the purpose', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s the point' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'that is the purpose');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s the point' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the purpose' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thì chính là vậy đó', 'thì chính là vậy đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s the point' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the purpose' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '4c6661db-7725-4b5d-aae2-fddb357a7906', 'That''s the point', 504813, 506347 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s the point' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'that is the purpose' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '4c6661db-7725-4b5d-aae2-fddb357a7906')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '4c6661db-7725-4b5d-aae2-fddb357a7906' AND o.start_ms = 504813);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'that''s true', 'that''s true', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'that''s true');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'that''s true' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'it is correct', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'that''s true' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'it is correct');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s true' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is correct' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đúng, thật', 'đúng, thật', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s true' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is correct' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'that''s true', 2395, 4024 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'that''s true' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'it is correct' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2cd58582-7663-4312-ab4d-fbf712d9911f' AND o.start_ms = 2395);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'the point is', 'the point is', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'the point is');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'the point is' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'what matters is', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'the point is' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'what matters is');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the point is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what matters is' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ý chính là', 'ý chính là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the point is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what matters is' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3a2bd4e1-a06b-4492-96e4-28bb7b103493', 'The point is', 7210, 10610 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the point is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what matters is' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3a2bd4e1-a06b-4492-96e4-28bb7b103493')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3a2bd4e1-a06b-4492-96e4-28bb7b103493' AND o.start_ms = 7210);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'the thing is', 'the thing is', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'the thing is');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'the thing is' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the important fact is', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'the thing is' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the important fact is');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the thing is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the important fact is' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cái chính là', 'cái chính là', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the thing is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the important fact is' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2e492a73-e7b8-44c1-8389-f80cb44218fd', 'the thing is', 445095, 447433 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the thing is' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the important fact is' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2e492a73-e7b8-44c1-8389-f80cb44218fd')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2e492a73-e7b8-44c1-8389-f80cb44218fd' AND o.start_ms = 445095);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'there we go', 'there we go', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'there we go');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'there we go' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when something works or is ready', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'there we go' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when something works or is ready');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there we go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when something works or is ready' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'được rồi đó', 'được rồi đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there we go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when something works or is ready' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5707d426-c6c7-4124-a51f-50edf5f5b20b', 'There we go', 304153, 306288 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there we go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when something works or is ready' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5707d426-c6c7-4124-a51f-50edf5f5b20b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5707d426-c6c7-4124-a51f-50edf5f5b20b' AND o.start_ms = 304153);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'there you go', 'there you go', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'there you go');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'there you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'said when someone does it right', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'there you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'said when someone does it right');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when someone does it right' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vậy đó, được rồi đó', 'vậy đó, được rồi đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when someone does it right' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'bba47ce3-a08b-4138-9e88-bebc3f8075e1', 'THERE YOU GO', 288450, 289450 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'there you go' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'said when someone does it right' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'bba47ce3-a08b-4138-9e88-bebc3f8075e1' AND o.start_ms = 288450);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'to be honest', 'to be honest', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'to be honest');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'to be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'if I tell the truth', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'to be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'if I tell the truth');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'to be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I tell the truth' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thành thật mà nói', 'thành thật mà nói', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'to be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I tell the truth' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd1812c45-1ed1-477b-b3c6-e4d1f835061b', 'to be honest', 362486, 364710 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'to be honest' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'if I tell the truth' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b' AND o.start_ms = 362486);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'too bad', 'too bad', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'too bad');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'too bad' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'quite good', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'too bad' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'quite good');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'too bad' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'quite good' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không tệ lắm', 'không tệ lắm', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'too bad' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'quite good' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8', 'too bad', 295870, 298040 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'too bad' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'quite good' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8' AND o.start_ms = 295870);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'trust me', 'trust me', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'trust me');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'trust me' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you can believe me', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'trust me' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you can believe me');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'trust me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can believe me' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tin tôi đi', 'tin tôi đi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'trust me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can believe me' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41cb307e-e599-4d5d-b362-572b1179b7fe', 'trust me', 202686, 205448 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'trust me' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you can believe me' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41cb307e-e599-4d5d-b362-572b1179b7fe')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41cb307e-e599-4d5d-b362-572b1179b7fe' AND o.start_ms = 202686);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wait a minute', 'wait a minute', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wait a minute');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'wait a minute' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'stop a moment, I have a doubt', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'wait a minute' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'stop a moment, I have a doubt');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a minute' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment, I have a doubt' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khoan đã', 'khoan đã', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a minute' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment, I have a doubt' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'wait a minute', 532832, 534050 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a minute' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment, I have a doubt' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41681fc6-bcc2-4af6-b62e-708f40d1d391' AND o.start_ms = 532832);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wait a second', 'wait a second', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wait a second');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'wait a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'stop a moment and think', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'wait a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'stop a moment and think');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment and think' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chờ chút đã', 'chờ chút đã', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment and think' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '8bf77ca4-abc2-4eed-a367-814f5ad4cdd7', 'wait a second', 123080, 129090 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wait a second' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'stop a moment and think' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '8bf77ca4-abc2-4eed-a367-814f5ad4cdd7')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '8bf77ca4-abc2-4eed-a367-814f5ad4cdd7' AND o.start_ms = 123080);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'well done', 'well done', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'well done');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'well done' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you did very well', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'well done' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you did very well');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'well done' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you did very well' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giỏi lắm', 'giỏi lắm', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'well done' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you did very well' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8', 'Well done', 264470, 268345 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'well done' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you did very well' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e5e986c4-31cc-4de7-8cc6-7609eba5e7e8' AND o.start_ms = 264470);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what do you mean', 'what do you mean', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what do you mean');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what do you mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'please explain what you mean', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what do you mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'please explain what you mean');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'please explain what you mean' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ý bạn là sao?', 'ý bạn là sao?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'please explain what you mean' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '88e1c40b-926c-492b-a141-169d96a45376', 'WHAT DO YOU MEAN', 159316, 160983 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you mean' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'please explain what you mean' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '88e1c40b-926c-492b-a141-169d96a45376')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '88e1c40b-926c-492b-a141-169d96a45376' AND o.start_ms = 159316);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what do you think', 'what do you think', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what do you think');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what do you think' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'what is your opinion?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what do you think' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'what is your opinion?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is your opinion?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bạn nghĩ sao?', 'bạn nghĩ sao?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is your opinion?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '590aa056-a3d7-47b1-8361-4ee65b9463e5', 'What do you think', 311210, 314270 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what do you think' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is your opinion?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '590aa056-a3d7-47b1-8361-4ee65b9463e5')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '590aa056-a3d7-47b1-8361-4ee65b9463e5' AND o.start_ms = 311210);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what happened', 'what happened', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what happened');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what happened' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the thing that took place', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what happened' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the thing that took place');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what happened' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the thing that took place' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chuyện đã xảy ra', 'chuyện đã xảy ra', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what happened' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the thing that took place' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '14cce222-9d97-4c52-9468-68f4cc231b79', 'what happened', 536799, 540011 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what happened' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the thing that took place' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '14cce222-9d97-4c52-9468-68f4cc231b79')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '14cce222-9d97-4c52-9468-68f4cc231b79' AND o.start_ms = 536799);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what''s going on', 'what''s going on', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what''s going on');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what''s going on' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'what is happening', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what''s going on' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'what is happening');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s going on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is happening' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đang có chuyện gì', 'đang có chuyện gì', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s going on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is happening' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'c7f0711b-a077-49ac-9048-de00b2eb162c', 'what''s going on', 99480, 102963 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s going on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'what is happening' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c7f0711b-a077-49ac-9048-de00b2eb162c')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'c7f0711b-a077-49ac-9048-de00b2eb162c' AND o.start_ms = 99480);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what''s the matter', 'what''s the matter', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what''s the matter');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what''s the matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'why are you upset?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what''s the matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'why are you upset?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s the matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why are you upset?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'có chuyện gì vậy?', 'có chuyện gì vậy?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s the matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why are you upset?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0d9def83-4410-457c-8a81-89e81386ec89', 'What''s the matter', 349670, 351170 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s the matter' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why are you upset?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0d9def83-4410-457c-8a81-89e81386ec89')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0d9def83-4410-457c-8a81-89e81386ec89' AND o.start_ms = 349670);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what''s up', 'what''s up', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what''s up');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what''s up' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a casual greeting', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what''s up' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a casual greeting');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a casual greeting' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sao rồi, chào', 'sao rồi, chào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a casual greeting' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'what''s up', 139346, 140258 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a casual greeting' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2cd58582-7663-4312-ab4d-fbf712d9911f' AND o.start_ms = 139346);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'what''s wrong', 'what''s wrong', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'what''s wrong');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'what''s wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'why is it bad', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'what''s wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'why is it bad');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why is it bad' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'có gì sai đâu', 'có gì sai đâu', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why is it bad' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '7bcfb1f3-421f-4d73-9335-a95d4ee72cb4', 'What''s wrong', 8547, 11386 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'what''s wrong' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'why is it bad' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '7bcfb1f3-421f-4d73-9335-a95d4ee72cb4')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '7bcfb1f3-421f-4d73-9335-a95d4ee72cb4' AND o.start_ms = 8547);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'whatever you want', 'whatever you want', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'whatever you want');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'whatever you want' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'anything you like', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'whatever you want' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'anything you like');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'whatever you want' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'anything you like' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'gì cũng được, tuỳ thích', 'gì cũng được, tuỳ thích', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'whatever you want' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'anything you like' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '453b534c-1b20-407b-835b-1d5d1f998841', 'whatever you want', 23906, 29178 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'whatever you want' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'anything you like' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '453b534c-1b20-407b-835b-1d5d1f998841')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '453b534c-1b20-407b-835b-1d5d1f998841' AND o.start_ms = 23906);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'why not', 'why not', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'why not');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'why not' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used to suggest doing something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'why not' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used to suggest doing something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'why not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest doing something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sao không…?', 'sao không…?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'why not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest doing something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5aaa7c66-186d-4215-87af-6b8e8ce6d87d', 'why not', 200970, 204490 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'why not' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used to suggest doing something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5aaa7c66-186d-4215-87af-6b8e8ce6d87d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5aaa7c66-186d-4215-87af-6b8e8ce6d87d' AND o.start_ms = 200970);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you all right', 'you all right', 'chunk', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you all right');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you all right' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'are you OK?', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you all right' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'are you OK?');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you all right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you OK?' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bạn ổn không?', 'bạn ổn không?', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you all right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you OK?' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6', 'you all right', 38061, 40625 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you all right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'are you OK?' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3d5460fd-d189-4d0f-a5a6-2e07f12b71c6' AND o.start_ms = 38061);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you bet', 'you bet', 'chunk', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you bet');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'yes, of course', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'yes, of course');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, of course' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chắc chắn rồi', 'chắc chắn rồi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, of course' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'aa761743-b6f0-4880-8a80-60092babd9f7', 'You bet', 35600, 41879 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you bet' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'yes, of course' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'aa761743-b6f0-4880-8a80-60092babd9f7')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'aa761743-b6f0-4880-8a80-60092babd9f7' AND o.start_ms = 35600);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you name it', 'you name it', 'chunk', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you name it');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you name it' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'and anything else you can think of', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you name it' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'and anything else you can think of');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you name it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and anything else you can think of' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'gì cũng có', 'gì cũng có', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you name it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and anything else you can think of' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '537e0b85-7989-4056-aea6-b9dc145a1658', 'you name it', 20700, 25120 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you name it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'and anything else you can think of' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '537e0b85-7989-4056-aea6-b9dc145a1658')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '537e0b85-7989-4056-aea6-b9dc145a1658' AND o.start_ms = 20700);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you see', 'you see', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you see');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you see' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'used before explaining something', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you see' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'used before explaining something');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before explaining something' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'số là, bạn thấy đó', 'số là, bạn thấy đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before explaining something' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '0280c3af-6ac5-44f2-96fe-ba07de72af75', 'You see', 182020, 184930 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you see' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'used before explaining something' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '0280c3af-6ac5-44f2-96fe-ba07de72af75')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '0280c3af-6ac5-44f2-96fe-ba07de72af75' AND o.start_ms = 182020);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you''re kidding', 'you''re kidding', 'chunk', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you''re kidding');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you''re kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you cannot be serious', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you''re kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you cannot be serious');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you cannot be serious' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giỡn hoài', 'giỡn hoài', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you cannot be serious' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'You''re kidding', 19370, 20444 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re kidding' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you cannot be serious' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97' AND o.start_ms = 19370);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you''re right', 'you''re right', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you''re right');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you''re right' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'you are correct', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you''re right' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'you are correct');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are correct' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bạn nói đúng', 'bạn nói đúng', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are correct' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc', 'you''re right', 110871, 116370 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re right' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'you are correct' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc' AND o.start_ms = 110871);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'you''re welcome', 'you''re welcome', 'chunk', 'A1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'you''re welcome');
UPDATE lex_entries SET cefr = 'A1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'you''re welcome' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a reply to "thank you"', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'you''re welcome' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a reply to "thank you"');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re welcome' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a reply to "thank you"' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không có chi', 'không có chi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re welcome' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a reply to "thank you"' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '1d065ad0-b695-49c2-a47c-5eeb7982cd88', 'you''re welcome', 300310, 301750 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'you''re welcome' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a reply to "thank you"' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d065ad0-b695-49c2-a47c-5eeb7982cd88')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '1d065ad0-b695-49c2-a47c-5eeb7982cd88' AND o.start_ms = 300310);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'behind the scenes', 'behind the scenes', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'behind the scenes');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'behind the scenes' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'where the public does not see', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'behind the scenes' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'where the public does not see');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'behind the scenes' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'where the public does not see' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ở hậu trường', 'ở hậu trường', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'behind the scenes' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'where the public does not see' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715', 'behind the scenes', 623724, 627319 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'behind the scenes' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'where the public does not see' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715' AND o.start_ms = 623724);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'brand new', 'brand new', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'brand new');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'brand new' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'completely new', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'brand new' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'completely new');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'brand new' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'completely new' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mới tinh', 'mới tinh', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'brand new' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'completely new' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'fe99cd21-5295-4867-a3d2-fff5f306707d', 'brand new', 23519, 26720 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'brand new' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'completely new' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe99cd21-5295-4867-a3d2-fff5f306707d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'fe99cd21-5295-4867-a3d2-fff5f306707d' AND o.start_ms = 23519);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'by heart', 'by heart', 'idiom', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'by heart');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'by heart' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'from memory', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'by heart' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'from memory');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'by heart' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'from memory' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thuộc lòng', 'thuộc lòng', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'by heart' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'from memory' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '7fb4b9df-b91e-4494-9bb6-b8886f577de3', 'by heart', 54940, 57570 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'by heart' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'from memory' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '7fb4b9df-b91e-4494-9bb6-b8886f577de3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '7fb4b9df-b91e-4494-9bb6-b8886f577de3' AND o.start_ms = 54940);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'comes in handy', 'comes in handy', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'comes in handy');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'comes in handy' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to turn out useful', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'comes in handy' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to turn out useful');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'comes in handy' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to turn out useful' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'có lúc dùng tới', 'có lúc dùng tới', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'comes in handy' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to turn out useful' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'ac920ae4-8d38-4ac7-8ca6-cd9b0e7a15b6', 'comes in handy', 147130, 152030 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'comes in handy' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to turn out useful' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ac920ae4-8d38-4ac7-8ca6-cd9b0e7a15b6')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'ac920ae4-8d38-4ac7-8ca6-cd9b0e7a15b6' AND o.start_ms = 147130);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'for real', 'for real', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'for real');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'for real' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'really true', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'for real' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'really true');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for real' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'really true' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thật hả', 'thật hả', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for real' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'really true' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'f2dc9b6b-5352-4dad-a438-d845133c7712', 'for real', 459530, 462030 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'for real' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'really true' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f2dc9b6b-5352-4dad-a438-d845133c7712')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'f2dc9b6b-5352-4dad-a438-d845133c7712' AND o.start_ms = 459530);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give it a try', 'give it a try', 'idiom', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give it a try');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'give it a try' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to try doing it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'give it a try' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to try doing it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'give it a try' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to try doing it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm thử', 'làm thử', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'give it a try' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to try doing it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '63179519-522e-487a-b5f2-b906aa914c60', 'give it a try', 196112, 198248 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'give it a try' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to try doing it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '63179519-522e-487a-b5f2-b906aa914c60')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '63179519-522e-487a-b5f2-b906aa914c60' AND o.start_ms = 196112);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in a nutshell', 'in a nutshell', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in a nutshell');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'in a nutshell' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to say it very shortly', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'in a nutshell' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to say it very shortly');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in a nutshell' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to say it very shortly' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nói gọn lại', 'nói gọn lại', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in a nutshell' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to say it very shortly' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '94fc87f4-3b26-4862-ab12-9a1140f5bd8f', 'in a nutshell', 381199, 385020 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in a nutshell' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to say it very shortly' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '94fc87f4-3b26-4862-ab12-9a1140f5bd8f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '94fc87f4-3b26-4862-ab12-9a1140f5bd8f' AND o.start_ms = 381199);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in full swing', 'in full swing', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in full swing');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'in full swing' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'already happening at full speed', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'in full swing' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'already happening at full speed');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in full swing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'already happening at full speed' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đang diễn ra rầm rộ', 'đang diễn ra rầm rộ', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in full swing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'already happening at full speed' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'a27472ca-41a6-40fa-96cd-c9a94f533ec8', 'in full swing', 257175, 262098 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'in full swing' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'already happening at full speed' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a27472ca-41a6-40fa-96cd-c9a94f533ec8')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'a27472ca-41a6-40fa-96cd-c9a94f533ec8' AND o.start_ms = 257175);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep an eye on', 'keep an eye on', 'idiom', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep an eye on');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'keep an eye on' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to watch carefully', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'keep an eye on' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to watch carefully');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep an eye on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch carefully' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để mắt tới', 'để mắt tới', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep an eye on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch carefully' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '3a2bd4e1-a06b-4492-96e4-28bb7b103493', 'keep an eye on', 151620, 154150 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep an eye on' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to watch carefully' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '3a2bd4e1-a06b-4492-96e4-28bb7b103493')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '3a2bd4e1-a06b-4492-96e4-28bb7b103493' AND o.start_ms = 151620);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep in touch', 'keep in touch', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep in touch');
UPDATE lex_entries SET cefr = 'B1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'keep in touch' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to keep talking or writing to each other', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'keep in touch' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to keep talking or writing to each other');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep in touch' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to keep talking or writing to each other' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giữ liên lạc', 'giữ liên lạc', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep in touch' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to keep talking or writing to each other' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '40df2e9b-f62b-4781-b0ae-c47bce77da04', 'keep in touch', 141880, 143450 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'keep in touch' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to keep talking or writing to each other' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '40df2e9b-f62b-4781-b0ae-c47bce77da04')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '40df2e9b-f62b-4781-b0ae-c47bce77da04' AND o.start_ms = 141880);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'last but not least', 'last but not least', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'last but not least');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'last but not least' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the last one, but still important', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'last but not least' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the last one, but still important');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'last but not least' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the last one, but still important' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'và cuối cùng không kém phần quan trọng', 'và cuối cùng không kém phần quan trọng', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'last but not least' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the last one, but still important' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'last but not least', 402791, 405661 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'last but not least' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the last one, but still important' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '2cd58582-7663-4312-ab4d-fbf712d9911f' AND o.start_ms = 402791);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on the spot', 'on the spot', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on the spot');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'on the spot' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'right there, without time to prepare', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'on the spot' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'right there, without time to prepare');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'on the spot' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'right there, without time to prepare' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ngay tại chỗ, liền lúc đó', 'ngay tại chỗ, liền lúc đó', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'on the spot' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'right there, without time to prepare' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'on the spot', 621330, 624450 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'on the spot' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'right there, without time to prepare' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '41681fc6-bcc2-4af6-b62e-708f40d1d391' AND o.start_ms = 621330);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'out of nowhere', 'out of nowhere', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'out of nowhere');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'out of nowhere' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'suddenly and with no warning', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'out of nowhere' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'suddenly and with no warning');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of nowhere' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'suddenly and with no warning' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tự nhiên ở đâu ra', 'tự nhiên ở đâu ra', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of nowhere' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'suddenly and with no warning' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '608a6e2d-120d-4f4e-a693-6262b045a7a3', 'out of nowhere', 99260, 102293 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of nowhere' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'suddenly and with no warning' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '608a6e2d-120d-4f4e-a693-6262b045a7a3')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '608a6e2d-120d-4f4e-a693-6262b045a7a3' AND o.start_ms = 99260);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'out of the question', 'out of the question', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'out of the question');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'out of the question' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'not possible at all', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'out of the question' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'not possible at all');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of the question' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not possible at all' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khỏi bàn, không đời nào', 'khỏi bàn, không đời nào', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of the question' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not possible at all' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e', 'out of the question', 379930, 383530 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'out of the question' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'not possible at all' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e' AND o.start_ms = 379930);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pay attention', 'pay attention', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pay attention');
UPDATE lex_entries SET cefr = 'A2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'pay attention' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to listen or watch carefully', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'pay attention' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to listen or watch carefully');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'pay attention' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to listen or watch carefully' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chú ý, tập trung', 'chú ý, tập trung', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'pay attention' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to listen or watch carefully' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '5192b682-2bf5-4206-9e8b-30559f211a47', 'pay attention', 40170, 42930 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'pay attention' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to listen or watch carefully' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '5192b682-2bf5-4206-9e8b-30559f211a47')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '5192b682-2bf5-4206-9e8b-30559f211a47' AND o.start_ms = 40170);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'read between the lines', 'read between the lines', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'read between the lines');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'read between the lines' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to find the hidden meaning', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'read between the lines' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to find the hidden meaning');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'read between the lines' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to find the hidden meaning' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hiểu ẩn ý', 'hiểu ẩn ý', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'read between the lines' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to find the hidden meaning' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'a44c6800-e259-4f0f-b4c6-f69f37035bdb', 'Read between the lines', 238001, 243864 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'read between the lines' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to find the hidden meaning' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a44c6800-e259-4f0f-b4c6-f69f37035bdb')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'a44c6800-e259-4f0f-b4c6-f69f37035bdb' AND o.start_ms = 238001);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'screwed up', 'screwed up', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'screwed up');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'screwed up' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to make a bad mistake', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'screwed up' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to make a bad mistake');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'screwed up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to make a bad mistake' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm hỏng việc', 'làm hỏng việc', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'screwed up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to make a bad mistake' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '63179519-522e-487a-b5f2-b906aa914c60', 'screwed up', 427912, 429612 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'screwed up' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to make a bad mistake' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '63179519-522e-487a-b5f2-b906aa914c60')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '63179519-522e-487a-b5f2-b906aa914c60' AND o.start_ms = 427912);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sleep on it', 'sleep on it', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sleep on it');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'sleep on it' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to wait until tomorrow before deciding', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'sleep on it' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to wait until tomorrow before deciding');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sleep on it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to wait until tomorrow before deciding' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để qua đêm rồi tính', 'để qua đêm rồi tính', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sleep on it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to wait until tomorrow before deciding' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '9fa02053-4814-424b-b368-446b1a16f939', 'sleep on it', 150823, 155650 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'sleep on it' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to wait until tomorrow before deciding' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '9fa02053-4814-424b-b368-446b1a16f939')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '9fa02053-4814-424b-b368-446b1a16f939' AND o.start_ms = 150823);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stay tuned', 'stay tuned', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stay tuned');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'stay tuned' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'keep watching for more news', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'stay tuned' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'keep watching for more news');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'stay tuned' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'keep watching for more news' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhớ đón xem', 'nhớ đón xem', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'stay tuned' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'keep watching for more news' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '453b534c-1b20-407b-835b-1d5d1f998841', 'Stay tuned', 361577, 364246 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'stay tuned' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'keep watching for more news' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '453b534c-1b20-407b-835b-1d5d1f998841')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '453b534c-1b20-407b-835b-1d5d1f998841' AND o.start_ms = 361577);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take it for granted', 'take it for granted', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take it for granted');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'take it for granted' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'to not value something because you always have it', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'take it for granted' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'to not value something because you always have it');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take it for granted' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not value something because you always have it' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'coi là chuyện đương nhiên', 'coi là chuyện đương nhiên', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take it for granted' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not value something because you always have it' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b', 'take it for granted', 255716, 261016 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'take it for granted' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'to not value something because you always have it' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'e5b8f1f5-ba8c-43a9-aee8-7fdba353112b' AND o.start_ms = 255716);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'the big picture', 'the big picture', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'the big picture');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'the big picture' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the whole situation', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'the big picture' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the whole situation');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the big picture' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the whole situation' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bức tranh toàn cảnh', 'bức tranh toàn cảnh', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the big picture' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the whole situation' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '077a1964-0f71-4e52-a2b3-19b7d90035cd', 'the big picture', 460708, 465550 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the big picture' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the whole situation' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '077a1964-0f71-4e52-a2b3-19b7d90035cd')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '077a1964-0f71-4e52-a2b3-19b7d90035cd' AND o.start_ms = 460708);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'the bottom line', 'the bottom line', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'the bottom line');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'the bottom line' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the most important fact', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'the bottom line' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the most important fact');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the bottom line' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the most important fact' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'điểm mấu chốt', 'điểm mấu chốt', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the bottom line' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the most important fact' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'df98e6af-451a-4df6-a105-d613c3de3a4d', 'The bottom line', 355070, 361248 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the bottom line' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the most important fact' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'df98e6af-451a-4df6-a105-d613c3de3a4d')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'df98e6af-451a-4df6-a105-d613c3de3a4d' AND o.start_ms = 355070);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'the tip of the iceberg', 'the tip of the iceberg', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'the tip of the iceberg');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'the tip of the iceberg' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'only a small part of something much bigger', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'the tip of the iceberg' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'only a small part of something much bigger');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the tip of the iceberg' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'only a small part of something much bigger' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mới chỉ là bề nổi', 'mới chỉ là bề nổi', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the tip of the iceberg' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'only a small part of something much bigger' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '6e8310c2-0b4b-4f5a-8c22-6829b381f1bb', 'the tip of the iceberg', 30580, 33219 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'the tip of the iceberg' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'only a small part of something much bigger' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '6e8310c2-0b4b-4f5a-8c22-6829b381f1bb')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '6e8310c2-0b4b-4f5a-8c22-6829b381f1bb' AND o.start_ms = 30580);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wake-up call', 'wake-up call', 'idiom', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wake-up call');
UPDATE lex_entries SET cefr = 'C1' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'wake-up call' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'a warning that you must act', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'wake-up call' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'a warning that you must act');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wake-up call' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a warning that you must act' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hồi chuông cảnh tỉnh', 'hồi chuông cảnh tỉnh', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wake-up call' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a warning that you must act' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', 'fa7a8f91-e286-4076-8ddc-46259ef79b38', 'wake-up call', 498826, 501180 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'wake-up call' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'a warning that you must act' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fa7a8f91-e286-4076-8ddc-46259ef79b38')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = 'fa7a8f91-e286-4076-8ddc-46259ef79b38' AND o.start_ms = 498826);
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'worst case scenario', 'worst case scenario', 'idiom', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'worst case scenario');
UPDATE lex_entries SET cefr = 'B2' WHERE id = (SELECT id FROM lex_entries WHERE norm = 'worst case scenario' AND kind <> 'word' ORDER BY id LIMIT 1) AND cefr IS NULL;
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
 SELECT x.id, coalesce((SELECT max(ord) FROM lex_senses s WHERE s.entry_id = x.id), 0) + 1, 'phrase', 'the worst that could happen', 'claude', false FROM lex_entries x
 WHERE x.id = (SELECT id FROM lex_entries WHERE norm = 'worst case scenario' AND kind <> 'word' ORDER BY id LIMIT 1) AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = x.id AND s.gloss_en = 'the worst that could happen');
UPDATE lex_senses SET pos = 'phrase' WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'worst case scenario' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the worst that could happen' ORDER BY ord LIMIT 1);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trường hợp xấu nhất', 'trường hợp xấu nhất', 'claude', false FROM lex_senses WHERE id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'worst case scenario' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the worst that could happen' ORDER BY ord LIMIT 1) ON CONFLICT DO NOTHING;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms)
 SELECT x.entry_id, x.id, 'el_lesson', '077a1964-0f71-4e52-a2b3-19b7d90035cd', 'worst case scenario', 309970, 314770 FROM lex_senses x
 WHERE x.id = (SELECT id FROM lex_senses WHERE entry_id = (SELECT id FROM lex_entries WHERE norm = 'worst case scenario' AND kind <> 'word' ORDER BY id LIMIT 1) AND gloss_en = 'the worst that could happen' ORDER BY ord LIMIT 1) AND EXISTS (SELECT 1 FROM el_lessons WHERE id = '077a1964-0f71-4e52-a2b3-19b7d90035cd')
 AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.entry_id = x.entry_id AND o.owner_type = 'el_lesson' AND o.owner_id = '077a1964-0f71-4e52-a2b3-19b7d90035cd' AND o.start_ms = 309970);
COMMIT;
