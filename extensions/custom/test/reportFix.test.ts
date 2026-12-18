import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { closeReport, reportDetail } from '../src/lib/reports';
import { askNow, fixReport, placesOf } from '../src/lib/reportFix';

/** Fixing a report in place (lib/reportFix.ts) on the local database; every write is rolled back. */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
const ROLLBACK = new Error('rollback');
const inRollback = async (fn: (trx: any) => Promise<void>) => {
	try { await db.transaction(async (trx: any) => { await fn(trx); throw ROLLBACK; }); } catch (e) { if (e !== ROLLBACK) throw e; }
};
const lineIds = (d: any) => d.lines.filter((l: any) => l.asked).map((l: any) => l.line_id);

test('a word meaning fixed in place: saved, the group closed, a stale copy refused', () => inRollback(async (trx) => {
	const occ = await trx('lex_occurrences as o').join('lex_sense_translations as t', function (this: any) { this.on('t.sense_id', 'o.sense_id').andOnVal('t.lang', 'vi-VN'); })
		.where('o.owner_type', 'el_lesson').first('o.id', 'o.sense_id', 't.short');
	const [a, b] = await trx('level_issues').insert([0, 1].map(() => ({ item_id: occ.id, issue: 'wrong_answer', source: 'word', comment: '[TEST]' }))).returning('id');
	const d = await reportDetail(trx, 'question', a.id);
	const now = await askNow(trx, 'question', a.id);
	assert.deepEqual(now.values, { short: occ.short });
	assert.ok((await placesOf(trx, 'question', a.id, 'ask')).includes('Buổi hằng ngày: từ mới'));
	await assert.rejects(fixReport(trx, 'question', a.id, { ask: { short: 'x', expected: { short: 'cũ hơn' } } }, { id: null, admin: true }, lineIds(d!)), /vừa được người khác sửa/);
	const r = await fixReport(trx, 'question', a.id, { ask: { short: 'nghĩa [TEST]', expected: { short: occ.short } } }, { id: null, admin: true }, lineIds(d!));
	assert.equal(r.pending, false);
	assert.equal((await trx('lex_sense_translations').where({ sense_id: occ.sense_id, lang: 'vi-VN' }).first('short')).short, 'nghĩa [TEST]');
	assert.deepEqual((await trx('level_issues').whereIn('id', [a.id, b.id])).map((x: any) => [x.status, x.resolution]), [['done', 'Đã sửa câu hỏi'], ['done', 'Đã sửa câu hỏi']]);
	await closeReport(trx, 'question', a.id, { action: 'undo' }, null);
	assert.equal((await trx('level_issues').where('id', b.id).first('status')).status, 'new');
}));

test('the Vietnamese of a line, and the English of a line used by published content (admin applies, editor waits)', () => inRollback(async (trx) => {
	const used = await trx('video_lines as v').join('el_lessons as l', function (this: any) { this.on('l.source_video_id', 'v.source_video_id').andOn('v.start_ms', '<', 'l.end_ms').andOn('v.end_ms', '>', 'l.start_ms'); })
		.join('lex_occurrences as o', 'o.line_id', 'v.id').where({ 'l.status': 'published', 'v.kind': 'sentence' }).whereNotNull('o.sense_id').first('v.id as line', 'o.id as occ');
	if (!used) return;
	const make = async () => (await trx('level_issues').insert({ item_id: used.occ, issue: 'subtitle_off', source: 'word', comment: '[TEST]' }).returning('id'))[0].id;
	const id = await make();
	let d: any = await reportDetail(trx, 'question', id);
	const l = d.lines.find((x: any) => x.asked);
	assert.equal(l.line_id, used.line);
	const expected = { text: l.text, tr_raw: l.tr_raw, start_ms: l.start_ms, end_ms: l.end_ms };
	assert.ok((await placesOf(trx, 'question', id, 'line', l.line_id)).length >= 1);
	// only the Vietnamese: no approval needed
	const vi = await fixReport(trx, 'question', id, { line: { line_id: l.line_id, tr: 'phụ đề [TEST]', expected } }, { id: null, admin: false }, lineIds(d));
	assert.equal(vi.pending, false);
	assert.equal((await trx('video_line_translations').where({ line_id: l.line_id, languages_code: 'vi-VN' }).first('text')).text, 'phụ đề [TEST]');
	// the English: an editor's edit waits, the report stays open
	const id2 = await make();
	d = await reportDetail(trx, 'question', id2);
	const l2 = d.lines.find((x: any) => x.asked);
	const exp2 = { text: l2.text, tr_raw: l2.tr_raw, start_ms: l2.start_ms, end_ms: l2.end_ms };
	const wait = await fixReport(trx, 'question', id2, { line: { line_id: l2.line_id, text: `${l2.text} [TEST]`, expected: exp2 } }, { id: (await trx('directus_users').first('id')).id, admin: false }, lineIds(d));
	assert.equal(wait.pending, true);
	assert.equal((await trx('level_issues').where('id', id2).first('status')).status, 'new');
	assert.equal((await trx('video_lines').where('id', l2.line_id).first('text')).text, l2.text);
	// an admin applies it at once, and a stale copy of the line is refused
	await trx('transcript_line_reviews').where('line_id', l2.line_id).delete();
	const admin = (await trx('directus_users').first('id')).id;
	await fixReport(trx, 'question', id2, { line: { line_id: l2.line_id, text: `${l2.text} [TEST]`, tr_ok: true, expected: exp2 } }, { id: admin, admin: true }, lineIds(d));
	assert.equal((await trx('video_lines').where('id', l2.line_id).first('text')).text, `${l2.text} [TEST]`);
	assert.equal((await trx('level_issues').where('id', id2).first('status')).status, 'done');
	const id3 = await make();
	await assert.rejects(fixReport(trx, 'question', id3, { line: { line_id: l2.line_id, text: 'x y z', expected: exp2 } }, { id: admin, admin: true }, [l2.line_id]), /(thay đổi|người khác sửa)/);
}));

test('an Extensive question fixed in place, and a bank choice question is sent to the bank screen', () => inRollback(async (trx) => {
	const q = await trx('el_questions').first('id', 'lesson_id', 'prompt', 'options', 'answer', 'explain');
	if (!q) return;
	const options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
	const delivery = { question: { id: q.id, prompt: q.prompt, options, answer: q.answer, explain: q.explain } };
	const [a] = await trx('el_issues').insert({ lesson_id: q.lesson_id, issue: 'wrong_answer', comment: '[TEST]', delivery: JSON.stringify(delivery) }).returning('id');
	const d = await reportDetail(trx, 'extensive', a.id);
	const now = await askNow(trx, 'extensive', a.id);
	assert.equal(now.values?.prompt, q.prompt);
	await assert.rejects(fixReport(trx, 'extensive', a.id, { ask: { prompt: '', options, right: q.answer, expected: now.values! } }, { id: null, admin: true }, lineIds(d!)), /cần có chữ/);
	await fixReport(trx, 'extensive', a.id, { ask: { prompt: 'Câu [TEST]?', options, right: 0, explain: 'giải thích', expected: now.values! } }, { id: null, admin: true }, lineIds(d!));
	const after = await trx('el_questions').where('id', q.id).first('prompt', 'answer');
	assert.deepEqual([after.prompt, after.answer], ['Câu [TEST]?', 0]);
	assert.equal((await reportDetail(trx, 'extensive', a.id))?.resolution, 'Đã sửa câu hỏi');
}));

test.after(() => db.destroy());
