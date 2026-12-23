/**
 * Sentences of other videos for a word (lib/wordExamples.ts) and what a review of an old word proves
 * (lib/senseListening.ts recordRecall), on the local database in a transaction that is rolled back.   npm run test:examples
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { exampleList, saidPattern, saveExampleCheck, suggestExamples } from '../src/lib/wordExamples';
import { pickWords, wordQuestions } from '../src/lib/level/levelWords';
import { recordRecall } from '../src/lib/senseListening';
import { saveSenseReview } from '../src/lib/senseReview';
import { freshFirst, metNow, silentPlaces, videosMet } from '../src/lib/wordPlaces';
import { partsOf, wordRecall } from '../src/lib/wordRecall';

const modules = '/directus/node_modules/.pnpm';
const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());
const inTrx = async (run: (trx: any) => Promise<void>) => { const trx = await db.transaction(); try { await run(trx); } finally { await trx.rollback(); } };
const taught = (trx: any) => trx.raw(`SELECT o.sense_id, l.source_video_id AS video FROM lex_occurrences o JOIN el_lessons l ON l.id = o.owner_id JOIN lex_entries e ON e.id = o.entry_id
	WHERE o.owner_type = 'el_lesson' AND o.sense_id IS NOT NULL AND e.kind = 'word' AND e.cefr = 'A2' ORDER BY e.freq_rank NULLS LAST, o.id LIMIT 12`).then((r: any) => r.rows);

test('the pattern finds the word and its endings, not a longer word', () => {
	assert.match(saidPattern('stop'), /^\\m\(stop/);
	assert.match(saidPattern('give up'), /give.*\\s\+up/);
});

test('suggested sentences are of other practice videos, and an accepted one can be asked in a review only', () => inTrx(async (trx) => {
	await trx('lex_example_checks').delete();
	let sense: any = null;
	for (const s of await taught(trx)) if (await suggestExamples(trx, s.sense_id) >= 2) { sense = s; break; }
	assert.ok(sense, 'a common word is said in two other videos');
	assert.equal(await suggestExamples(trx, sense.sense_id), 0, 'enough are waiting already');
	const list = await exampleList(trx, { limit: 50 });
	const [a, b] = list.items.filter((x: any) => x.sense_id === sense.sense_id);
	assert.ok(a && b && a.video_id !== b.video_id);
	const test = await trx.raw(`SELECT 1 FROM lex_example_checks c JOIN video_lines l ON l.id = c.line_id JOIN video_content_pool_uses u ON u.video_id = l.source_video_id AND u.pool = 'test'`);
	assert.equal(test.rows.length, 0);

	await saveExampleCheck(trx, a.id, 'use', null);
	await saveExampleCheck(trx, a.id, 'use', null);
	const places = await trx('lex_occurrences').where({ owner_type: 'example', sense_id: sense.sense_id });
	assert.equal(places.length, 1, 'accepting twice makes one place');
	const q = (await wordQuestions(trx, [places[0].id], 'vi-VN')).get(places[0].id);
	assert.equal(q?.video_id, a.video_id);
	assert.equal(q?.line, a.text);
	const user = await trx('directus_users').first('id');
	const picked = await pickWords(trx, user.id, 3, [], 200);
	assert.equal(await trx('lex_occurrences').whereIn('id', picked).where('owner_type', 'example').first('id'), undefined, 'never taught there');

	await saveExampleCheck(trx, a.id, 'no', null);
	assert.equal(await trx('lex_occurrences').where({ owner_type: 'example', sense_id: sense.sense_id }).first('id'), undefined);
	await suggestExamples(trx, sense.sense_id);
	assert.equal(Number((await trx('lex_example_checks').where({ sense_id: sense.sense_id, line_id: a.line_id }).count('* as n').first()).n), 1, 'a refused one does not come back');
	await assert.rejects(saveExampleCheck(trx, b.id, 'maybe', null));
}));

test('mastered by ear: three unaided days in a row, two sentences, remembered 21 days', () => inTrx(async (trx) => {
	const [s] = await taught(trx);
	const user = (await trx('directus_users').first('id')).id;
	const key = { user_id: user, sense_id: s.sense_id };
	await trx('sense_listening_attempts').where(key).delete();
	await trx('learner_sense_reviews').insert(key).onConflict(['user_id', 'sense_id']).ignore();
	const lines = await trx('video_lines').where('kind', 'sentence').limit(2);
	const place = async (line: any) => (await trx('lex_occurrences').insert({ entry_id: (await trx('lex_senses').where('id', s.sense_id).first()).entry_id, sense_id: s.sense_id, owner_type: 'word', owner_id: line.id, surface: 'x', line_id: line.id }).returning('id'))[0].id;
	const [p1, p2] = [await place(lines[0]), await place(lines[1])];
	const right = { recognized: true, understood: true, listens: 1, alone: true, card: { stability: 30, due: new Date() } };
	const before = (days: number) => trx.raw(`UPDATE sense_listening_attempts SET review_day = review_day - ?::int, closed_at = closed_at - ?::int * interval '1 day' WHERE user_id = ? AND sense_id = ?`, [days, days, user, s.sense_id]);
	assert.equal(await recordRecall(trx, user, p1, right), 'learning'); await before(5);
	assert.equal(await recordRecall(trx, user, p1, { ...right, alone: false }), 'learning', 'with help: proves nothing'); await before(5);
	assert.equal(await recordRecall(trx, user, p1, right), 'learning'); await before(5);
	assert.equal(await recordRecall(trx, user, p1, right), 'familiar_context', 'one sentence only'); await before(5);
	assert.equal(await recordRecall(trx, user, p2, { ...right, card: { stability: 10, due: new Date() } }), 'learning', 'not remembered for long yet'); await before(5);
	assert.equal(await recordRecall(trx, user, p2, right), 'mastered'); await before(5);
	assert.equal(await recordRecall(trx, user, p2, { ...right, recognized: false, understood: null }), 'reinforce');
}));

/** One meaning taught in a video, with `n` accepted sentences of other videos, and a new learner who saved it */
const setup = async (trx: any, n: number) => {
	await trx('lex_example_checks').delete();
	for (const s of await taught(trx)) {
		if (await suggestExamples(trx, s.sense_id, { keep: n }) < n) continue;
		for (const c of await trx('lex_example_checks').where('sense_id', s.sense_id)) await saveExampleCheck(trx, c.id, 'use', null);
		const own = await trx('lex_occurrences as o').join('el_lessons as l', 'l.id', 'o.owner_id').where({ 'o.sense_id': s.sense_id, 'o.owner_type': 'el_lesson', 'l.status': 'published' }).first('o.*', 'l.source_video_id as video');
		if (!own || (await silentPlaces(trx, [s.sense_id])).includes(own.id)) continue;
		const user = randomUUID();
		await trx('directus_users').insert({ id: user });
		const e = await trx('lex_entries').where('id', own.entry_id).first();
		await saveSenseReview(trx, user, s.sense_id, own.id);
		const [w] = await trx('user_words').insert({ user_id: user, word: e.norm, shown: e.lemma, source: 'extensive', source_id: own.owner_id }).returning('*');
		return { user, sense: s.sense_id, own, w, card: () => trx('review_cards').where({ user_id: user, ref_id: w.id }).first() };
	}
	throw new Error('no word with enough other videos');
};
const tools = { find: async () => null, meaningOf: async () => ({ meaning: 'x', pos: null }), wrongOf: async () => ['a', 'b', 'c'] };

test('a video not met yet comes first, then the one met longest ago', () => {
	const p = ['a', 'b', 'c'].map((video) => ({ video }));
	const order = (met: [string, number][], turn = 0) => freshFirst(p, new Map(met), turn).map((x) => x.video).join('');
	assert.equal(order([['b', 5]]), 'acb');
	assert.equal(order([['a', 9], ['b', 5], ['c', 7]]), 'bca');
	assert.equal(order([], 1), 'bca', 'no history: the turn decides, as before');
});

test('reviews go through every other video before one comes back, even when an example is taken away', () => inTrx(async (trx) => {
	const x = await setup(trx, 3);
	const seen: string[] = [];
	for (let streak = 1; streak <= 3; streak++) {
		const r = await wordRecall(trx, { ...x.w, right_streak: streak, last_review: new Date() }, x.user, 'vi', tools);
		assert.ok(r.place, 'played at a known place');
		const video = (await trx('source_videos').where('youtube_video_id', r.clip.video_id).first('id')).id;
		assert.ok(!seen.includes(video) && video !== x.own.video, 'a video not met yet');
		await recordRecall(trx, x.user, r.place!, { recognized: true, understood: true, listens: 1, alone: true, card: { stability: 5 } });
		seen.push(video);
	}
	const rows = await trx('sense_listening_attempts').where({ user_id: x.user });
	assert.ok(rows.every((a: any) => a.met_before === false && a.video_id && a.last_met_at), 'each was new when answered');
	// The admin takes the first example away: what was met there stays known
	const c = await trx('lex_example_checks as c').join('video_lines as l', 'l.id', 'c.line_id').where({ 'c.sense_id': x.sense, 'l.source_video_id': seen[0] }).first('c.id');
	await saveExampleCheck(trx, c.id, 'no', null);
	const met = await videosMet(trx, x.user, x.sense);
	assert.ok([...seen, x.own.video].every((v) => met.has(v)));
	await saveExampleCheck(trx, c.id, 'use', null);
	const back = await trx('lex_occurrences').where({ owner_type: 'example', sense_id: x.sense, source_video_id: seen[0] }).first('id');
	await recordRecall(trx, x.user, back.id, { recognized: true, understood: true, listens: 1, alone: true, card: { stability: 5 } });
	assert.equal((await trx('sense_listening_attempts').where({ user_id: x.user, occurrence_id: back.id }).orderBy('issued_at', 'desc').first()).met_before, true, 'accepted again is not a new video');
}));

test('a word and its meaning always have the same date, whoever moves the card', () => inTrx(async (trx) => {
	const x = await setup(trx, 1);
	const same = async () => {
		const [c, s] = [await x.card(), await trx('learner_sense_reviews').where({ user_id: x.user, sense_id: x.sense }).first()];
		assert.equal(new Date(s.due_at).getTime(), new Date(c.due).getTime());
		assert.equal(s.fsrs_card.stability, c.stability); assert.equal(s.fsrs_card.reps, c.reps); assert.equal(new Date(s.fsrs_card.due).getTime(), new Date(c.due).getTime());
	};
	await same();
	await trx('review_cards').where('id', (await x.card()).id).update({ due: new Date(Date.now() + 9 * 86400000), stability: 9.5, reps: 3 });
	await same();
	await trx('learner_sense_reviews').where({ user_id: x.user, sense_id: x.sense }).delete();
	await saveSenseReview(trx, x.user, x.sense);
	await same();
}));

test('what is counted as a video is what a review can play', () => inTrx(async (trx) => {
	const x = await setup(trx, 2);
	const row = async () => (await exampleList(trx, { status: 'use', limit: 50 })).items.find((i: any) => i.sense_id === x.sense);
	const before = (await row()).videos;
	const places = await trx('lex_occurrences').where({ owner_type: 'example', sense_id: x.sense });
	await trx('source_videos').where('id', places[0].source_video_id).update({ status: 'hidden' });
	assert.equal((await row()).videos, before - 1, 'a video taken down is not counted');
	await trx('el_lessons').where('id', x.own.owner_id).update({ status: 'draft' });
	assert.ok((await row()).videos < before - 1, 'a draft lesson is not counted');
	const senses = await trx('lex_example_checks').distinct('sense_id').pluck('sense_id');
	const silent = new Set(await silentPlaces(trx, senses));
	const ids = (await trx('lex_occurrences').whereIn('sense_id', senses).whereIn('owner_type', ['el_lesson', 'example'])).map((o: any) => o.id);
	const asked = await wordQuestions(trx, ids, 'vi-VN');
	for (const id of ids) if (!silent.has(id) && !asked.has(id)) assert.equal(await trx('lex_occurrences as o').join('el_lessons as l', 'l.id', 'o.owner_id').where({ 'o.id': id, 'l.status': 'published' }).first('o.id'), undefined, `${id} is counted but cannot be asked`);
	for (const [id, q] of asked) if (!silent.has(id)) assert.ok(partsOf(q.line!, q.heard_as ?? null), id);
}));

test('a lesson only opened is not a video met; one left part-way is not known; a finished one is met', () => inTrx(async (trx) => {
	const x = await setup(trx, 1);
	const place = await trx('lex_occurrences').where({ owner_type: 'example', sense_id: x.sense }).first();
	const [lesson] = await trx('il_lessons').insert({ slug: `test-${randomUUID()}`, title: '[TEST]', source_video_id: place.source_video_id, start_ms: 0, end_ms: 1000, status: 'draft', gist_prompt: '[TEST]', gist_options: JSON.stringify(['a', 'b']), gist_answer: 0 }).returning('id');
	const [go] = await trx('il_attempts').insert({ user_id: x.user, lesson_id: lesson.id, seq: 1 }).returning('id');
	const now = async () => (await metNow(trx, x.user, x.sense, place.id)).met_before;
	assert.equal(await now(), false, 'opened only');
	await trx('il_attempts').where('id', go.id).update({ gist_choice: 1 });
	assert.equal(await now(), null, 'part-way');
	assert.ok(!(await videosMet(trx, x.user, x.sense)).has(place.source_video_id), 'still offered as a new video');
	await trx('il_attempts').where('id', go.id).update({ finished_at: new Date() });
	assert.equal(await now(), true);
}));
