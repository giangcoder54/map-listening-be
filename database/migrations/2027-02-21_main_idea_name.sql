-- Skill M1 was named like a diagnosis ("Chưa lấy được ý chính"), which reads wrong beside a percent on the result
-- screens ("... 38% → 28%"). It is a skill name, like the other groups. Only the old wording is replaced.
UPDATE diag_group_translations SET name = 'Ý chính'
WHERE group_code = 'M1' AND lang = 'vi-VN' AND name = 'Chưa lấy được ý chính';
UPDATE diag_group_translations SET name = 'Main idea'
WHERE group_code = 'M1' AND lang = 'en-US' AND name = 'Missing the main idea';
