-- Clips asking one everyday word said clearly (wait, bed, school, friends) leave the daily session. A common word whose
-- sounds are swallowed (family, probably, comfortable) stays. Hidden from the practice bank too (practice_hidden_clips, content).
-- Runs once: a second run would hide again what staff put back.
-- Rollback: rollback/2027-04-04_hide_plain_word_clips.down.sql
UPDATE learn_items i SET state = 'retired', hidden_at = now(), date_updated = now()
FROM (VALUES
	('1a27a565-e851-4688-8e1f-756b98a4bd2f'::uuid),
	('278aec55-83c3-4a05-ab10-c0c9bf79795a'::uuid),
	('4ef0f1b0-1c10-49df-bc07-6b74e193b314'::uuid),
	('5a0f7c61-d582-45d8-aec8-91ce57ae70f7'::uuid),
	('6298ca4d-aec3-4ded-b82e-04ec44c5475d'::uuid),
	('6304471d-c21f-419f-89d7-299b62b50566'::uuid),
	('729fbf17-a168-4066-a4fc-cf3cd641e12a'::uuid),
	('77804e6e-fac1-4c99-b88c-662b3215c2ab'::uuid),
	('8c697a86-5ecf-4f0a-9fa4-2bca21da4571'::uuid),
	('9af0b686-0190-4e38-ada6-372f593b4192'::uuid),
	('bd93878c-e3cc-419f-8f05-469fcbc9b154'::uuid),
	('c5d5570c-c7a5-45cb-99b0-20d5b394d072'::uuid),
	('c8a76c3e-91a2-45c1-8b46-007591902441'::uuid),
	('cc5d0b2e-cc1a-4951-b7f6-bfa02db632f4'::uuid),
	('d80320b7-85b5-4527-9231-17123c8307c3'::uuid),
	('e56b0f81-7177-47ac-982a-71e601736712'::uuid),
	('ee93d969-326a-4f92-a0fa-b9630f1fee82'::uuid)
) AS v(clip_id)
WHERE i.source = 'clip' AND i.source_id = v.clip_id AND i.state = 'practice';
