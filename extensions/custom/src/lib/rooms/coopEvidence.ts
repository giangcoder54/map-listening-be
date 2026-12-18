/**
 * A finished room (Đấu or Luyện cùng) into each player's skills, like any other practice (lib/level/ability.ts).
 * Only what a player did alone counts: in Luyện cùng that is the first typing, before the two talked.
 */
import { recordAnswers, type Answer } from '../level/ability';
import { diffWords, isRight, tokens } from '../intensive';

type Db = any;
const clipItem = (id: string, right: boolean): Answer => ({ item: { source: 'clip', sourceId: id }, right });

export async function recordRoom(db: Db, room: { id: string; questions: any }) {
	const questions: any[] = typeof room.questions === 'string' ? JSON.parse(room.questions) : room.questions;
	const rows = await db('coop_answers').where('room_id', room.id).select('idx', 'user_id', 'correct', 'typed');
	const sentences = questions.filter((q) => q.source === 'il').map((q) => q.ref_id);
	const traps = new Map<string, string[]>((sentences.length ? await db('il_sentences').whereIn('id', sentences).select('id', 'traps') : [])
		.map((s: any) => [s.id, (s.traps || []).map((t: any) => String(t.text || '').trim().toLowerCase()).filter(Boolean)]));
	const byUser = new Map<string, Answer[]>();
	for (const r of rows) {
		const q = questions[r.idx];
		if (!q) continue;
		const list = byUser.get(r.user_id) ?? [];
		byUser.set(r.user_id, list);
		if (q.clip_id) list.push(clipItem(q.clip_id, !!r.correct)); // picked from choices
		else if (q.source === 'clip') list.push(clipItem(q.ref_id, q.kind === 'dict' ? isRight(diffWords(q.text, String(r.typed || ''))) : !!r.correct));
		else if (q.kind === 'cloze') {
			const answer = String(q.answer || '').trim().toLowerCase();
			for (const key of traps.get(q.ref_id) ?? []) if (key === answer) list.push({ item: { source: 'il_trap', sourceId: q.ref_id, key }, right: !!r.correct });
		} else if (q.kind === 'dict') {
			// the whole sentence was typed: each trap in it was heard if its words are there
			const typed = ` ${tokens(String(r.typed || '')).join(' ')} `;
			for (const key of traps.get(q.ref_id) ?? []) list.push({ item: { source: 'il_trap', sourceId: q.ref_id, key }, right: typed.includes(` ${tokens(key).join(' ')} `) });
		}
	}
	let counted = 0;
	for (const [userId, answers] of byUser) counted += (await recordAnswers(db, userId, answers, { practice: true })).counted;
	return counted;
}
