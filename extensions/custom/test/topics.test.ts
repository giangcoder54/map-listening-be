/**
 * Topics in the daily session (web docs/thiet-ke-chu-de.md), on the local database in transactions that are rolled back.
 *   npm run test:topics
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { pickWords } from '../src/lib/level/levelWords';
import { planSession } from '../src/lib/level/planner';

const modules = '/directus/node_modules/.pnpm';
const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

const rolledBack = async (body: (trx: any) => Promise<void>) => {
	const trx = await db.transaction();
	try { await body(trx); } finally { await trx.rollback(); }
};
async function learner(trx: any, level: number, topics: string[]) {
	const id = randomUUID();
	await trx('directus_users').insert({ id, email: `topics-${id}@test.local`, status: 'active' });
	await trx('learner_profile').insert({ user_id: id, level, minutes: 20 });
	if (topics.length) await trx('user_topic_prefs').insert(topics.map((topic) => ({ user_id: id, topic })));
	return id;
}
/** The topics of each word's meaning ([] = a general word) */
const topicsOfWords = async (trx: any, ids: string[]): Promise<string[][]> => (await trx.raw(`
	SELECT ARRAY(SELECT st.topic FROM lex_sense_topics st WHERE st.sense_id = o.sense_id) AS topics FROM lex_occurrences o WHERE o.id = ANY(?::uuid[])`, [ids])).rows.map((r: any) => r.topics);

test('the topic rule: by hand, then the channel for all its videos, then AI, then the channel', async () => {
	const of = async (...x: unknown[]) => (await db.raw('SELECT effective_topic(?::text, ?::boolean, ?::text, ?::text) AS t', x as any)).rows[0].t;
	assert.equal(await of('food', true, 'sports', 'health'), 'food');
	assert.equal(await of(null, true, 'sports', 'health'), 'sports');
	assert.equal(await of(null, false, 'sports', 'health'), 'health');
	assert.equal(await of(null, null, 'sports', null), 'sports');
	assert.equal(await of(null, null, null, null), null);
});

test('a passage follows its lesson, else its video, also when the topic changes or goes', () => rolledBack(async (trx) => {
	const topicOf = async (id: string) => (await trx('learn_passages').where('id', id).first('topic')).topic;
	const p = await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id').where({ 'i.source': 'clip', 'i.active': true }).first('p.id', 'p.source_video_id');
	for (const topic of ['travel', 'food']) {
		await trx('video_tags').insert({ source_video_id: p.source_video_id, topic }).onConflict('source_video_id').merge();
		await trx.raw('SELECT learn_index_sync()');
		await trx.raw('DROP TABLE IF EXISTS _learn_src');
		assert.equal(await topicOf(p.id), topic);
	}
	const q = await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id').join('el_questions as q', 'q.id', 'i.source_id').join('el_lessons as l', 'l.id', 'q.lesson_id')
		.where({ 'i.source': 'el_question', 'i.active': true }).whereNotNull('l.topic').first('p.id', 'l.source_video_id as video');
	await trx('video_tags').insert({ source_video_id: q.video, topic: 'food' }).onConflict('source_video_id').merge();
	await trx('el_lessons').where('source_video_id', q.video).update({ topic: 'travel' });
	await trx.raw('SELECT learn_index_sync()');
	assert.equal(await topicOf(q.id), 'travel', 'the lesson comes before its video');
	await trx('el_lessons').where('source_video_id', q.video).update({ topic: null });
	await trx.raw('SELECT learn_index_sync()');
	assert.equal(await topicOf(q.id), 'food', 'no topic on the lesson: its video');
}));

test('new words: 2 of 5 on a liked topic, the rest mostly general, the round always full', () => rolledBack(async (trx) => {
	const has = (list: string[][], topic: string) => list.filter((x) => x.includes(topic)).length;
	for (const topic of ['technology', 'food', 'self_improvement']) {
		const id = await learner(trx, 3, [topic]);
		const ids = await pickWords(trx, id, 3, [], 5);
		assert.equal(new Set(ids).size, 5);
		const topics = await topicsOfWords(trx, ids);
		assert.equal(has(topics, topic), 2, topic);
		assert.equal(topics.filter((x) => !x.length).length, 3, 'the others are general words');
		const kinds = await trx('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').whereIn('o.id', ids).pluck('e.kind');
		assert.ok(kinds.filter((k: string) => k !== 'word').length >= 2, 'still 2 phrases');
	}
	const both = await learner(trx, 3, ['technology']);
	assert.equal(new Set(await trx('lex_occurrences').whereIn('id', await pickWords(trx, both, 3, [], 40)).pluck('entry_id')).size, 40, 'no word twice');
	await trx('lex_sense_topics').where('topic', 'technology').delete();
	assert.equal((await pickWords(trx, both, 3, [], 5)).length, 5, 'no word on the topic: general words fill the round');
	assert.equal((await pickWords(trx, await learner(trx, 3, []), 3, [], 5)).length, 5, 'no topic chosen');
	assert.equal((await pickWords(trx, both, 3, [], 1, 'phrase')).length, 1, 'the item that replaces a skipped one');
}));

test('a word is on a topic by its meaning, not by the video it is said in', async () => {
	const of = async (norm: string) => (await db.raw(`SELECT ARRAY(SELECT DISTINCT st.topic FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id JOIN lex_sense_topics st ON st.sense_id = s.id WHERE e.norm = ? ORDER BY 1) AS t`, [norm])).rows[0].t;
	assert.deepEqual(await of('focus'), []);
	assert.deepEqual(await of('nutritious'), ['food', 'health']);
	assert.deepEqual(await of('chip'), ['food']);
});

test('listening leans to the topic, stays full, and still hold other topics', async (t) => {
	const share = async (topics: string[], runs: number) => {
		const of: Record<string, [number, number]> = {};
		let items = 0;
		for (let i = 0; i < runs; i++) await rolledBack(async (trx) => {
			const plan: any = await planSession(trx, await learner(trx, 3, topics));
			assert.equal(plan.state, 'ready');
			for (const s of plan.session.stages) {
				if (s.key === 'words') continue;
				const got = (await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id').whereIn('i.id', s.items).select('p.topic')).map((x: any) => x.topic);
				const sum = (of[s.key] ??= [0, 0]);
				sum[0] += got.filter((x: any) => x === 'technology').length; sum[1] += got.length;
				items += s.items.length;
			}
		});
		return { of, items: items / runs };
	};
	const RUNS = 25;
	const plain = await share([], RUNS), liked = await share(['technology'], RUNS);
	const pct = (x?: [number, number]) => (x ? `${Math.round((x[0] / x[1]) * 100)}%` : '-');
	for (const key of Object.keys(liked.of)) t.diagnostic(`${key}: technology ${pct(plain.of[key])} -> ${pct(liked.of[key])}`);
	t.diagnostic(`items in a session: ${plain.items} -> ${liked.items}`);
	const all = (r: typeof plain) => { const v = Object.values(r.of); return v.reduce((s, x) => s + x[0], 0) / v.reduce((s, x) => s + x[1], 0); };
	assert.ok(all(liked) > all(plain) * 1.3, `${all(plain)} -> ${all(liked)}`);
	assert.ok(all(liked) < 0.95, 'other topics are still there');
	assert.ok(liked.items >= plain.items * 0.95, 'the session is not shorter');
});
