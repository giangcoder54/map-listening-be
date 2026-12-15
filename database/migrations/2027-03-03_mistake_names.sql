-- A skill as the learner feels it: the mistake ("Hay bỏ sót âm cuối") instead of the skill ("Mất t/d và đuôi từ").
-- Learner screens show `mistake`, else `name`; the admin keeps `name`. The same words as the landing's list
-- (web i18n landing.mistakes). Safe to run again: a text the team wrote since is kept.
-- Rollback: rollback/2027-03-03_mistake_names.down.sql
ALTER TABLE diag_group_translations ADD COLUMN IF NOT EXISTS mistake text;

UPDATE diag_group_translations t SET mistake = v.mistake
FROM (VALUES
	('D1', 'vi-VN', 'Nghe một tràng, không tách được từ'),
	('D2', 'vi-VN', 'Biết từ nhưng nghe không ra'),
	('D3', 'vi-VN', 'Hay bỏ sót âm cuối'),
	('D4', 'vi-VN', 'Không nhận ra chữ t đọc thành đ'),
	('D5', 'vi-VN', 'Nhầm các từ nghe giống nhau'),
	('D6', 'vi-VN', 'Nghe nhầm số'),
	('M1', 'vi-VN', 'Nghe xong không nắm được ý chính'),
	('M3', 'vi-VN', 'Nghe sót chi tiết'),
	('M4', 'vi-VN', 'Không nhận ra người nói đổi ý'),
	('M5', 'vi-VN', 'Nói bằng từ khác là không nhận ra'),
	('M6', 'vi-VN', 'Không hiểu ý nói bóng gió'),
	('M7', 'vi-VN', 'Không theo kịp mạch nói'),
	('V1', 'vi-VN', 'Gặp nhiều từ chưa biết'),
	('V2', 'vi-VN', 'Biết từng từ, không hiểu cả cụm'),
	('D1', 'en-US', 'It sounds like one long word'),
	('D2', 'en-US', 'I know the word but can’t hear it'),
	('D3', 'en-US', 'I miss word endings'),
	('D4', 'en-US', 'I don’t catch a t that sounds like d'),
	('D5', 'en-US', 'I mix up words that sound alike'),
	('D6', 'en-US', 'I get numbers wrong'),
	('M1', 'en-US', 'I miss the main idea'),
	('M3', 'en-US', 'I miss the details'),
	('M4', 'en-US', 'I miss it when they change their mind'),
	('M5', 'en-US', 'I’m lost when they say it in other words'),
	('M6', 'en-US', 'I miss what they only hint at'),
	('M7', 'en-US', 'I lose the thread'),
	('V1', 'en-US', 'Too many words I don’t know'),
	('V2', 'en-US', 'I know each word, not the phrase')
) AS v(code, lang, mistake)
WHERE t.group_code = v.code AND t.lang = v.lang AND t.mistake IS NULL;
