-- Phrasal verbs and set phrases said in Extensive videos, for the "new words" stage. Meanings written for the
-- sentence each one is heard in (source claude, reviewed false: the team checks them in /admin/library?tab=words).
BEGIN;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'a big deal', 'a big deal', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'a big deal');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'a big deal' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'a big deal' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'something important', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ff6708e3-1e91-43e9-b0d2-30769af81a0b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'something important' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chuyện lớn, chuyện quan trọng', 'chuyện lớn, chuyện quan trọng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'ff6708e3-1e91-43e9-b0d2-30769af81a0b', 'a big deal', 146140, 149020 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'account for', 'account for', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'account for');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'account for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'account for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to consider something when planning', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c1810247-026d-4408-a6d1-f83a9ac9b7ef') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to consider something when planning' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tính tới, cân nhắc đến', 'tính tới, cân nhắc đến', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c1810247-026d-4408-a6d1-f83a9ac9b7ef', 'account for', 546410, 551733 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'add up', 'add up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'add up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'add up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'add up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to make a total', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '0e8ea153-334e-48fd-9d4f-e3114f270777') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to make a total' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cộng lại thành', 'cộng lại thành', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '0e8ea153-334e-48fd-9d4f-e3114f270777', 'add up', 306867, 310271 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'all of a sudden', 'all of a sudden', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'all of a sudden');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'all of a sudden' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'all of a sudden' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'suddenly', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c7df83e0-0514-423a-8aef-213c07f30a6b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'suddenly' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tự nhiên, đột nhiên', 'tự nhiên, đột nhiên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c7df83e0-0514-423a-8aef-213c07f30a6b', 'all of a sudden', 167544, 170634 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'as soon as', 'as soon as', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'as soon as');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'as soon as' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'as soon as' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'at the moment that', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d11f3df-6527-4560-8ffa-3bf3ebc8525f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'at the moment that' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ngay khi', 'ngay khi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1d11f3df-6527-4560-8ffa-3bf3ebc8525f', 'as soon as', 344730, 348450 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'as well as', 'as well as', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'as well as');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'as well as' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'as well as' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'and also', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd617c6ce-536e-4758-962c-2531461eea02') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'and also' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'và cả, cũng như', 'và cả, cũng như', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd617c6ce-536e-4758-962c-2531461eea02', 'as well as', 205221, 208561 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'at first', 'at first', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'at first');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'at first' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'at first' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'in the beginning', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2498b94c-ef6e-4e62-88b1-fe3a32b13956') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'in the beginning' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'lúc đầu', 'lúc đầu', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2498b94c-ef6e-4e62-88b1-fe3a32b13956', 'At first', 107567, 111567 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'at least', 'at least', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'at least');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'at least' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'at least' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'not less than', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'not less than' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ít nhất', 'ít nhất', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e', 'at least', 190130, 193950 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'at risk', 'at risk', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'at risk');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'at risk' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'at risk' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'in danger', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '454808c0-5677-4b9d-8635-7715cd2ab380') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'in danger' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'gặp nguy hiểm', 'gặp nguy hiểm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '454808c0-5677-4b9d-8635-7715cd2ab380', 'at risk', 165554, 169054 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'at the end of the day', 'at the end of the day', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'at the end of the day');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'at the end of the day' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'at the end of the day' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'when everything is considered', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'when everything is considered' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'suy cho cùng, tóm lại', 'suy cho cùng, tóm lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'At the end of the day', 751541, 754093 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'back up', 'back up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'back up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'back up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'back up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to appear again', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'b181dc68-06e7-49bf-bb11-75080d3de6f1') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to appear again' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hiện ra trở lại', 'hiện ra trở lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'b181dc68-06e7-49bf-bb11-75080d3de6f1', 'back up', 172314, 177887 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'big picture', 'big picture', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'big picture');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'big picture' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'big picture' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'the whole situation', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '077a1964-0f71-4e52-a2b3-19b7d90035cd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'the whole situation' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bức tranh toàn cảnh, cái nhìn tổng thể', 'bức tranh toàn cảnh, cái nhìn tổng thể', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '077a1964-0f71-4e52-a2b3-19b7d90035cd', 'big picture', 460708, 465550 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'blow up', 'blow up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'blow up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'blow up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'blow up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to destroy with an explosion', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to destroy with an explosion' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cho nổ tung', 'cho nổ tung', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c', 'blow up', 240023, 243107 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'bottom line', 'bottom line', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'bottom line');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'bottom line' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'bottom line' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'the most important point', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'the most important point' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'điểm mấu chốt', 'điểm mấu chốt', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd5c9224a-c033-4bab-8eed-a75daad50d8e', 'bottom line', 597038, 600308 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'break down', 'break down', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'break down');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'break down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'break down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to separate into smaller parts', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '94fc87f4-3b26-4862-ab12-9a1140f5bd8f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to separate into smaller parts' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'phân huỷ, tách nhỏ ra', 'phân huỷ, tách nhỏ ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '94fc87f4-3b26-4862-ab12-9a1140f5bd8f', 'break down', 185790, 191550 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'break into', 'break into', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'break into');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'break into' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'break into' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to get into a place by force', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to get into a place by force' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đột nhập vào', 'đột nhập vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'broke into', 13090, 15800 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'break through', 'break through', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'break through');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'break through' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'break through' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to force a way through', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to force a way through' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xuyên thủng, vượt qua được', 'xuyên thủng, vượt qua được', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e', 'break through', 67251, 73980 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'break up', 'break up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'break up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'break up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'break up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to separate into pieces', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to separate into pieces' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tách ra, đập vỡ ra', 'tách ra, đập vỡ ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379', 'break up', 174092, 177328 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'bring about', 'bring about', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'bring about');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'bring about' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'bring about' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to cause something to happen', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8c39862e-ad69-4e10-9540-6e0b6b6e9d28') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to cause something to happen' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đem lại, gây ra', 'đem lại, gây ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8c39862e-ad69-4e10-9540-6e0b6b6e9d28', 'bring about', 236582, 241686 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'bring up', 'bring up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'bring up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'bring up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'bring up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to cause something to be discussed', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'cebd2b0d-767b-4829-8dd7-9530766d547c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to cause something to be discussed' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm nảy ra, gợi ra', 'làm nảy ra, gợi ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'cebd2b0d-767b-4829-8dd7-9530766d547c', 'brings up', 35650, 40210 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'build up', 'build up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'build up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'build up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'build up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to increase little by little', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to increase little by little' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tích dần lên', 'tích dần lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2eba00c2-e575-4c6d-aa20-af67ddad6da9', 'builds up', 263981, 270468 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'burn out', 'burn out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'burn out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'burn out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'burn out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become exhausted from work', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '10ad567d-9063-4cd0-9e96-59025defa37a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become exhausted from work' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'kiệt sức vì làm quá nhiều', 'kiệt sức vì làm quá nhiều', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '10ad567d-9063-4cd0-9e96-59025defa37a', 'burned out', 40315, 45220 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'by accident', 'by accident', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'by accident');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'by accident' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'by accident' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'without meaning to', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '7391102b-e3dc-4703-9c0d-f71b28c378f6') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'without meaning to' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'do vô tình', 'do vô tình', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '7391102b-e3dc-4703-9c0d-f71b28c378f6', 'by accident', 610810, 616490 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'by the way', 'by the way', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'by the way');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'by the way' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'by the way' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'used to add a new topic', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'used to add a new topic' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'à mà, nhân tiện', 'à mà, nhân tiện', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'By the way', 56807, 58842 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'call for', 'call for', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'call for');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'call for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'call for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to publicly demand', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '735fe202-3150-49ff-aa24-81baaccd4fdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to publicly demand' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'kêu gọi, đòi hỏi', 'kêu gọi, đòi hỏi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '735fe202-3150-49ff-aa24-81baaccd4fdb', 'calling for', 98610, 102089 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'call out', 'call out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'call out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'call out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'call out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to say something loudly', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to say something loudly' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hô lên, đọc to ra', 'hô lên, đọc to ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f1bd16b2-fe9c-4634-9188-ebd5aa64c715', 'calling out', 557755, 559988 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'calm down', 'calm down', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'calm down');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'calm down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'calm down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become less upset', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8752cd7c-bc79-4d93-8359-a27aa0053d9f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become less upset' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bình tĩnh đi', 'bình tĩnh đi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8752cd7c-bc79-4d93-8359-a27aa0053d9f', 'Calm down', 382994, 385054 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'carry on', 'carry on', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'carry on');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'carry on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'carry on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to continue', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'efd2b033-2bd0-414c-bfa1-b69bca6f9890') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to continue' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cứ tiếp tục làm', 'cứ tiếp tục làm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'efd2b033-2bd0-414c-bfa1-b69bca6f9890', 'carry on', 285600, 288340 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'carry out', 'carry out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'carry out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'carry out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'carry out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to do a task or action', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to do a task or action' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thực hiện, làm', 'thực hiện, làm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9ba0019b-1061-4a9c-9db5-6e220edcbd07', 'carry out', 162705, 165734 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'catch up with', 'catch up with', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'catch up with');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'catch up with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'catch up with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to reach the same level as', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fdd4f48f-b5d7-4e78-b743-2db938dde34b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to reach the same level as' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bắt kịp, theo kịp', 'bắt kịp, theo kịp', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fdd4f48f-b5d7-4e78-b743-2db938dde34b', 'caught up with', 361368, 365466 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'change your mind', 'change your mind', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'change your mind');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'change your mind' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'change your mind' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to decide something different', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '41681fc6-bcc2-4af6-b62e-708f40d1d391') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to decide something different' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đổi ý', 'đổi ý', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '41681fc6-bcc2-4af6-b62e-708f40d1d391', 'change your mind', 639570, 642090 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'check out', 'check out', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'check out');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'check out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'check out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to look at something', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'cf2445c9-3e56-4304-bc86-303334341d99') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to look at something' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ghé xem, xem thử', 'ghé xem, xem thử', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'cf2445c9-3e56-4304-bc86-303334341d99', 'check out', 249569, 254257 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'close down', 'close down', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'close down');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'close down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'close down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop operating', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a27472ca-41a6-40fa-96cd-c9a94f533ec8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop operating' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đóng cửa hẳn, ngừng hoạt động', 'đóng cửa hẳn, ngừng hoạt động', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a27472ca-41a6-40fa-96cd-c9a94f533ec8', 'close down', 696330, 699290 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come across', 'come across', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come across');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'come across' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come across' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to find by chance', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4c6661db-7725-4b5d-aae2-fddb357a7906') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to find by chance' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tình cờ thấy, bắt gặp', 'tình cờ thấy, bắt gặp', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4c6661db-7725-4b5d-aae2-fddb357a7906', 'came across', 25547, 29327 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come along', 'come along', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come along');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'come along' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come along' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to arrive or appear', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a3a2c9c1-d801-4a62-a1c9-0d2f0a16e73a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to arrive or appear' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xuất hiện, nhảy vào', 'xuất hiện, nhảy vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a3a2c9c1-d801-4a62-a1c9-0d2f0a16e73a', 'coming along', 329755, 334636 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come back to', 'come back to', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come back to');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'come back to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come back to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to return to', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2819c738-8cef-4671-ac41-08c67b2ca3d9') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to return to' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trở về, quay lại', 'trở về, quay lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2819c738-8cef-4671-ac41-08c67b2ca3d9', 'coming back to', 107429, 113829 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come down to', 'come down to', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come down to');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'come down to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come down to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to depend finally on', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '099f1f3e-4117-4885-93c1-f67cb3540de8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to depend finally on' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'phụ thuộc cả vào, rốt cuộc là nhờ', 'phụ thuộc cả vào, rốt cuộc là nhờ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '099f1f3e-4117-4885-93c1-f67cb3540de8', 'come down to', 61532, 65514 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come out', 'come out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'come out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become available', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4da0eb2e-598f-4143-9656-73df3fb559b3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become available' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ra đời, ra mắt', 'ra đời, ra mắt', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4da0eb2e-598f-4143-9656-73df3fb559b3', 'came out', 303777, 307555 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'come up', 'come up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'come up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'come up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'come up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to think of an idea', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c4fb5433-5b1b-4fc7-b653-ad904afc269b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to think of an idea' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nghĩ ra (come up with)', 'nghĩ ra (come up with)', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c4fb5433-5b1b-4fc7-b653-ad904afc269b', 'come up', 117740, 120710 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'comfort zone', 'comfort zone', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'comfort zone');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'comfort zone' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'comfort zone' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'a situation where you feel safe', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8e52e4d8-9ebd-402f-9ce1-d9b52bd2192a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'a situation where you feel safe' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vùng an toàn, chỗ mình thấy thoải mái', 'vùng an toàn, chỗ mình thấy thoải mái', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8e52e4d8-9ebd-402f-9ce1-d9b52bd2192a', 'comfort zone', 133736, 138790 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'common sense', 'common sense', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'common sense');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'common sense' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'common sense' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'good practical judgement', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2dc6ab11-02e7-43bb-aa8c-9e87e75a49c1') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'good practical judgement' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'lẽ thường, óc phán đoán', 'lẽ thường, óc phán đoán', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2dc6ab11-02e7-43bb-aa8c-9e87e75a49c1', 'common sense', 14928, 20289 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'cut out', 'cut out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'cut out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'cut out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'cut out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to remove a shape by cutting', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '995d37c5-461a-473a-9fbe-cccc52593c05') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to remove a shape by cutting' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cắt ra thành hình', 'cắt ra thành hình', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '995d37c5-461a-473a-9fbe-cccc52593c05', 'cut out', 51382, 56150 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'deal with', 'deal with', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'deal with');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'deal with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'deal with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to handle a problem', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d11f3df-6527-4560-8ffa-3bf3ebc8525f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to handle a problem' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đối phó, xử lý', 'đối phó, xử lý', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1d11f3df-6527-4560-8ffa-3bf3ebc8525f', 'deal with', 341610, 344730 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'die out', 'die out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'die out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'die out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'die out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to disappear completely', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1e700155-9e21-4d50-ae8b-0f4ce0661107') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to disappear completely' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tuyệt chủng', 'tuyệt chủng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1e700155-9e21-4d50-ae8b-0f4ce0661107', 'die out', 173210, 177930 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'do without', 'do without', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'do without');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'do without' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'do without' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to manage without something', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to manage without something' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xoay xở khi không có', 'xoay xở khi không có', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4a6a61ef-6dcd-44f1-8cf6-16ba62f09fce', 'do without', 182910, 185940 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'drop out', 'drop out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'drop out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'drop out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'drop out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to leave school before finishing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'aa761743-b6f0-4880-8a80-60092babd9f7') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to leave school before finishing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bỏ học giữa chừng', 'bỏ học giữa chừng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'aa761743-b6f0-4880-8a80-60092babd9f7', 'dropping out', 87200, 88400 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'end up', 'end up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'end up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'end up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'end up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to finally be in a situation', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'cc85d6cd-f9fe-4621-a747-4dc8936387f7') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to finally be in a situation' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'rốt cuộc lại thành ra', 'rốt cuộc lại thành ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'cc85d6cd-f9fe-4621-a747-4dc8936387f7', 'ended up', 274514, 276325 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fall apart', 'fall apart', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fall apart');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'fall apart' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'fall apart' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to break into pieces', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a2dd8ade-d321-4ccf-85d1-a611ac9b0f79') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to break into pieces' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'rã ra, vỡ vụn', 'rã ra, vỡ vụn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a2dd8ade-d321-4ccf-85d1-a611ac9b0f79', 'falls apart', 448063, 452749 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fall for', 'fall for', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fall for');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'fall for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'fall for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be tricked into believing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '913040d6-6064-4b26-8f3d-d4c6318f1b4d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be tricked into believing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bị lừa tin theo', 'bị lừa tin theo', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '913040d6-6064-4b26-8f3d-d4c6318f1b4d', 'fell for', 25210, 30760 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'figure out', 'figure out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'figure out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'figure out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'figure out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to find the answer', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f092ed78-03af-4c2b-b862-e8f7968f11b3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to find the answer' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tìm ra, hiểu ra', 'tìm ra, hiểu ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f092ed78-03af-4c2b-b862-e8f7968f11b3', 'figure out', 269490, 275521 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fill in', 'fill in', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fill in');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'fill in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'fill in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to add what is missing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '099f1f3e-4117-4885-93c1-f67cb3540de8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to add what is missing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'lấp vào, điền vào', 'lấp vào, điền vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '099f1f3e-4117-4885-93c1-f67cb3540de8', 'fill in', 367463, 374562 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fill up', 'fill up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fill up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'fill up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'fill up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become full', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '077a1964-0f71-4e52-a2b3-19b7d90035cd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become full' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đầy lên', 'đầy lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '077a1964-0f71-4e52-a2b3-19b7d90035cd', 'fills up', 98630, 102870 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'find out', 'find out', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'find out');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'find out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'find out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to learn a fact', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '3fbe15de-fe20-4536-8b3c-d016b129b9c5') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to learn a fact' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tìm hiểu ra, biết được', 'tìm hiểu ra, biết được', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '3fbe15de-fe20-4536-8b3c-d016b129b9c5', 'find out', 77690, 80330 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'fit in', 'fit in', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'fit in');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'fit in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'fit in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to have the right place', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '514c6b9e-6787-42de-a69a-6bfb117dabba') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to have the right place' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vừa khít vào, hoà nhập', 'vừa khít vào, hoà nhập', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '514c6b9e-6787-42de-a69a-6bfb117dabba', 'fit in', 161632, 165428 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'focus on', 'focus on', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'focus on');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'focus on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'focus on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to give attention to', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '80b84a66-5509-43e7-8a96-c07e0673f210') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to give attention to' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tập trung vào', 'tập trung vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '80b84a66-5509-43e7-8a96-c07e0673f210', 'focused on', 27786, 30775 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'for instance', 'for instance', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'for instance');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'for instance' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'for instance' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'for example', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '81d8fd40-33b9-4d40-81c7-00e232640639') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'for example' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chẳng hạn như', 'chẳng hạn như', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '81d8fd40-33b9-4d40-81c7-00e232640639', 'For instance', 141009, 145199 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'from scratch', 'from scratch', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'from scratch');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'from scratch' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'from scratch' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'from the very beginning', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1268b5c0-e752-4f47-b7ca-9e516f89b0ca') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'from the very beginning' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bắt đầu từ con số không', 'bắt đầu từ con số không', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1268b5c0-e752-4f47-b7ca-9e516f89b0ca', 'from scratch', 304830, 308148 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get along', 'get along', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get along');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'get along' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get along' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be friendly with each other', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be friendly with each other' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hoà thuận với nhau', 'hoà thuận với nhau', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b', 'got along', 149110, 152390 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get away with', 'get away with', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get away with');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'get away with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get away with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to avoid punishment', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to avoid punishment' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm bậy mà không bị sao', 'làm bậy mà không bị sao', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd', 'gotten away with', 342010, 344530 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get back to', 'get back to', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get back to');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'get back to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get back to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to return to doing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '10ad567d-9063-4cd0-9e96-59025defa37a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to return to doing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'quay lại làm', 'quay lại làm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '10ad567d-9063-4cd0-9e96-59025defa37a', 'get back to', 360168, 364524 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get into', 'get into', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get into');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'get into' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get into' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to enter', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fa7a8f91-e286-4076-8ddc-46259ef79b38') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to enter' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đi vào, lan tới', 'đi vào, lan tới', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fa7a8f91-e286-4076-8ddc-46259ef79b38', 'get into', 246070, 250261 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get over', 'get over', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get over');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'get over' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get over' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop being upset by', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '7391102b-e3dc-4703-9c0d-f71b28c378f6') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop being upset by' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vượt qua, bỏ qua được', 'vượt qua, bỏ qua được', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '7391102b-e3dc-4703-9c0d-f71b28c378f6', 'get over', 40410, 43970 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get rid of', 'get rid of', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get rid of');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'get rid of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get rid of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to remove', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2e492a73-e7b8-44c1-8389-f80cb44218fd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to remove' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bỏ đi, vứt đi', 'bỏ đi, vứt đi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2e492a73-e7b8-44c1-8389-f80cb44218fd', 'getting rid of', 253666, 257837 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get through', 'get through', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get through');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'get through' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get through' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to manage to finish', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '57b50e26-7725-4b17-9a62-d94240f007ef') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to manage to finish' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trụ qua nổi, vượt qua', 'trụ qua nổi, vượt qua', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '57b50e26-7725-4b17-9a62-d94240f007ef', 'get through', 237217, 242312 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'get used to', 'get used to', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'get used to');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'get used to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'get used to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become familiar with', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a195731e-909c-4e45-b4f2-eba8c272323b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become familiar with' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'quen dần với', 'quen dần với', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a195731e-909c-4e45-b4f2-eba8c272323b', 'got used to', 154804, 157706 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give away', 'give away', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give away');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'give away' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'give away' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to give for free', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to give for free' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cho đi, tặng hết', 'cho đi, tặng hết', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'gave away', 183940, 185433 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give back', 'give back', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give back');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'give back' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'give back' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to return something good', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8e52e4d8-9ebd-402f-9ce1-d9b52bd2192a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to return something good' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đền đáp lại', 'đền đáp lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8e52e4d8-9ebd-402f-9ce1-d9b52bd2192a', 'give back', 123236, 126890 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give in', 'give in', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give in');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'give in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'give in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop resisting', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c6284914-13a4-4dd9-8987-ed002005f45e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop resisting' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đầu hàng, chịu thua', 'đầu hàng, chịu thua', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c6284914-13a4-4dd9-8987-ed002005f45e', 'give in', 133620, 138483 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give off', 'give off', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give off');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'give off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'give off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to release smoke, heat or smell', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2066f0ff-5f3d-4563-998a-676176983548') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to release smoke, heat or smell' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'toả ra, bốc ra', 'toả ra, bốc ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2066f0ff-5f3d-4563-998a-676176983548', 'gave off', 123020, 128380 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'give up', 'give up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'give up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'give up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'give up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop having or doing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '735fe202-3150-49ff-aa24-81baaccd4fdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop having or doing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'từ bỏ', 'từ bỏ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '735fe202-3150-49ff-aa24-81baaccd4fdb', 'give up', 271040, 275400 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'go ahead', 'go ahead', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'go ahead');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'go ahead' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'go ahead' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'please do it now', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '995d37c5-461a-473a-9fbe-cccc52593c05') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'please do it now' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm luôn đi', 'làm luôn đi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '995d37c5-461a-473a-9fbe-cccc52593c05', 'Go ahead', 172010, 174523 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'go off', 'go off', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'go off');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'go off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'go off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to make a ringing sound', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '453b534c-1b20-407b-835b-1d5d1f998841') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to make a ringing sound' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'reo lên, kêu liên tục', 'reo lên, kêu liên tục', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '453b534c-1b20-407b-835b-1d5d1f998841', 'going off', 104520, 107778 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'go over', 'go over', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'go over');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'go over' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'go over' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to review', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'acd1b616-0b66-4f24-80cf-04b10c88e52b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to review' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xem lại, ôn lại', 'xem lại, ôn lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'acd1b616-0b66-4f24-80cf-04b10c88e52b', 'go over', 268756, 272140 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'go through', 'go through', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'go through');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'go through' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'go through' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to experience something hard', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to experience something hard' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trải qua', 'trải qua', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578', 'went through', 355365, 360020 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'grow up', 'grow up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'grow up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'grow up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'grow up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become an adult', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd69bdd39-8aa2-4b60-821f-966b0d118d97') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become an adult' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'lớn lên', 'lớn lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd69bdd39-8aa2-4b60-821f-966b0d118d97', 'growing up', 93277, 96046 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hand out', 'hand out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hand out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'hand out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hand out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to give to many people', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a7f35f3c-8437-438c-82d5-d6117f670ee4') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to give to many people' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'phát cho mọi người', 'phát cho mọi người', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a7f35f3c-8437-438c-82d5-d6117f670ee4', 'hand out', 79892, 86890 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hang on', 'hang on', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hang on');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'hang on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hang on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'wait a moment', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '5ab506aa-a1a2-42da-8f0d-3e5ca6afcacd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'wait a moment' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khoan đã, chờ chút', 'khoan đã, chờ chút', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '5ab506aa-a1a2-42da-8f0d-3e5ca6afcacd', 'Hang on', 357210, 359582 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hang up', 'hang up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hang up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'hang up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hang up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to end a phone call', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe99cd21-5295-4867-a3d2-fff5f306707d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to end a phone call' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cúp máy', 'cúp máy', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe99cd21-5295-4867-a3d2-fff5f306707d', 'hang up', 140560, 143680 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'have to do with', 'have to do with', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'have to do with');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'have to do with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'have to do with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be connected with', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'adf7ba48-a0d6-4492-9868-f9e511fea745') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be connected with' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'liên quan gì tới', 'liên quan gì tới', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'adf7ba48-a0d6-4492-9868-f9e511fea745', 'have to do with', 215873, 220115 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hold back', 'hold back', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hold back');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'hold back' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hold back' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop yourself', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ac920ae4-8d38-4ac7-8ca6-cd9b0e7a15b6') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop yourself' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'kìm lại, nhịn', 'kìm lại, nhịn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'ac920ae4-8d38-4ac7-8ca6-cd9b0e7a15b6', 'holding back', 410989, 415470 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hold on', 'hold on', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hold on');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'hold on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hold on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to hold tightly', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to hold tightly' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bám vào', 'bám vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd', 'hold on', 221530, 223650 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'hold up', 'hold up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'hold up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'hold up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'hold up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'wait', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2cd58582-7663-4312-ab4d-fbf712d9911f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'wait' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khoan, đợi đã', 'khoan, đợi đã', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2cd58582-7663-4312-ab4d-fbf712d9911f', 'Hold up', 29240, 30328 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in a row', 'in a row', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in a row');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'in a row' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in a row' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'one after another', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a44c6800-e259-4f0f-b4c6-f69f37035bdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'one after another' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'liên tiếp', 'liên tiếp', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a44c6800-e259-4f0f-b4c6-f69f37035bdb', 'in a row', 460375, 467024 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in charge of', 'in charge of', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in charge of');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'in charge of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in charge of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'responsible for', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '735fe202-3150-49ff-aa24-81baaccd4fdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'responsible for' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'phụ trách, quản', 'phụ trách, quản', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '735fe202-3150-49ff-aa24-81baaccd4fdb', 'in charge of', 384540, 387990 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in common', 'in common', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in common');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'in common' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in common' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'shared by both', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '84cbdb4a-6d9b-4f88-8b55-6e992c18e219') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'shared by both' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giống nhau, có chung', 'giống nhau, có chung', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '84cbdb4a-6d9b-4f88-8b55-6e992c18e219', 'in common', 366090, 371805 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in other words', 'in other words', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in other words');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'in other words' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in other words' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'said in a different way', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '099f1f3e-4117-4885-93c1-f67cb3540de8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'said in a different way' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nói cách khác', 'nói cách khác', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '099f1f3e-4117-4885-93c1-f67cb3540de8', 'In other words', 360697, 362872 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in spite of', 'in spite of', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in spite of');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'in spite of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in spite of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'despite', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4eb364c0-30ca-4e42-9767-a7731a13ba8c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'despite' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bất chấp, mặc dù', 'bất chấp, mặc dù', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4eb364c0-30ca-4e42-9767-a7731a13ba8c', 'in spite of', 177983, 183613 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in terms of', 'in terms of', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in terms of');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'in terms of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in terms of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'when talking about', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9b69072b-9b8e-4636-b28b-32eb00b8c51f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'when talking about' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xét về mặt', 'xét về mặt', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9b69072b-9b8e-4636-b28b-32eb00b8c51f', 'In terms of', 191164, 196335 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in the long run', 'in the long run', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in the long run');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'in the long run' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in the long run' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'after a long time', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'after a long time' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'về lâu về dài', 'về lâu về dài', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379', 'in the long run', 475838, 481044 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in the meantime', 'in the meantime', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in the meantime');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'in the meantime' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in the meantime' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'while waiting', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ff6708e3-1e91-43e9-b0d2-30769af81a0b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'while waiting' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trong lúc chờ đó', 'trong lúc chờ đó', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'ff6708e3-1e91-43e9-b0d2-30769af81a0b', 'in the meantime', 388004, 392240 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'in the middle of', 'in the middle of', 'phrase', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'in the middle of');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'in the middle of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'in the middle of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'in the centre of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'in the centre of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ở chính giữa', 'ở chính giữa', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4efb625f-c6bd-4118-8b96-adcf6b6ecfdd', 'in the middle of', 576370, 580210 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep in mind', 'keep in mind', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep in mind');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'keep in mind' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'keep in mind' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'remember', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1381bc9f-152d-4f8d-9f6f-88cb6138a735') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'remember' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhớ nhé, lưu ý là', 'nhớ nhé, lưu ý là', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1381bc9f-152d-4f8d-9f6f-88cb6138a735', 'Keep in mind', 80010, 84360 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep on', 'keep on', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep on');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'keep on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'keep on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to continue doing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8bf20ea2-cc94-4205-b35c-c6160a9425ff') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to continue doing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cứ tiếp tục', 'cứ tiếp tục', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8bf20ea2-cc94-4205-b35c-c6160a9425ff', 'kept on', 247730, 249970 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep track of', 'keep track of', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep track of');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'keep track of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'keep track of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stay informed about', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f3be5633-3a2d-4488-85c9-bfac1f219738') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stay informed about' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'theo dõi, nắm được', 'theo dõi, nắm được', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f3be5633-3a2d-4488-85c9-bfac1f219738', 'keep track of', 443050, 445928 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'keep up with', 'keep up with', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'keep up with');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'keep up with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'keep up with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to go as fast as', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '62b1c962-9d22-4910-9c5e-a7171a1c8c0d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to go as fast as' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đáp ứng kịp, theo kịp', 'đáp ứng kịp, theo kịp', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '62b1c962-9d22-4910-9c5e-a7171a1c8c0d', 'keep up with', 87517, 90144 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'kick off', 'kick off', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'kick off');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'kick off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'kick off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to start', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to start' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khởi động, kích hoạt', 'khởi động, kích hoạt', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9ba0019b-1061-4a9c-9db5-6e220edcbd07', 'kicked off', 550118, 554227 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'lay off', 'lay off', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'lay off');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'lay off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'lay off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop employing someone', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '454808c0-5677-4b9d-8635-7715cd2ab380') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop employing someone' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cho nghỉ việc', 'cho nghỉ việc', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '454808c0-5677-4b9d-8635-7715cd2ab380', 'laying off', 428929, 432013 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'lead to', 'lead to', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'lead to');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'lead to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'lead to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to cause', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1e700155-9e21-4d50-ae8b-0f4ce0661107') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to cause' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dẫn tới', 'dẫn tới', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1e700155-9e21-4d50-ae8b-0f4ce0661107', 'leads to', 22410, 25848 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let down', 'let down', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let down');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'let down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'let down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to disappoint', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '34309a6c-a2e0-424e-84f4-9b7f866ec379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to disappoint' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm thất vọng, kéo lùi', 'làm thất vọng, kéo lùi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '34309a6c-a2e0-424e-84f4-9b7f866ec379', 'let down', 563052, 566026 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'let go of', 'let go of', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'let go of');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'let go of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'let go of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop holding', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2eba00c2-e575-4c6d-aa20-af67ddad6da9') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop holding' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'buông ra', 'buông ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2eba00c2-e575-4c6d-aa20-af67ddad6da9', 'letting go of', 283370, 287730 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'line up', 'line up', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'line up');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'line up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'line up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to match', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '80b84a66-5509-43e7-8a96-c07e0673f210') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to match' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khớp với, trùng với', 'khớp với, trùng với', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '80b84a66-5509-43e7-8a96-c07e0673f210', 'line up', 272095, 275895 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look after', 'look after', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look after');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'look after' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'look after' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to take care of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4b918488-d246-4cd1-ab86-50f72e409e2a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to take care of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chăm sóc, trông nom', 'chăm sóc, trông nom', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4b918488-d246-4cd1-ab86-50f72e409e2a', 'look after', 184500, 186900 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look for', 'look for', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look for');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'look for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'look for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to try to find', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '5e28580f-02cd-4270-98fd-7f55f69c6a70') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to try to find' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tìm kiếm', 'tìm kiếm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '5e28580f-02cd-4270-98fd-7f55f69c6a70', 'looking for', 229230, 233446 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look forward to', 'look forward to', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look forward to');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'look forward to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'look forward to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be excited about something coming', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '195cb183-311c-4350-ab21-296153068ef3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be excited about something coming' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mong được, háo hức chờ', 'mong được, háo hức chờ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '195cb183-311c-4350-ab21-296153068ef3', 'look forward to', 498431, 504201 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'look into', 'look into', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'look into');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'look into' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'look into' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to investigate', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to investigate' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tìm hiểu, nghiên cứu khả năng', 'tìm hiểu, nghiên cứu khả năng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e', 'look into', 61370, 66970 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make a difference', 'make a difference', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make a difference');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'make a difference' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make a difference' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to have a good effect', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '608a6e2d-120d-4f4e-a693-6262b045a7a3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to have a good effect' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tạo ra thay đổi, có tác động', 'tạo ra thay đổi, có tác động', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '608a6e2d-120d-4f4e-a693-6262b045a7a3', 'make a difference', 140980, 144280 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make fun of', 'make fun of', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make fun of');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'make fun of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make fun of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to laugh at someone unkindly', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8bf20ea2-cc94-4205-b35c-c6160a9425ff') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to laugh at someone unkindly' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chế giễu, trêu chọc', 'chế giễu, trêu chọc', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8bf20ea2-cc94-4205-b35c-c6160a9425ff', 'made fun of', 562930, 567524 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make sense', 'make sense', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make sense');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'make sense' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make sense' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be reasonable', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '84cbdb4a-6d9b-4f88-8b55-6e992c18e219') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be reasonable' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'có lý', 'có lý', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '84cbdb4a-6d9b-4f88-8b55-6e992c18e219', 'makes sense', 287512, 292050 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make sure', 'make sure', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make sure');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'make sure' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make sure' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to check that something happens', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to check that something happens' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đảm bảo, nhớ là phải', 'đảm bảo, nhớ là phải', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '84c4e7ff-bd9d-485c-9f9a-3a1cf837c49b', 'make sure', 171230, 177050 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make up', 'make up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'make up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to form a whole', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fa1fce29-0f0b-4485-8b29-fcd00547624a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to form a whole' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tạo nên, cấu thành', 'tạo nên, cấu thành', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fa1fce29-0f0b-4485-8b29-fcd00547624a', 'makes up', 66593, 70810 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'make up for', 'make up for', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'make up for');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'make up for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'make up for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to compensate', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '2e492a73-e7b8-44c1-8389-f80cb44218fd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to compensate' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bù lại', 'bù lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '2e492a73-e7b8-44c1-8389-f80cb44218fd', 'make up for', 464564, 467967 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'mess up', 'mess up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'mess up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'mess up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'mess up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to make a mistake', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '349ff75f-3bd6-4fb8-8b44-b23a37b789b3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to make a mistake' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'làm sai, làm rối tung', 'làm sai, làm rối tung', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '349ff75f-3bd6-4fb8-8b44-b23a37b789b3', 'messed up', 148280, 151352 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'miss out on', 'miss out on', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'miss out on');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'miss out on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'miss out on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to lose the chance of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to lose the chance of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bỏ lỡ', 'bỏ lỡ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578', 'miss out on', 438731, 446040 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'mix up', 'mix up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'mix up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'mix up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'mix up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to confuse', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '0b06a97e-2664-4445-97ba-6eab111b5850') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to confuse' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhầm lẫn với nhau', 'nhầm lẫn với nhau', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '0b06a97e-2664-4445-97ba-6eab111b5850', 'mixed up', 236621, 238801 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'more or less', 'more or less', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'more or less');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'more or less' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'more or less' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to some degree', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c2056ab1-90f7-49dc-b6e8-c23f3419aafb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to some degree' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ít nhiều', 'ít nhiều', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c2056ab1-90f7-49dc-b6e8-c23f3419aafb', 'more or less', 193057, 195977 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'move on', 'move on', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'move on');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'move on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'move on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to start a new part of life', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'dcf49db1-6c32-4270-9bbd-98bd8f21f604') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to start a new part of life' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bước tiếp, quên chuyện cũ', 'bước tiếp, quên chuyện cũ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'dcf49db1-6c32-4270-9bbd-98bd8f21f604', 'moving on', 102440, 112530 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no big deal', 'no big deal', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no big deal');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'no big deal' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'no big deal' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'not important', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '349ff75f-3bd6-4fb8-8b44-b23a37b789b3') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'not important' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chuyện nhỏ thôi', 'chuyện nhỏ thôi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '349ff75f-3bd6-4fb8-8b44-b23a37b789b3', 'no big deal', 151352, 154130 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'no matter what', 'no matter what', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'no matter what');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'no matter what' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'no matter what' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'whatever happens', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'whatever happens' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dù thế nào đi nữa', 'dù thế nào đi nữa', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '6eb5604c-30f3-404a-b2a4-5e72f67ddb9e', 'No matter what', 362890, 367267 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on average', 'on average', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on average');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'on average' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'on average' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'usually, as a typical amount', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '0d9def83-4410-457c-8a81-89e81386ec89') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'usually, as a typical amount' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'trung bình', 'trung bình', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '0d9def83-4410-457c-8a81-89e81386ec89', 'on average', 268214, 273268 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on purpose', 'on purpose', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on purpose');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'on purpose' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'on purpose' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'intentionally', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '7391102b-e3dc-4703-9c0d-f71b28c378f6') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'intentionally' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cố ý', 'cố ý', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '7391102b-e3dc-4703-9c0d-f71b28c378f6', 'on purpose', 610810, 616490 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on the go', 'on the go', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on the go');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'on the go' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'on the go' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'while travelling or busy', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'while travelling or busy' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khi đang di chuyển, lúc bận rộn', 'khi đang di chuyển, lúc bận rộn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '94bc9b3a-7cd1-44ed-ae5c-d2ad432fa66e', 'on the go', 235645, 240557 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on the other hand', 'on the other hand', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on the other hand');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'on the other hand' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'on the other hand' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'from another side', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'from another side' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mặt khác', 'mặt khác', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd5c9224a-c033-4bab-8eed-a75daad50d8e', 'On the other hand', 637958, 641638 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'on top of', 'on top of', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'on top of');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'on top of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'on top of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'on the surface of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a195731e-909c-4e45-b4f2-eba8c272323b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'on the surface of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ở bên trên', 'ở bên trên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a195731e-909c-4e45-b4f2-eba8c272323b', 'on top of', 227743, 232681 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'once and for all', 'once and for all', 'phrase', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'once and for all');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'once and for all' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'once and for all' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'finally and completely', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4dc83118-f218-41f3-b32b-ac67c0dd916d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'finally and completely' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dứt điểm một lần cho xong', 'dứt điểm một lần cho xong', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4dc83118-f218-41f3-b32b-ac67c0dd916d', 'once and for all', 514218, 520046 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'once in a while', 'once in a while', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'once in a while');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'once in a while' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'once in a while' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'sometimes', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '0e8ea153-334e-48fd-9d4f-e3114f270777') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'sometimes' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thỉnh thoảng', 'thỉnh thoảng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '0e8ea153-334e-48fd-9d4f-e3114f270777', 'once in a while', 50020, 55219 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'out of the blue', 'out of the blue', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'out of the blue');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'out of the blue' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'out of the blue' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'unexpected', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '14cce222-9d97-4c52-9468-68f4cc231b79') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'unexpected' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đường đột, không báo trước', 'đường đột, không báo trước', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '14cce222-9d97-4c52-9468-68f4cc231b79', 'out of the blue', 734831, 739043 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pass away', 'pass away', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pass away');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'pass away' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'pass away' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to die', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to die' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'qua đời', 'qua đời', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '002aaf1f-3b5e-489f-8b4f-314b16bb6a8c', 'passed away', 127056, 129124 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pay off', 'pay off', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pay off');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'pay off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'pay off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to bring a good result', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '735fe202-3150-49ff-aa24-81baaccd4fdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to bring a good result' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'được đền đáp, có kết quả', 'được đền đáp, có kết quả', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '735fe202-3150-49ff-aa24-81baaccd4fdb', 'pay off', 352260, 358590 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'peace of mind', 'peace of mind', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'peace of mind');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'peace of mind' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'peace of mind' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'a feeling of not worrying', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a2457b5-d321-47dc-8398-3096d9f9f04a') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'a feeling of not worrying' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sự yên tâm', 'sự yên tâm', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4a2457b5-d321-47dc-8398-3096d9f9f04a', 'peace of mind', 526351, 529121 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pick up', 'pick up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pick up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'pick up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'pick up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to notice', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to notice' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'để ý, nhận ra (pick up on)', 'để ý, nhận ra (pick up on)', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9', 'picking up', 163197, 167792 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pile up', 'pile up', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pile up');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'pile up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'pile up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to increase into a large amount', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a944f9f6-af21-4fc8-9a93-4d49fcff406d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to increase into a large amount' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chất đống, dồn lại', 'chất đống, dồn lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a944f9f6-af21-4fc8-9a93-4d49fcff406d', 'pile up', 67956, 69897 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'point of view', 'point of view', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'point of view');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'point of view' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'point of view' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'a way of seeing something', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4eb364c0-30ca-4e42-9767-a7731a13ba8c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'a way of seeing something' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'góc nhìn', 'góc nhìn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4eb364c0-30ca-4e42-9767-a7731a13ba8c', 'point of view', 119674, 126529 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'point out', 'point out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'point out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'point out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'point out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to say so that people notice', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to say so that people notice' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chỉ ra', 'chỉ ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd5c9224a-c033-4bab-8eed-a75daad50d8e', 'pointed out', 592110, 596278 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'pull out', 'pull out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'pull out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'pull out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'pull out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to remove by pulling', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8752cd7c-bc79-4d93-8359-a27aa0053d9f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to remove by pulling' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'rút ra, nhổ ra', 'rút ra, nhổ ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8752cd7c-bc79-4d93-8359-a27aa0053d9f', 'pull out', 237530, 240539 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'put on', 'put on', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'put on');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'put on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'put on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to give a duty to someone', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd3065ffb-2060-4bdb-9fea-4c8056266fac') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to give a duty to someone' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đặt (gánh nặng) lên', 'đặt (gánh nặng) lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd3065ffb-2060-4bdb-9fea-4c8056266fac', 'put on', 266570, 270770 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'put out', 'put out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'put out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'put out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'put out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to place something for use', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1d11f3df-6527-4560-8ffa-3bf3ebc8525f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to place something for use' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bày ra, để sẵn', 'bày ra, để sẵn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1d11f3df-6527-4560-8ffa-3bf3ebc8525f', 'put out', 437570, 440645 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'put together', 'put together', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'put together');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'put together' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'put together' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to combine', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e0a92212-7c27-4ac5-a4ac-3114e5e5b516') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to combine' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ghép lại với nhau', 'ghép lại với nhau', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'e0a92212-7c27-4ac5-a4ac-3114e5e5b516', 'put together', 33323, 39008 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'rely on', 'rely on', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'rely on');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'rely on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'rely on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to depend on', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '14cce222-9d97-4c52-9468-68f4cc231b79') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to depend on' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dựa vào', 'dựa vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '14cce222-9d97-4c52-9468-68f4cc231b79', 'rely on', 287300, 293973 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'run away', 'run away', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'run away');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'run away' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'run away' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to escape', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c6284914-13a4-4dd9-8987-ed002005f45e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to escape' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bỏ chạy', 'bỏ chạy', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c6284914-13a4-4dd9-8987-ed002005f45e', 'run away', 133620, 138483 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'run into', 'run into', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'run into');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'run into' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'run into' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to hit while moving', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to hit while moving' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đụng vào nhau', 'đụng vào nhau', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd54c4001-d9a9-4c7e-98d5-66e47df3d1bc', 'running into', 305610, 308880 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'second thought', 'second thought', 'phrase', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'second thought');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'second thought' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'second thought' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'without thinking again', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '661d9a66-94e0-4119-8908-ac4665b20d9d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'without thinking again' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'không chút do dự', 'không chút do dự', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '661d9a66-94e0-4119-8908-ac4665b20d9d', 'second thought', 180816, 183983 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'set in', 'set in', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'set in');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'set in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'set in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to begin and stay', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8530370e-58ce-4b8f-8440-3de9255852fb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to begin and stay' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bắt đầu ập tới', 'bắt đầu ập tới', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8530370e-58ce-4b8f-8440-3de9255852fb', 'set in', 216040, 219810 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'set off', 'set off', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'set off');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'set off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'set off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to make something start', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9ba0019b-1061-4a9c-9db5-6e220edcbd07') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to make something start' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'kích hoạt, làm xảy ra', 'kích hoạt, làm xảy ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9ba0019b-1061-4a9c-9db5-6e220edcbd07', 'set off', 448799, 454320 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'set out', 'set out', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'set out');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'set out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'set out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to start with a goal', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a27472ca-41a6-40fa-96cd-c9a94f533ec8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to start with a goal' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bắt tay vào, khởi sự', 'bắt tay vào, khởi sự', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a27472ca-41a6-40fa-96cd-c9a94f533ec8', 'set out', 481850, 487450 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'set up', 'set up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'set up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'set up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'set up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to build or arrange', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '3db6d11a-45ec-4c7f-828e-ec5581934049') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to build or arrange' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dựng lên, lập ra', 'dựng lên, lập ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '3db6d11a-45ec-4c7f-828e-ec5581934049', 'set up', 123852, 129109 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'show off', 'show off', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'show off');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'show off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'show off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to let people see something proudly', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '60e36928-e61e-4c2a-b4d8-203e99a29e0e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to let people see something proudly' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'khoe ra', 'khoe ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '60e36928-e61e-4c2a-b4d8-203e99a29e0e', 'show off', 366680, 373950 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'show up', 'show up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'show up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'show up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'show up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to appear', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a44c6800-e259-4f0f-b4c6-f69f37035bdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to appear' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xuất hiện', 'xuất hiện', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a44c6800-e259-4f0f-b4c6-f69f37035bdb', 'shows up', 97491, 102498 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'shut down', 'shut down', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'shut down');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'shut down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'shut down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to close', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to close' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đóng, chặn lại', 'đóng, chặn lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd4848c7c-ffa5-4c3e-b1c6-b89fe66a9578', 'shut down', 393870, 398090 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'side effect', 'side effect', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'side effect');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'side effect' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'side effect' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'an extra result', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'an extra result' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tác dụng phụ, hệ quả kèm theo', 'tác dụng phụ, hệ quả kèm theo', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379', 'side effect', 507650, 509890 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sign up', 'sign up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sign up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'sign up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'sign up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to join by giving your name', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '537e0b85-7989-4056-aea6-b9dc145a1658') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to join by giving your name' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đăng ký', 'đăng ký', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '537e0b85-7989-4056-aea6-b9dc145a1658', 'sign up', 72240, 77640 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sit down', 'sit down', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sit down');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'sit down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'sit down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to take a seat', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '735fe202-3150-49ff-aa24-81baaccd4fdb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to take a seat' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ngồi xuống', 'ngồi xuống', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '735fe202-3150-49ff-aa24-81baaccd4fdb', 'sat down', 32681, 37260 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'slow down', 'slow down', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'slow down');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'slow down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'slow down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become slower', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f3be5633-3a2d-4488-85c9-bfac1f219738') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become slower' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chậm lại', 'chậm lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f3be5633-3a2d-4488-85c9-bfac1f219738', 'slowing down', 187348, 190080 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'so far', 'so far', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'so far');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'so far' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'so far' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'until now', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'cfe7c467-4d86-46a6-82a9-47baf6b0953b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'until now' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cho tới giờ', 'cho tới giờ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'cfe7c467-4d86-46a6-82a9-47baf6b0953b', 'so far', 323010, 327556 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sooner or later', 'sooner or later', 'phrase', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sooner or later');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'sooner or later' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'sooner or later' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'at some time', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'at some time' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'sớm muộn gì', 'sớm muộn gì', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379', 'Sooner or later', 318730, 322530 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'split up', 'split up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'split up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'split up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'split up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to end a relationship', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd5c9224a-c033-4bab-8eed-a75daad50d8e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to end a relationship' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chia tay', 'chia tay', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd5c9224a-c033-4bab-8eed-a75daad50d8e', 'split up', 493781, 496619 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stand for', 'stand for', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stand for');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'stand for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'stand for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to mean, as initials', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '7c25cd46-51a9-4b7f-a7a8-0b0abaa67195') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to mean, as initials' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'là viết tắt của', 'là viết tắt của', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '7c25cd46-51a9-4b7f-a7a8-0b0abaa67195', 'stands for', 375346, 380186 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stand out', 'stand out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stand out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'stand out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'stand out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be easy to notice', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'ed2c4d48-5525-4f1a-a187-0d34588b7f2e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be easy to notice' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nổi bật', 'nổi bật', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'ed2c4d48-5525-4f1a-a187-0d34588b7f2e', 'stand out', 57990, 62580 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stand up for', 'stand up for', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stand up for');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'stand up for' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'stand up for' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to defend', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a020cf26-a4e6-4dd8-9687-4e3e6046f4c8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to defend' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'đứng lên bảo vệ', 'đứng lên bảo vệ', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a020cf26-a4e6-4dd8-9687-4e3e6046f4c8', 'stood up for', 134803, 140990 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'start off', 'start off', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'start off');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'start off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'start off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to begin', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd1812c45-1ed1-477b-b3c6-e4d1f835061b') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to begin' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'mở đầu bằng', 'mở đầu bằng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd1812c45-1ed1-477b-b3c6-e4d1f835061b', 'Start off', 225641, 228670 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'step up', 'step up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'step up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'step up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'step up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to come forward', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8752cd7c-bc79-4d93-8359-a27aa0053d9f') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to come forward' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bước lên', 'bước lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8752cd7c-bc79-4d93-8359-a27aa0053d9f', 'step up', 135721, 138920 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stick to', 'stick to', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stick to');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'stick to' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'stick to' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stay attached to', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '5ea16be0-14c4-4642-adf2-b84aafa6131c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stay attached to' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dính vào', 'dính vào', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '5ea16be0-14c4-4642-adf2-b84aafa6131c', 'stuck to', 221859, 225905 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'stick with', 'stick with', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'stick with');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'stick with' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'stick with' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stay with', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'e7f0a967-0da2-47b9-94fe-95ba2a102372') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stay with' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ở lại cùng, bám theo', 'ở lại cùng, bám theo', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'e7f0a967-0da2-47b9-94fe-95ba2a102372', 'Stick with', 9570, 14450 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'sum up', 'sum up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'sum up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'sum up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'sum up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to give the main points', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'c9634f43-7154-43eb-bdc6-804edd5173f8') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to give the main points' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tóm gọn lại', 'tóm gọn lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'c9634f43-7154-43eb-bdc6-804edd5173f8', 'sums up', 333310, 335793 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take advantage of', 'take advantage of', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take advantage of');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'take advantage of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take advantage of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to make use of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fa7a8f91-e286-4076-8ddc-46259ef79b38') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to make use of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tận dụng', 'tận dụng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fa7a8f91-e286-4076-8ddc-46259ef79b38', 'taking advantage of', 402116, 408070 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take care of', 'take care of', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take care of');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'take care of' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take care of' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to look after', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '7bcfb1f3-421f-4d73-9335-a95d4ee72cb4') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to look after' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chăm sóc', 'chăm sóc', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '7bcfb1f3-421f-4d73-9335-a95d4ee72cb4', 'taking care of', 5278, 8484 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take in', 'take in', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take in');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'take in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to understand and remember', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9fa02053-4814-424b-b368-446b1a16f939') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to understand and remember' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tiếp thu, nắm được', 'tiếp thu, nắm được', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9fa02053-4814-424b-b368-446b1a16f939', 'take in', 141197, 147170 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take off', 'take off', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take off');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'take off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to remove clothing', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '3ddce09f-7b5a-425f-9438-3cb9e1283b10') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to remove clothing' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'cởi ra', 'cởi ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '3ddce09f-7b5a-425f-9438-3cb9e1283b10', 'takes off', 103120, 106947 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take on', 'take on', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take on');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'take on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to accept something', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '14cce222-9d97-4c52-9468-68f4cc231b79') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to accept something' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhận lấy, gánh lấy', 'nhận lấy, gánh lấy', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '14cce222-9d97-4c52-9468-68f4cc231b79', 'take on', 631477, 635481 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take over', 'take over', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take over');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'take over' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take over' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to take control', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'b1374569-d44f-4dfc-a0ff-e59ef984fd6d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to take control' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nhảy vào nắm quyền', 'nhảy vào nắm quyền', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'b1374569-d44f-4dfc-a0ff-e59ef984fd6d', 'took over', 138629, 143683 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take part in', 'take part in', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take part in');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'take part in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take part in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to join in', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a7f35f3c-8437-438c-82d5-d6117f670ee4') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to join in' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tham gia', 'tham gia', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a7f35f3c-8437-438c-82d5-d6117f670ee4', 'take part in', 418174, 424050 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take place', 'take place', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take place');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'take place' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take place' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to happen', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to happen' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'diễn ra', 'diễn ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'f00e33b8-d080-4f8e-b8d8-cefe9274e5f9', 'takes place', 459767, 463165 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'take up', 'take up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'take up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'take up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'take up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to use time or space', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '84cbdb4a-6d9b-4f88-8b55-6e992c18e219') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to use time or space' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'chiếm mất, tốn', 'chiếm mất, tốn', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '84cbdb4a-6d9b-4f88-8b55-6e992c18e219', 'take up', 217948, 223290 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'think about', 'think about', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'think about');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'think about' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'think about' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to consider', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4a04718d-aca1-4f69-b103-e1a4ff4faebc') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to consider' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'nghĩ về', 'nghĩ về', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4a04718d-aca1-4f69-b103-e1a4ff4faebc', 'thinking about', 368454, 371024 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'throw away', 'throw away', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'throw away');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'throw away' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'throw away' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to get rid of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '37e5a50a-658c-4201-96c8-470a90dc9dbd') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to get rid of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vứt đi', 'vứt đi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '37e5a50a-658c-4201-96c8-470a90dc9dbd', 'throw away', 251427, 256227 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'trial and error', 'trial and error', 'phrase', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'trial and error');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'trial and error' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'trial and error' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'trying until it works', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'trying until it works' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thử đi thử lại, vừa làm vừa sửa', 'thử đi thử lại, vừa làm vừa sửa', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'fe8ff6af-a9ca-49ca-ae15-7d7c10b4a379', 'trial and error', 649890, 654330 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'try out', 'try out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'try out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'try out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'try out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to test something', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'a2dd8ade-d321-4ccf-85d1-a611ac9b0f79') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to test something' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ăn thử, dùng thử', 'ăn thử, dùng thử', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'a2dd8ade-d321-4ccf-85d1-a611ac9b0f79', 'try out', 97964, 101950 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn down', 'turn down', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn down');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'turn down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to reduce', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '80b84a66-5509-43e7-8a96-c07e0673f210') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to reduce' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vặn nhỏ, giảm bớt', 'vặn nhỏ, giảm bớt', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '80b84a66-5509-43e7-8a96-c07e0673f210', 'turn down', 418003, 421551 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn into', 'turn into', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn into');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'turn into' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn into' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '5a1709ff-d2c4-468c-9c85-d4ae3e103c13') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'biến thành', 'biến thành', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '5a1709ff-d2c4-468c-9c85-d4ae3e103c13', 'turn into', 273390, 278310 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn off', 'turn off', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn off');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'turn off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop working', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4dc83118-f218-41f3-b32b-ac67c0dd916d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop working' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'tắt đi', 'tắt đi', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4dc83118-f218-41f3-b32b-ac67c0dd916d', 'turned off', 255328, 259770 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn on', 'turn on', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn on');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'turn on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to start working', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4dc83118-f218-41f3-b32b-ac67c0dd916d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to start working' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'bật lên', 'bật lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4dc83118-f218-41f3-b32b-ac67c0dd916d', 'turn on', 259770, 263580 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn out', 'turn out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'turn out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to be discovered to be', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '4eb364c0-30ca-4e42-9767-a7731a13ba8c') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to be discovered to be' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hoá ra', 'hoá ra', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '4eb364c0-30ca-4e42-9767-a7731a13ba8c', 'turns out', 198670, 205302 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'turn up', 'turn up', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'turn up');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'turn up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'turn up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to increase', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '60e36928-e61e-4c2a-b4d8-203e99a29e0e') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to increase' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'vặn to, tăng lên', 'vặn to, tăng lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '60e36928-e61e-4c2a-b4d8-203e99a29e0e', 'turn up', 652025, 659346 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'use up', 'use up', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'use up');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'use up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'use up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to use all of', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '8530370e-58ce-4b8f-8440-3de9255852fb') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to use all of' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'dùng hết', 'dùng hết', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '8530370e-58ce-4b8f-8440-3de9255852fb', 'use up', 147757, 151717 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wake up', 'wake up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wake up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'wake up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'wake up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop sleeping', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9fa02053-4814-424b-b368-446b1a16f939') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop sleeping' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'thức dậy', 'thức dậy', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9fa02053-4814-424b-b368-446b1a16f939', 'wake up', 131090, 134170 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'warm up', 'warm up', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'warm up');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'warm up' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'warm up' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to become warm', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'be3b8bee-e7c9-4609-a3bc-7e3655de25f6') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to become warm' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'ấm lên', 'ấm lên', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'be3b8bee-e7c9-4609-a3bc-7e3655de25f6', 'warms up', 86750, 90250 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wear off', 'wear off', 'phrasal_verb', 'C1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wear off');
UPDATE lex_entries SET cefr = 'C1' WHERE norm = 'wear off' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'wear off' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to stop having an effect', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '5aaa7c66-186d-4215-87af-6b8e8ce6d87d') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to stop having an effect' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'hết tác dụng', 'hết tác dụng', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '5aaa7c66-186d-4215-87af-6b8e8ce6d87d', 'wears off', 471850, 474890 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'wipe out', 'wipe out', 'phrasal_verb', 'B2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'wipe out');
UPDATE lex_entries SET cefr = 'B2' WHERE norm = 'wipe out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'wipe out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to destroy completely', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '1093e7aa-858f-4bc6-8d59-6be54375e875') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to destroy completely' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'quét sạch, tiêu diệt hết', 'quét sạch, tiêu diệt hết', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '1093e7aa-858f-4bc6-8d59-6be54375e875', 'wiped out', 326826, 329662 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'work on', 'work on', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'work on');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'work on' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'work on' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to spend effort on', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9fa02053-4814-424b-b368-446b1a16f939') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to spend effort on' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'xử lý, suy nghĩ để giải quyết', 'xử lý, suy nghĩ để giải quyết', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9fa02053-4814-424b-b368-446b1a16f939', 'work on', 127901, 131090 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'work out', 'work out', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'work out');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'work out' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'work out' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to solve', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '9fa02053-4814-424b-b368-446b1a16f939') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to solve' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'giải ra, tìm ra cách', 'giải ra, tìm ra cách', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '9fa02053-4814-424b-b368-446b1a16f939', 'work out', 159250, 163850 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'write down', 'write down', 'phrasal_verb', 'A2', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'write down');
UPDATE lex_entries SET cefr = 'A2' WHERE norm = 'write down' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'write down' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to put on paper', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = 'd617c6ce-536e-4758-962c-2531461eea02') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to put on paper' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'viết ra, ghi lại', 'viết ra, ghi lại', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', 'd617c6ce-536e-4758-962c-2531461eea02', 'written down', 168704, 172151 FROM s;
INSERT INTO lex_entries (lemma, norm, kind, cefr, source) SELECT 'zoom in', 'zoom in', 'phrasal_verb', 'B1', 'claude' WHERE NOT EXISTS (SELECT 1 FROM lex_entries WHERE norm = 'zoom in');
UPDATE lex_entries SET cefr = 'B1' WHERE norm = 'zoom in' AND kind <> 'word' AND cefr IS NULL;
WITH e AS (SELECT id FROM lex_entries WHERE norm = 'zoom in' AND kind <> 'word' ORDER BY id LIMIT 1),
 s AS (INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, source, reviewed)
   SELECT e.id, coalesce((SELECT max(ord) FROM lex_senses x WHERE x.entry_id = e.id), 0) + 1, 'phrase', 'to look closer', 'claude', false FROM e
   WHERE EXISTS (SELECT 1 FROM el_lessons WHERE id = '80b84a66-5509-43e7-8a96-c07e0673f210') AND NOT EXISTS (SELECT 1 FROM lex_senses x WHERE x.entry_id = e.id AND x.gloss_en = 'to look closer' AND x.source = 'claude')
   RETURNING id, entry_id),
 t AS (INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source, reviewed) SELECT id, 'vi-VN', 'phóng to', 'phóng to', 'claude', false FROM s)
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, surface, start_ms, end_ms) SELECT entry_id, id, 'el_lesson', '80b84a66-5509-43e7-8a96-c07e0673f210', 'zooming in', 87067, 89020 FROM s;
COMMIT;
