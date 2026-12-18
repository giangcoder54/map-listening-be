BEGIN;
UPDATE lex_senses SET reviewed = true WHERE id = '90000000-0000-4000-8000-000000000043';
INSERT INTO video_lines (id, source_video_id, start_ms, end_ms, text, kind, origin, verified)
VALUES
('90000000-0000-4000-8000-000000000047','90000000-0000-4000-8000-000000000011',5000,6400,'We sat on the river bank.','sentence','edit',true),
('90000000-0000-4000-8000-000000000048','90000000-0000-4000-8000-000000000011',9100,10500,'They walked along the bank.','sentence','edit',true);
UPDATE lex_occurrences SET source_video_id = '90000000-0000-4000-8000-000000000011',
    line_id = '90000000-0000-4000-8000-000000000047', start_ms = 5000, end_ms = 6400
WHERE id = '90000000-0000-4000-8000-000000000045';
UPDATE lex_occurrences SET source_video_id = '90000000-0000-4000-8000-000000000011',
    line_id = '90000000-0000-4000-8000-000000000048', start_ms = 9100, end_ms = 10500
WHERE id = '90000000-0000-4000-8000-000000000046';
INSERT INTO lex_entries (id, lemma, norm, kind, source) VALUES
('90000000-0000-4000-8000-000000000049','table','table','word','qa'),
('90000000-0000-4000-8000-000000000050','stone','stone','word','qa');
INSERT INTO lex_senses (id, entry_id, ord, pos, gloss_en, source) VALUES
('90000000-0000-4000-8000-000000000051','90000000-0000-4000-8000-000000000049',1,'noun','table','qa'),
('90000000-0000-4000-8000-000000000052','90000000-0000-4000-8000-000000000050',1,'noun','stone','qa');
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, source) VALUES
('90000000-0000-4000-8000-000000000043','vi-VN','bờ sông','bờ sông','qa'),
('90000000-0000-4000-8000-000000000051','vi-VN','cái bàn','cái bàn','qa'),
('90000000-0000-4000-8000-000000000052','vi-VN','hòn đá','hòn đá','qa');
COMMIT;
