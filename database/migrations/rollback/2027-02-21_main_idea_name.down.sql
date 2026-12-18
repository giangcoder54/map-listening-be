-- Puts back the old wording of the M1 skill name (only where the new wording is still in place).
UPDATE diag_group_translations SET name = 'Chưa lấy được ý chính'
WHERE group_code = 'M1' AND lang = 'vi-VN' AND name = 'Ý chính';
UPDATE diag_group_translations SET name = 'Missing the main idea'
WHERE group_code = 'M1' AND lang = 'en-US' AND name = 'Main idea';
