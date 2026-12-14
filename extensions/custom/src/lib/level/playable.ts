/**
 * What the session page can ask: a question with choices, or the missing words of an Intensive sentence typed
 * (il_trap). A clip only when it has wrong choices written. An Extensive question only when it belongs to one
 * part of the video: the ones about the whole video would mean sitting through 4-8 minutes. `i` = learn_items.
 */
export const PLAYABLE = `(i.source IN ('il_gist', 'il_trap', 'test_question')
	OR (i.source = 'el_question' AND EXISTS (SELECT 1 FROM el_questions pq WHERE pq.id = i.source_id AND pq.segment_id IS NOT NULL))
	OR (i.source = 'clip' AND EXISTS (
	SELECT 1 FROM listening_clips pc WHERE pc.id = i.source_id AND pc.challenge_mode IS DISTINCT FROM 'sentence' AND CASE WHEN jsonb_typeof(pc.choices) = 'array' THEN jsonb_array_length(pc.choices) > 0 ELSE false END)))`;
