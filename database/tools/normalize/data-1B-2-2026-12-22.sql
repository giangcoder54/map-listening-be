-- Đợt 1B, second part (local, once): 25 of the 31 lines said twice in "Trông trẻ" and "ATM" go, after each was compared word for word.
-- The other 6 differ in a word (docs/theo-doi-transcript.md, 3) and stay until someone listens. Undo: data-1B-2-2026-12-22.down.sql
BEGIN;
-- Two evidence lines linked by mistake when the questions moved: they only overlapped in time
DELETE FROM question_lines WHERE source = 'el_question' AND (source_id::text LIKE '50a268cc%' AND line_id::text LIKE '85702928%' OR source_id::text LIKE '9fc7d1ed%' AND line_id::text LIKE '33af61d9%');
CREATE TEMP TABLE merged (gone uuid, keep uuid[]) ON COMMIT DROP;
INSERT INTO merged VALUES
	('e7357030-10b1-a290-e5fe-f2c3c2b3614d', '{2e9a1d14-1318-c40a-9f0b-35cbdfc9a7ae,70404376-9f67-88bd-52b2-816998829452}') /* So, you want to keep asking questions or you want to go buy more cool stuff? */,
	('5c1f0be6-9cd7-bdac-4b97-cd806c502bd5', '{873e865d-3aa5-11cf-4a3b-504b196a9300}') /* Look, I just want to be sure that it's cool stuff. */,
	('371c4ebd-263a-62d5-d5f4-08984cbe757c', '{d9986b3e-362e-3a6d-9a40-a4d9ef387a8c,a1eb3d2a-d4ed-7f27-e149-d5cb7cbdcc4e}') /* Yarp. But you don't have a bank account. */,
	('84e0ea4d-8397-7662-298e-33505491b3fd', '{6fa2a18e-f558-6a55-49af-7caa7261585a,4b8497cd-3577-47d0-fabf-19bcff10345c}') /* No. Well, then how'd you get an ATM card? */,
	('e4fce340-a052-0b10-d778-442c814c71fe', '{5081ba99-dcc0-78ab-a038-cd00647a0d53}') /* Well, then how are you getting money out of an ATM machine? */,
	('036ded82-dc65-cb91-a664-48200de1f996', '{0aba9c26-ee3c-9c54-35f6-b737b2939291,faefc1db-edba-fa24-4010-b960549cf743}') /* Those lyrics make no sense anyway. */,
	('0925afc7-9e57-67b1-b8ee-9436f89c5ec9', '{25102e2d-0acc-384b-650e-1d1c552ad040,5f2d1e21-c7cf-335b-acda-e786f881ca44}') /* I don't know, like two or three times a day. */,
	('d4c0d1f3-9d54-a686-ba8f-fda289541d12', '{b45cb939-25bc-430a-59c1-0d062599fead}') /* What? */,
	('9057d4fb-537b-b468-78ef-007e0aba89d3', '{5460e962-39e2-3299-6094-321348f590b1}') /* Oh, should I give this back? */,
	('9b2f1fc3-932d-25eb-84aa-bd189cf94056', '{11beb100-5f06-ffc8-af17-b7e5fb159f15}') /* Well, I didn't say that. */,
	('6811240b-c36c-9abc-2e3e-4b585fb5a529', '{204e6671-8e51-b099-8d4c-bcdd84ae3c6a}') /* Then what should we do? */,
	('6795de6b-fb08-a221-2177-d080b2de078d', '{d872f147-997e-9d8b-7050-ad1e353e3777}') /* I say we think about it. */,
	('611bb263-158e-bbe4-d84e-547dcc6a22c9', '{91fe3788-3b6c-4808-6a2b-86d7dcdc7bda}') /* I got half a roll of toilet paper, */,
	('b4e572e7-fc62-03e9-7986-9754b612656f', '{f61938c8-7f99-f482-0c06-38f6f6d2bf1b,17083aab-41bb-691a-2b2c-5f0b4caedfd9}') /* some dental floss, and car keys. */,
	('6e57f595-2a0c-6f40-5c29-341c6b062862', '{46be7c5c-3765-01f8-23af-230fd2018340,02163e43-e940-cbc8-0ae2-33a77bb00f0e}') /* And since today is a holiday, I don't want to babysit. */,
	('0a2efb85-b81a-9668-d8fe-bb63a0b1cc99', '{02163e43-e940-cbc8-0ae2-33a77bb00f0e}') /* We're getting paid double. */,
	('508ae9b6-822c-4b54-4634-6e671a7aba13', '{2615c0a5-f858-e65b-62aa-5bb3a377ebc7}') /* I like this plan. */,
	('1964218a-565a-b856-3c9e-a737d79aee1e', '{f0767ea1-08fc-f50f-444f-27dccd214c38}') /* She's out in the hallway. */,
	('98e9e7a7-d19f-408a-b68d-b3d99ac7ae61', '{edf9e52c-c7dd-4cde-806e-ef13166a3e67}') /* She's shy. */,
	('1987fb07-7f99-7fa9-cd1e-8337fa0a6509', '{eec54608-28b9-7727-34d4-c025a37e9067}') /* I'll fetch her. */,
	('83b7b4a3-4315-7ead-a3b2-360e8ac3ecbe', '{8f14194e-4d05-3730-f3fc-92fb491a6439,916e9cdf-bf8c-b855-a044-fd2829188243}') /* No, they're not twins, but wouldn't that be precious? */,
	('030831e5-444c-aa0b-d573-bf2a02c8f7fc', '{90a7b043-50c9-e546-ffd5-f2e195753af1,c1cac496-c98b-b54a-7287-0fd10426a867}') /* Uh, I thought you wanted us to babysit your daughter. */,
	('994b020a-4409-0a16-ec65-b1030e9da26e', '{ffd46e0e-cd47-d2cc-fd77-9baac0313710}') /* Do not let Clarice become filthy. */,
	('4dec3cee-784c-adc0-4fef-06d04f787c54', '{c666113a-0535-35d3-3f1f-d5c44304c535,a13aa4e7-fd9e-3d8b-79d7-a4b407299b05}') /* But if she does become filthy, you must bathe her. */,
	('54016e83-95fa-9500-2df3-91b680957332', '{a13aa4e7-fd9e-3d8b-79d7-a4b407299b05}') /* She enjoys the bath. */;
SELECT line_merge(gone, keep, 'truonggiang (duyệt 22/12/2026)') FROM merged;
DO $$ BEGIN
	IF (SELECT count(*) FROM merged) <> 25 OR EXISTS (SELECT 1 FROM video_lines v JOIN merged m ON m.gone = v.id)
		OR EXISTS (SELECT 1 FROM el_questions q JOIN el_lessons l ON l.id = q.lesson_id WHERE l.short_id IN ('226dd31e', 'c8f21167') AND NOT EXISTS (SELECT 1 FROM question_lines k WHERE k.source = 'el_question' AND k.source_id = q.id))
	THEN RAISE EXCEPTION 'data-1B-2: a check failed'; END IF;
END $$;
COMMIT;
