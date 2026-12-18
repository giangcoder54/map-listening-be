-- Clips asking one very easy word (important, parents, a camera) or a plain thank-you leave the daily session. Everyday
-- phrases (you know what I mean, a lot of people) stay: they train quick recognition. Hidden from the practice bank too (practice_hidden_clips, content).
-- Runs once: a second run would hide again what staff put back.
-- Rollback: rollback/2027-04-05_hide_easy_phrases.down.sql
UPDATE learn_items i SET state = 'retired', hidden_at = now(), date_updated = now()
FROM (VALUES
	('34823952-2338-4820-a9d3-7823ae55745d'::uuid),
	('50d05158-8a24-4490-af11-0d47c0f69237'::uuid),
	('659b0c09-d00c-4ad4-8aa6-2e52e922e337'::uuid),
	('6d69a200-31ca-442c-86ae-65a8e44e2b55'::uuid),
	('8e63a88a-5416-4215-8ad9-fb0e467d7a37'::uuid),
	('936edbc0-e9de-40ac-a7c2-11d30e31a554'::uuid),
	('bdcfc1a5-53a0-4199-9096-2db55a4673d8'::uuid),
	('c6e0a88c-27c9-4b24-b30c-2cb4c586107a'::uuid),
	('cac28912-4067-4fce-9c43-2fa30e3aa9b1'::uuid),
	('cc4b7285-b18f-4182-8952-51f41990d0a2'::uuid),
	('cc95b8b3-ff17-4638-b1e2-b19657771533'::uuid),
	('da74c81d-b07b-4505-b51b-8aed539bdcb3'::uuid),
	('dce6d629-f00a-41ec-8dae-e8ac26451a65'::uuid),
	('ebb9bb40-69c8-46d6-ac5a-4777abf1f6fa'::uuid),
	('edacdea4-615c-4b47-8852-510aef5b961e'::uuid),
	('ee635c23-7f08-49dd-b655-bbeaab4b5dcd'::uuid)
) AS v(clip_id)
WHERE i.source = 'clip' AND i.source_id = v.clip_id AND i.state = 'practice';
