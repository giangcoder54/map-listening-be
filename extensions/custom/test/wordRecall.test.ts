/**
 * Old words asked by ear (lib/wordRecall.ts): which way a word is asked, how its sentence is cut, and every saved word
 * of the local database can be asked in each way.   npm run test:recall   (needs the local stack)
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import { partsOf, recallStyle, wordRecall } from '../src/lib/wordRecall';

test('first review: with the translation unless the meaning was right when learnt; a word missed later has it back', () => {
	assert.equal(recallStyle(0, false, false), 'meaning');
	assert.equal(recallStyle(0, false, true), 'heard');
	assert.equal(recallStyle(0, true, true), 'meaning');
});
test('later reviews never show the translation and never come the same way twice in a row', () => {
	for (let s = 1; s < 9; s++) {
		assert.notEqual(recallStyle(s, true, true), 'meaning');
		assert.notEqual(recallStyle(s, true, true), recallStyle(s + 1, true, true));
	}
	assert.notEqual(recallStyle(0, false, true), recallStyle(1, true, true));
});
test('every place a sentence says the word is cut out, whole words only', () => {
	assert.deepEqual(partsOf('Capture it, the captured one, capture!', 'capture'), ['', ' it, the captured one, ', '!']);
	assert.equal(partsOf('No such thing', 'capture'), null);
	assert.equal(partsOf('Any', null), null);
});

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const DB = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 4 } });
after(() => DB.destroy());

test('every saved word gives an exercise that does not give its answer away', async () => {
	const rows = await DB('user_words as w').join('review_cards as c', function (this: any) { this.on('c.ref_id', 'w.id').andOn('c.user_id', 'w.user_id'); }).where('c.kind', 'word').select('w.*', 'c.last_review');
	const tally: Record<string, number> = {};
	for (const r of rows) for (const streak of [0, 1, 2]) {
		const x = await wordRecall(DB, { ...r, right_streak: streak }, r.user_id, 'vi', {
			find: async () => null, meaningOf: async () => ({ meaning: r.meaning || '', pos: null }), wrongOf: async () => ['một', 'hai', 'ba'],
		});
		assert.ok(x.parts.length > 1 && x.heard, r.word);
		if (x.heard.length > 2) assert.ok(!x.parts.join(' ').toLowerCase().split(/[^a-z']+/).includes(x.heard.toLowerCase()), `${r.word}: ${x.parts}`);
		if (x.style === 'meaning') assert.equal(x.options.length, 0);
		else if (x.meaning) { assert.ok(x.options.length >= 3, r.word); assert.equal(new Set(x.options).size, x.options.length); }
		const key = `${x.style} ${x.clip.video_id ? 'video' : 'voice'} ${x.line_tr ? 'tr' : 'no tr'}`;
		tally[key] = (tally[key] || 0) + 1;
		if (streak === 0) console.log(`${r.source} | ${r.word} | ${x.heard} | ${x.clip.video_id} | ${x.parts.join('___')} | ${x.line_tr} | ${x.meaning}`);
	}
	console.log(tally);
});

// ── Over HTTP (the running API), with a throw-away learner that is deleted at the end ──
const tokenOf = (id: string) => {
	const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
	const now = Math.floor(Date.now() / 1000);
	const body = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ id, role: null, app_access: false, admin_access: false, iat: now, exp: now + 600, iss: 'directus' })}`;
	return `${body}.${createHmac('sha256', String(process.env.SECRET)).update(body).digest('base64url')}`;
};
test('the session gives the card and grades it: right, a spelling slip, missed, a wrong meaning', async () => {
	const user = randomUUID();
	const call = async (path: string, body?: object) => (await (await fetch(`http://localhost:8055/v1/${path}`, {
		method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenOf(user)}` }, body: body ? JSON.stringify(body) : undefined,
	})).json()) as any;
	await DB('directus_users').insert({ id: user, email: `recall-${user}@test.local`, status: 'active' });
	try {
		const seed = await DB('user_words').where({ word: 'informal', source: 'extensive' }).first();
		const { id: _i, user_id: _u, ...row } = seed;
		const [w] = await DB('user_words').insert({ ...row, user_id: user }).returning('id');
		const due = (streak: number) => DB('review_cards').where({ user_id: user, ref_id: w.id }).update({ due: new Date(Date.now() - 1000), right_streak: streak });
		const cards = async () => (await call('daily-review?size=5&kinds=word&lang=vi-VN')).data.items;
		const streak = async () => Number((await DB('review_cards').where({ user_id: user, ref_id: w.id }).first('right_streak')).right_streak);
		const answer = (c: any, more: object) => call('daily-review/answer', { kind: 'word', id: c.id, heard: c.heard, heard_token: c.heard_token, lang: 'vi-VN', ...more });

		await due(0);
		let [c] = await cards();
		assert.equal(c.style, 'meaning');
		assert.ok(c.line_tr && c.parts.length > 1 && !c.options.length);
		assert.equal((await answer(c, { typed: 'infomal' })).data.correct, true, 'a slip was heard');
		assert.equal(await streak(), 1);

		await due(1);
		[c] = await cards();
		assert.equal(c.style, 'blind');
		assert.equal(c.options.length, 4);
		const wrong = c.options.find((o: string) => o !== c.meaning);
		assert.equal((await answer(c, { typed: 'informal', choice: wrong, token: c.token })).data.correct, false);
		assert.equal(await streak(), 0);

		await due(2);
		[c] = await cards();
		assert.equal(c.style, 'heard');
		assert.equal((await answer(c, { typed: 'informal', choice: c.meaning, token: c.token })).data.correct, true);
		assert.equal(await streak(), 3);

		await due(3);
		[c] = await cards();
		assert.equal((await answer(c, { typed: '' })).data.correct, false);
		assert.equal(await streak(), 0);
		const next = await DB('review_cards').where({ user_id: user, ref_id: w.id }).first('due');
		console.log('missed: back in days', (new Date(next.due).getTime() - Date.now()) / 86400000);
	} finally {
		await DB('directus_users').where('id', user).delete();
	}
});
