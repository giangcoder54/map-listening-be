/** The video screen's lists and edits (lib/videoContent.ts), on the local database in a transaction that is rolled back.   npm run test:video */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { hideQuestion, questionOf, saveQuestion, saveWordMeaning, videoPart, youtubeIdOf } from '../src/lib/videoContent';
import { rebracket } from '../src/lib/reportFix';

const modules = '/directus/node_modules/.pnpm';
const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());
const inTrx = async (run: (trx: any) => Promise<void>) => { const trx = await db.transaction(); try { await run(trx); } finally { await trx.rollback(); } };
const one = async (trx: any, source: string, more = '') => (await trx.raw(`SELECT i.id, i.source_id, p.source_video_id AS video FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id ${more} AND i.source = ? AND i.active AND i.state = 'practice' LIMIT 1`, [source])).rows[0];

test('a pasted link or an id is an id; a plain word is not', () => {
	for (const t of ['https://www.youtube.com/watch?v=KiBS-dbv_x0&t=10', 'https://youtu.be/KiBS-dbv_x0', 'youtube.com/shorts/KiBS-dbv_x0', 'KiBS-dbv_x0', 'https://www.youtube.com/watch?app=desktop&v=KiBS-dbv_x0']) assert.equal(youtubeIdOf(t), 'KiBS-dbv_x0', t);
	for (const t of ['interesting', 'Cardi B', '']) assert.equal(youtubeIdOf(t), null, t);
});
test('the brackets move to the new answer, whole words only', () => {
	assert.equal(rebracket('You are gonna [love him].', 'gonna'), 'You are [gonna] love him.');
	assert.equal(rebracket('You are gonna [love him].', 'gon'), null);
});
test('a clip without its own answer shows the bracketed words, and saving moves the brackets', () => inTrx(async (trx) => {
	const it = await one(trx, 'clip', "JOIN listening_clips c ON c.id = i.source_id WHERE coalesce(c.answer, '') = '' AND c.transcript ~ '^[^[]*[a-z]+ \\[' AND coalesce(c.answer_format, '') <> 'choice'");
	const q = await questionOf(trx, it.id), before = await trx('listening_clips').where('id', it.source_id).first('transcript');
	assert.ok(q.values?.answer && String(before.transcript).includes(`[`));
	const word = /([A-Za-z]+) \[/.exec(before.transcript)![1]!;
	const saved = await saveQuestion(trx, it.id, { expected: q.values!, answer: word, accept_also: '' });
	assert.equal(String(saved.values!.answer).toLowerCase(), word.toLowerCase());
	await assert.rejects(saveQuestion(trx, it.id, { expected: saved.values!, answer: 'zzz not said', accept_also: '' }), /phải có trong câu/);
	await assert.rejects(saveQuestion(trx, it.id, { expected: q.values!, answer: word, accept_also: '' }), /người khác sửa/);
}));
test('an Extensive question is saved, stopped and asked again; the list says so', () => inTrx(async (trx) => {
	const it = await one(trx, 'el_question', 'WHERE true');
	const q = await questionOf(trx, it.id);
	assert.equal((await saveQuestion(trx, it.id, { ...(q.values as any), expected: q.values!, prompt: '[TEST] câu hỏi' })).values!.prompt, '[TEST] câu hỏi');
	assert.equal((await videoPart(trx, it.video, 'questions', { page: 1, q: '[TEST]' })).total, 1);
	assert.equal((await hideQuestion(trx, it.id, true)).hidden, true);
	const back = await hideQuestion(trx, it.id, false);
	assert.deepEqual([back.hidden, back.state], [false, 'practice']);
}));
test('a word meaning is saved only over the one that was read', () => inTrx(async (trx) => {
	const w = (await trx.raw(`SELECT sense_id, short FROM lex_sense_translations WHERE lang = 'vi-VN' LIMIT 1`)).rows[0];
	await saveWordMeaning(trx, w.sense_id, '[TEST] nghĩa', w.short);
	assert.equal((await trx('lex_sense_translations').where({ sense_id: w.sense_id, lang: 'vi-VN' }).first('short')).short, '[TEST] nghĩa');
	await assert.rejects(saveWordMeaning(trx, w.sense_id, 'khác', w.short), /người khác sửa/);
}));
