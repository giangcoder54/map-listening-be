/**
 * The words learners look up in the answer box (table answer_lookups, web docs/answer-box-spec.md). Only counted, to
 * choose which questions need key words written: one look-up never says why the learner missed.
 */
import { wordKey } from '../dict';
import { LevelError } from './levelQuestions';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /level/lookup { item_id } (a session's question) or { el_question_id } (Extensive), with { word, missed } */
export async function saveLookup(db: any, userId: string, body: any) {
	const word = wordKey(String(body?.word || ''));
	const itemId = String(body?.item_id || '');
	const elId = String(body?.el_question_id || '');
	if (!word || word.length > 60 || !(UUID.test(itemId) || UUID.test(elId))) throw new LevelError(400, 'BAD_REQUEST');
	const item = await db('learn_items').where(UUID.test(itemId) ? { id: itemId } : { source: 'el_question', source_id: elId }).first('id');
	// not in the index (yet): nothing to count it under
	if (!item) return;
	await db('answer_lookups').insert({ user_id: userId, item_id: item.id, word, missed: !!body?.missed }).onConflict(['user_id', 'item_id', 'word']).ignore();
}
