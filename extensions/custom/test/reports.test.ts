import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { closeReport, listReports, reportDetail } from '../src/lib/reports';

/**
 * Handling a report (lib/reports.ts) on the local database. Every write is inside one transaction that is rolled back,
 * and test rows say [TEST] in their comment, so no real report is touched.
 */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
const ROLLBACK = new Error('rollback');
const inRollback = async (fn: (trx: any) => Promise<void>) => {
	try { await db.transaction(async (trx: any) => { await fn(trx); throw ROLLBACK; }); } catch (e) { if (e !== ROLLBACK) throw e; }
};
const user = async (trx: any) => (await trx('directus_users').first('id'))?.id ?? null;

test('a word report: stop asking, then undo, puts the word back as it was', () => inRollback(async (trx) => {
	const occ = await trx('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').whereNotNull('e.cefr').whereNotNull('o.sense_id')
		.where('o.owner_type', 'el_lesson').first('o.id', 'o.entry_id', 'e.cefr');
	assert.ok(occ, 'a taught word with an occurrence');
	const [a, b] = await trx('level_issues').insert([0, 1].map(() => ({ item_id: occ.id, issue: 'subtitle_off', source: 'word', comment: '[TEST]' }))).returning('id');
	const detail = await reportDetail(trx, 'question', a.id);
	assert.ok(detail);
	assert.deepEqual(detail.group, [b.id]);
	assert.ok(detail.stops.find((s: any) => s.key === 'daily' && !s.off));
	await closeReport(trx, 'question', a.id, { action: 'stop', keys: ['daily'] }, await user(trx));
	assert.equal((await trx('lex_entries').where('id', occ.entry_id).first('cefr')).cefr, null);
	const closed = await trx('level_issues').whereIn('id', [a.id, b.id]);
	assert.ok(closed.every((r: any) => r.status === 'done' && r.resolution.startsWith('Đã ngừng hỏi')), 'the group closes together');
	assert.equal((await reportDetail(trx, 'question', a.id))?.off, true);
	await closeReport(trx, 'question', b.id, { action: 'undo' }, null);
	assert.equal((await trx('lex_entries').where('id', occ.entry_id).first('cefr')).cefr, occ.cefr);
	assert.deepEqual((await trx('level_issues').whereIn('id', [a.id, b.id])).map((r: any) => r.status), ['new', 'new']);
}));

test('undo leaves a value alone that someone else changed after the stop', () => inRollback(async (trx) => {
	const occ = await trx('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').whereNotNull('e.cefr').whereNotNull('o.sense_id').first('o.id', 'o.entry_id');
	const [a] = await trx('level_issues').insert({ item_id: occ.id, issue: 'other', source: 'word', comment: '[TEST]' }).returning('id');
	await closeReport(trx, 'question', a.id, { action: 'stop', keys: ['daily'] }, null);
	await trx('lex_entries').where('id', occ.entry_id).update({ cefr: 'C1' });
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	assert.equal((await trx('lex_entries').where('id', occ.entry_id).first('cefr')).cefr, 'C1');
}));

test('no error closes the report with its own note; later keeps it open with the note', () => inRollback(async (trx) => {
	const occ = await trx('lex_occurrences').whereNotNull('sense_id').first('id');
	const [a] = await trx('level_issues').insert({ item_id: occ.id, issue: 'other', source: 'word', comment: '[TEST]' }).returning('id');
	await closeReport(trx, 'question', a.id, { action: 'later', note: 'hỏi lại', tech: true }, null);
	const open = await reportDetail(trx, 'question', a.id);
	assert.equal(open?.status, 'new');
	assert.equal(open?.note, 'Chuyển kỹ thuật: hỏi lại');
	await closeReport(trx, 'question', a.id, { action: 'none' }, null);
	assert.equal((await reportDetail(trx, 'question', a.id))?.resolution, 'Không có lỗi');
	await assert.rejects(closeReport(trx, 'question', a.id, { action: 'none' }, null), /đã đóng/);
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	await closeReport(trx, 'question', a.id, { action: 'fixed' }, null);
	assert.equal((await reportDetail(trx, 'question', a.id))?.resolution, 'Đã sửa nội dung');
	await assert.rejects(closeReport(trx, 'question', a.id, { action: 'bogus' }, null), /không hợp lệ/);
}));

test('a stop of a saved word also stops its review cards and its listening review, and undo starts them again', () => inRollback(async (trx) => {
	const saved = await trx('user_words as w').join('lex_entries as e', 'e.norm', 'w.word').join('lex_occurrences as o', 'o.entry_id', 'e.id')
		.whereNotNull('o.sense_id').whereNotNull('e.cefr').first('o.id as occ', 'w.id as word', 'w.user_id');
	if (!saved) return;
	const [a] = await trx('level_issues').insert({ item_id: saved.occ, issue: 'other', source: 'word', comment: '[TEST]' }).returning('id');
	const stop = (await reportDetail(trx, 'question', a.id))?.stops.find((s: any) => s.key === 'cards');
	assert.ok(stop && /người đã lưu từ này/.test(stop.label) && stop.on === false);
	await closeReport(trx, 'question', a.id, { action: 'stop', keys: ['cards'] }, null);
	assert.ok((await trx('review_cards').where({ kind: 'word', ref_id: saved.word }).first('suspended_at')).suspended_at);
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	assert.equal((await trx('review_cards').where({ kind: 'word', ref_id: saved.word }).first('suspended_at')).suspended_at, null);
}));

test('a Kho clip: stop in the daily session and in Kho, undo gives both back', () => inRollback(async (trx) => {
	const item = await trx('learn_items as i').join('listening_clips as c', 'c.id', 'i.source_id').join('listening_lessons as l', 'l.id', 'c.lesson_id')
		.where({ 'i.source': 'clip', 'l.kind': 'bank' }).whereNotExists(trx('daily_hidden_clips as h').whereRaw('h.clip_id = c.id')).whereNotExists(trx('practice_hidden_clips as h').whereRaw('h.clip_id = c.id'))
		.first('i.id', 'c.id as clip');
	if (!item) return;
	const [a] = await trx('level_issues').insert({ item_id: item.id, issue: 'other', comment: '[TEST]' }).returning('id');
	const d = await reportDetail(trx, 'question', a.id);
	assert.deepEqual(d?.stops.map((s: any) => s.key), ['bank_daily', 'bank']);
	await closeReport(trx, 'question', a.id, { action: 'stop', keys: ['bank_daily', 'bank'] }, null);
	assert.ok(await trx('daily_hidden_clips').where('clip_id', item.clip).first());
	assert.ok(await trx('practice_hidden_clips').where('clip_id', item.clip).first());
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	assert.ok(!(await trx('daily_hidden_clips').where('clip_id', item.clip).first()));
	assert.ok(!(await trx('practice_hidden_clips').where('clip_id', item.clip).first()));
}));

test('an Extensive question and an item of the daily session: stop hides the item, undo shows it again', () => inRollback(async (trx) => {
	const q = await trx('learn_items').where({ source: 'el_question', state: 'practice', active: true }).first('id', 'source_id');
	if (!q) return;
	const [a] = await trx('level_issues').insert({ item_id: q.id, issue: 'wrong_answer', comment: '[TEST]' }).returning('id');
	await closeReport(trx, 'question', a.id, { action: 'stop', keys: ['daily'] }, null);
	assert.equal((await trx('learn_items').where('id', q.id).first('state')).state, 'retired');
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	assert.equal((await trx('learn_items').where('id', q.id).first('state')).state, 'practice');
}));

test('Intensive and Extensive reports open with a video and lines', () => inRollback(async (trx) => {
	const il = await trx('il_sentences as s').join('il_lessons as l', 'l.id', 's.lesson_id').first('s.lesson_id', 's.n');
	const el = await trx('el_questions').first('lesson_id', 'id', 'prompt', 'options', 'answer', 'explain');
	if (il) {
		const [a] = await trx('il_issues').insert({ lesson_id: il.lesson_id, sentence_n: il.n, issue: 'subtitle_off', comment: '[TEST]', typed: 'x' }).returning('id');
		const d = await reportDetail(trx, 'intensive', a.id);
		assert.ok(d?.video?.title && d.lines.some((l: any) => l.asked));
		assert.equal(d?.ask?.kind, 'typed');
		assert.deepEqual(d?.stops, []);
		await closeReport(trx, 'intensive', a.id, { action: 'none' }, null);
		assert.equal((await trx('il_issues').where('id', a.id).first('resolution')).resolution, 'Không có lỗi');
	}
	if (el) {
		const options = typeof el.options === 'string' ? JSON.parse(el.options) : el.options;
		const delivery = { question: { id: el.id, prompt: el.prompt, options, answer: el.answer, explain: el.explain } };
		const [a, b] = await trx('el_issues').insert([0, 1].map(() => ({ lesson_id: el.lesson_id, issue: 'wrong_answer', comment: '[TEST]', delivery: JSON.stringify(delivery) }))).returning('id');
		const d = await reportDetail(trx, 'extensive', a.id);
		assert.equal(d?.ask?.kind, 'choice');
		assert.equal(d?.ask?.changed, false);
		assert.deepEqual(d?.group, [b.id]);
		assert.ok(d?.lines.length);
		assert.equal((await listReports(trx, 'new')).items.filter((x: any) => x.what === el.prompt).every((x: any) => x.people >= 2), true);
	}
}));

test('the three real reports open with what the plan expects', async () => {
	const real = (id: string) => reportDetail(db, 'question', id);
	const inst = await real('4291289a-97b7-45b8-bdd6-aadd8dfd4c5c');
	if (inst) {
		// "Lúc báo" needs the session to still hold the old text; the session was refreshed on 18/12, so only the current line is checked
		assert.ok(inst.lines.find((l: any) => l.asked)?.text.includes('you know'));
	}
	const know = await real('eca21fbe-2cdf-4498-a742-ed4eb12e8fa6');
	if (know) assert.equal(know.off, true);
	const fall = await real('19578067-67fb-4059-981c-6c52a4919559');
	if (fall) assert.ok(fall.video && fall.lines.length);
});

test.after(() => db.destroy());
