-- Questions a first or second grader could answer (every, everyone, little, important, glass of water) leave the daily
-- session: clips, and words typed from an Intensive sentence. The Intensive lessons themselves do not change.
-- Clips are hidden from the practice bank too (practice_hidden_clips, content).
-- Runs once: a second run would hide again what staff put back.
-- Rollback: rollback/2027-04-06_hide_first_grade_words.down.sql
UPDATE learn_items i SET state = 'retired', hidden_at = now(), date_updated = now()
FROM (VALUES
	('clip', '32caef5f-8611-4a96-918a-d9f9c977466f'::uuid, ''),
	('clip', '3ddcccd0-1847-4036-86d1-67119cfe67ee'::uuid, ''),
	('clip', '441abde4-32b2-4308-8cf1-ddac6906e434'::uuid, ''),
	('clip', '4ce2f8ed-0bb2-4edd-a8a4-29bf3c088ee0'::uuid, ''),
	('clip', '57c655f7-492d-4860-a88c-fa998744fcfe'::uuid, ''),
	('clip', 'c28d074c-9013-4ea9-8444-0ca860e2a3db'::uuid, ''),
	('clip', 'dae36f18-0c5c-4bde-9d4f-a27d085a1f2b'::uuid, ''),
	('il_trap', '07a831f2-98fa-474f-a21e-a9de902599ed'::uuid, 'every'),
	('il_trap', '082f2ed9-b75b-4e9f-9a91-6d12c8d017c0'::uuid, 'every'),
	('il_trap', '0ba9d347-6d15-40a2-9f49-de7a65d00435'::uuid, 'important'),
	('il_trap', '0f486d9c-cef4-4aa9-af57-a981772c1a6e'::uuid, 'little'),
	('il_trap', '2b31ddde-9762-4772-8477-0e39b6b56782'::uuid, 'everyone'),
	('il_trap', '2c86df70-50c2-4586-b5ea-37a8d03db7e8'::uuid, 'every'),
	('il_trap', '32ee334d-4dc6-4f44-b248-16b9bb0a86fa'::uuid, 'every'),
	('il_trap', '3bc352cb-eda7-42e5-bce0-3e1d0786ad44'::uuid, 'chocolate'),
	('il_trap', '3c4a4051-f9a3-43ca-a1be-639daa6cc506'::uuid, 'every'),
	('il_trap', '3d412df7-1196-4bdd-b072-4a0bc58e8e3f'::uuid, 'everything'),
	('il_trap', '44249330-90de-4686-8c0c-bf3661bf72b6'::uuid, 'important'),
	('il_trap', '4c7b0386-0cc1-4fa6-b444-78eec9c3b5d7'::uuid, 'every'),
	('il_trap', '5f76c78d-08ef-4e69-8d80-7a1ac891ad25'::uuid, 'everything'),
	('il_trap', '64a1d4d2-8996-4a5c-8274-312a3ce72f94'::uuid, 'little'),
	('il_trap', '667dcc0a-8855-49ca-beb3-51b1c6960ecc'::uuid, 'chocolate'),
	('il_trap', '673d5428-17c8-4298-92a2-75b0f85e7898'::uuid, 'important'),
	('il_trap', '70e473ad-ba0a-476d-82e4-119354510e0d'::uuid, 'everyone'),
	('il_trap', '77a92a5b-8567-4d46-b45d-b2795f3670d3'::uuid, 'everyone'),
	('il_trap', '7dd8ebc0-649a-40c9-bd7b-5d5124e50991'::uuid, 'orange'),
	('il_trap', '8ce5fdae-cbdc-49af-96ab-05085548b0b5'::uuid, 'every'),
	('il_trap', '8d4f13a0-3292-4284-bce3-9eab48b4c5a9'::uuid, 'every'),
	('il_trap', '92c5e396-943a-486a-a62f-2c812e53b1bd'::uuid, 'every'),
	('il_trap', '9348de59-76c4-4db8-885a-3f7b5e57beb6'::uuid, 'important'),
	('il_trap', '9c580972-3d0f-4a81-b72f-601e7cf8a060'::uuid, 'important'),
	('il_trap', 'b0395c1d-e130-4014-8f6b-438360a944a0'::uuid, 'every'),
	('il_trap', 'ba3d62a6-fcd9-4e29-9b9d-ec95a549a245'::uuid, 'little'),
	('il_trap', 'd3666bca-50db-4c96-b309-72bb0299dc7a'::uuid, 'everything'),
	('il_trap', 'd8964639-4c6e-43a5-acff-227178cd94ac'::uuid, 'every'),
	('il_trap', 'df33bf71-6e5a-4ee9-a66b-bd86a4014644'::uuid, 'every'),
	('il_trap', 'e62ac93f-fe40-49a9-bef4-62bf48d36739'::uuid, 'everything'),
	('il_trap', 'ee5a851b-82f8-432c-bed5-2bee4b330e91'::uuid, 'city'),
	('il_trap', 'ffdc1e58-1466-4598-bdb7-ee0158350e98'::uuid, 'butter')
) AS v(source, source_id, source_key)
WHERE i.source = v.source AND i.source_id = v.source_id AND i.source_key = v.source_key AND i.state = 'practice';
