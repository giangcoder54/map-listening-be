-- Clip questions that are too easy leave the daily session: a word everyone knows (bad, dog), a set phrase read
-- without listening (let me, this year), or a line cut short. The same clips are hidden from the practice bank by
-- practice_hidden_clips, which ships as content. Same as "hide" in the admin (lib/level/itemReview.ts).
-- Runs once: a second run would hide again what staff put back.
-- Rollback: rollback/2027-04-03_hide_too_easy_clips.down.sql
UPDATE learn_items i SET state = 'retired', hidden_at = now(), date_updated = now()
FROM (VALUES
	('29170f02-4bc2-49f5-9699-ce80f6ec7843'::uuid),
	('2a209207-9b38-41dd-8ad2-dbb1b1cc662e'::uuid),
	('2a8c46fe-46f4-4529-b553-bd0c77f00967'::uuid),
	('35e494d1-c4c8-40cb-8b4e-8935e5a7fa9f'::uuid),
	('4302f35e-a9a5-45bb-a16d-a8b0484150d8'::uuid),
	('48c4f76c-6af4-45c4-a6c5-26097f08c9f8'::uuid),
	('4b7eea51-5411-48fb-9e16-4ab9aab5b706'::uuid),
	('56b22537-31b6-4b45-bfcc-68e83f8444d6'::uuid),
	('5e7352ca-b7c7-4f7a-82b8-703e979c3861'::uuid),
	('63e2c15b-3541-4695-9a18-dacd9b342de4'::uuid),
	('66f6031c-f4b1-4ff5-8d2b-2b40b788caf9'::uuid),
	('6d39e3c5-30e5-4d7b-8442-054cfa671966'::uuid),
	('6f92e5c8-cf45-44ac-a9e3-30b6630df90f'::uuid),
	('70bd7ed7-2f43-4bc2-8ba4-2bef653f79eb'::uuid),
	('76c3a5d8-a7d0-4432-aca1-b0907b426a64'::uuid),
	('77ffcaa3-76c9-4a84-b6f4-2494316e07a7'::uuid),
	('8dc50075-d195-424d-9478-993f6edcc4c5'::uuid),
	('8f424add-95bd-4c7b-9c1a-80dc36f06e80'::uuid),
	('905a23f2-a05d-453a-a313-ab574c29b70c'::uuid),
	('9710d408-67d6-4a2c-a8f5-a6a40ecfa1d8'::uuid),
	('9dd6ab95-528f-4b1e-bbb8-46eb0d5cdf41'::uuid),
	('a5684600-9aba-4d34-b672-675b6dacaba1'::uuid),
	('abdbdc5d-4322-4ddb-80dd-8affbc5dcec6'::uuid),
	('c30cf92c-9aa1-429a-b50a-7fa61940482a'::uuid),
	('c4707885-ae12-431b-90c9-76c5f67bfdcf'::uuid),
	('c6da41e1-3532-4d76-a680-c8cea245a752'::uuid),
	('c903de03-119e-4ea9-b419-96f6312ba427'::uuid),
	('cd3bbf27-762f-441e-a6fc-2fa90a5408fb'::uuid),
	('d3412268-e381-487c-a94b-fca8893888f9'::uuid),
	('d4bd5658-2dff-447d-940b-9e1b92625637'::uuid),
	('dc5adbf2-040b-451e-8d10-c3a6b5035611'::uuid),
	('f0f70fa2-70cb-456f-b02e-563f74fe55ad'::uuid),
	('f43a0976-23ac-437a-869d-7465fd0d6d89'::uuid),
	('f4ffc406-da9e-47ad-b748-f81286ce3068'::uuid),
	('fe0beedb-3c24-4b2c-93e8-8b77c4e466f9'::uuid)
) AS v(clip_id)
WHERE i.source = 'clip' AND i.source_id = v.clip_id AND i.state = 'practice';
