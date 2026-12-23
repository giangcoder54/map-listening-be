/**
 * New words are chosen by meaning, not by word (lib/level/levelWords.ts), on the local database, rolled back.
 *   npm run test:sense-teach
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { keepWord, pickWords, wordQuestions } from '../src/lib/level/levelWords';
import { withSense } from '../src/lib/savedWords';
import { declareKnownSense, saveSenseReview } from '../src/lib/senseReview';
import { wordRecall } from '../src/lib/wordRecall';
import { registerDictRoutes } from '../src/v1/dictRoutes';
import { registerWordsRoutes } from '../src/v1/wordsRoutes';

const modules = '/directus/node_modules/.pnpm';
const db = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`)({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

type Sense = { cefr?: string | null; ipa?: string; teach?: boolean; example?: string | null; pos?: string };
/** A store where only the words made here can be taught */
const withStore = async (body: (trx: any, word: (norm: string, cefr: string | null, senses: Sense[]) => Promise<{ entry: string; senses: string[] }>) => Promise<void>) => {
	const trx = await db.transaction();
	try {
		await trx('lex_entries').whereNotNull('cefr').update({ cefr: null });
		await body(trx, async (norm, cefr, senses) => {
			const [e] = await trx('lex_entries').insert({ lemma: norm, norm, kind: 'word', cefr, ipa_us: '/word/', source: 'qa' }).returning('id');
			const ids: string[] = [];
			for (const [i, s] of senses.entries()) {
				const [x] = await trx('lex_senses').insert({ entry_id: e.id, ord: i + 1, pos: s.pos ?? 'noun', cefr: s.cefr ?? null, cefr_source: s.cefr ? 'qa' : null, ipa_us: s.ipa ?? null, teach: s.teach ?? true,
					gloss_en: `${norm} ${i + 1}`, example_en: s.example === undefined ? `This is the ${norm} here.` : s.example, source: 'basic_words' }).returning('id');
				await trx('lex_sense_translations').insert({ sense_id: x.id, lang: 'vi-VN', short: `${norm} nghĩa ${i + 1}`, meaning: `${norm} nghĩa ${i + 1}`, source: 'qa' });
				ids.push(x.id);
			}
			await trx('lex_occurrences').insert({ entry_id: e.id, sense_id: ids[0], owner_type: 'word', owner_id: e.id, surface: norm, daily: true });
			await trx.raw('SELECT ensure_sense_places(?::uuid, true)', [e.id]);
			return { entry: e.id, senses: ids };
		});
	} finally { await trx.rollback(); }
};
const learner = async (trx: any) => { const id = randomUUID(); await trx('directus_users').insert({ id, email: `sense-${id}@test.local`, status: 'active' }); return id; };
const pick = async (trx: any, user: string, level: number): Promise<string[]> => {
	const ids = await pickWords(trx, user, level, [], 10, 'word');
	return ids.length ? (await trx('lex_occurrences').whereIn('id', ids).pluck('sense_id')).sort() : [];
};

test('each meaning is taught at its own level: the easy one low, the harder one higher', () => withStore(async (trx, word) => {
	const w = await word('qaddress', 'A2', [{ cefr: 'A2' }, { cefr: 'B2', pos: 'verb' }]);
	const user = await learner(trx);
	assert.deepEqual(await pick(trx, user, 1), [w.senses[0]]);
	assert.deepEqual(await pick(trx, user, 7), [w.senses[1]], 'Level 7 is not given the basic meaning');
	const old = await word('qaold', 'B2', [{}]);
	assert.deepEqual(await pick(trx, user, 7), [w.senses[1], old.senses[0]].sort(), 'a meaning with no level of its own goes by the word');
	await trx('lex_entries').where('id', w.entry).update({ cefr: null });
	assert.deepEqual(await pick(trx, user, 7), [old.senses[0]], 'a word taken off is not taught in any meaning');
}));

test('knowing one meaning leaves the others to be learnt, one at a time, the first before the second', () => withStore(async (trx, word) => {
	const w = await word('qafigure', 'B1', [{ cefr: 'B1' }, { cefr: 'B1' }, { cefr: 'B1' }]);
	const user = await learner(trx);
	assert.deepEqual(await pick(trx, user, 3), [w.senses[0]]);
	await declareKnownSense(trx, user, w.senses[0]!);
	assert.deepEqual(await pick(trx, user, 3), [w.senses[1]]);
	await saveSenseReview(trx, user, w.senses[1]!);
	assert.deepEqual(await pick(trx, user, 3), [w.senses[2]]);
	await declareKnownSense(trx, user, w.senses[2]!);
	assert.deepEqual(await pick(trx, user, 3), []);
}));

test('an old mark stays true when another meaning is learnt', () => withStore(async (trx, word) => {
	const w = await word('qabank', 'B1', [{ cefr: 'B1' }, { cefr: 'B1' }, { cefr: 'B1' }]);
	const places = await trx('lex_occurrences').where('entry_id', w.entry).select('id', 'sense_id');
	const at = (i: number) => places.find((p: any) => p.sense_id === w.senses[i]).id;
	// "I know this word" of before, as the migration carried it over
	const user = await learner(trx);
	await trx('learner_known_senses').insert({ user_id: user, sense_id: (await trx.raw("SELECT user_word_sense('qabank', NULL, NULL) AS s")).rows[0].s });
	assert.deepEqual(await pick(trx, user, 3), [w.senses[1]], 'the first is known, the second is taught');
	assert.equal(await keepWord(trx, user, at(1)), 'saved');
	assert.deepEqual(await pick(trx, user, 3), [w.senses[2]], 'the first does not come back');
	// A word saved without its meaning
	const other = await learner(trx);
	const [row] = await trx('user_words').insert({ user_id: other, word: 'qabank', shown: 'qabank', source: 'dict' }).returning('*');
	assert.equal(row.sense_id, w.senses[0]);
	assert.deepEqual(await pick(trx, other, 3), [w.senses[1]]);
	assert.equal(await keepWord(trx, other, at(1)), 'saved');
	assert.deepEqual(await pick(trx, other, 3), [w.senses[2]]);
	const [exact] = await trx('user_words').insert({ user_id: user, word: 'qabank', shown: 'qabank', source: 'dict', meaning: 'Qabank nghĩa 3.' }).returning('sense_id');
	assert.equal(exact.sense_id, w.senses[2], 'the meaning it was saved with decides');
}));

test('three meanings of one word: three cards, each with its own meaning, sound and date', () => withStore(async (trx, word) => {
	const w = await word('qarecord', 'B1', [{ cefr: 'B1' }, { cefr: 'B1', ipa: '/second/' }, { cefr: 'B1' }]);
	const user = await learner(trx);
	const places = await trx('lex_occurrences').where('entry_id', w.entry).select('id', 'sense_id');
	for (const s of w.senses) {
		assert.deepEqual(await pick(trx, user, 3), [s]);
		assert.equal(await keepWord(trx, user, places.find((p: any) => p.sense_id === s).id), 'saved');
		assert.equal(await keepWord(trx, user, places.find((p: any) => p.sense_id === s).id), 'saved', 'twice changes nothing');
	}
	assert.deepEqual(await pick(trx, user, 3), []);
	const cards = await withSense(trx, await trx('user_words as w').join('review_cards as c', 'c.ref_id', 'w.id').where('w.user_id', user).select('w.*', 'c.id as card'), 'vi');
	const of = (i: number) => cards.find((c: any) => c.sense_id === w.senses[i])! as any;
	assert.equal(cards.length, 3);
	assert.deepEqual([0, 1, 2].map((i) => [of(i).of.short, of(i).ipa, of(i).senses]), [['qarecord nghĩa 1', '/word/', 3], ['qarecord nghĩa 2', '/second/', 3], ['qarecord nghĩa 3', '/word/', 3]]);
	const dates = async () => { const m = new Map((await trx('learner_sense_reviews').where('user_id', user)).map((r: any) => [r.sense_id, new Date(r.due_at).getTime()])); return w.senses.map((s) => m.get(s)); };
	const before = await dates();
	await trx('review_cards').where('id', of(1).card).update({ due: '2030-01-01', reps: 1 });
	const after = await dates();
	assert.deepEqual([after[0], after[2]], [before[0], before[2]], 'reviewing the second leaves the other two');
	assert.equal(after[1], new Date('2030-01-01').getTime());
	// Each is asked by its own meaning, at its own place
	for (const i of [0, 1, 2]) {
		const r = await wordRecall(trx, { ...of(i), right_streak: 2, last_review: new Date() }, user, 'vi', { find: async () => null, meaningOf: async () => ({ meaning: '', pos: null }), wrongOf: async () => [] });
		assert.equal(r.meaning, `qarecord nghĩa ${i + 1}`);
		assert.equal(r.place, places.find((p: any) => p.sense_id === w.senses[i]).id);
	}
	// Merged later: the row stays, and counts and shows as the meaning kept
	await trx('lex_senses').where('id', w.senses[2]).update({ merged_into: w.senses[0], teach: false });
	const [m] = await withSense(trx, [of(2)], 'vi');
	assert.equal(m!.of!.short, 'qarecord nghĩa 1');
	assert.deepEqual(await pick(trx, user, 3), []);
}));

test('rare and merged meanings are never taught nor offered as wrong answers; a merged one counts for the one kept', () => withStore(async (trx, word) => {
	const w = await word('qamercy', 'B1', [{ cefr: 'B1' }, { cefr: 'B1', teach: false }, { teach: false }]);
	await trx('lex_senses').where('id', w.senses[2]).update({ merged_into: w.senses[0] });
	const user = await learner(trx);
	assert.deepEqual(await pick(trx, user, 3), [w.senses[0]]);
	assert.equal(Number((await trx('lex_occurrences').where('entry_id', w.entry).count('* as n').first()).n), 1, 'no place for the other two');
	await saveSenseReview(trx, user, w.senses[2]!);
	assert.deepEqual(await pick(trx, user, 3), [], 'learnt before the merge = learnt');
	// The word asked must not see the rare meaning of another word: the pool holds only teachable ones
	await trx('lex_senses').update({ teach: false }).whereNot('entry_id', w.entry);
	const seen = new Set<string>();
	for (const n of ['qx1', 'qx2', 'qx3', 'qx4']) { const x = await word(n, 'B1', [{ cefr: 'B1', pos: 'num' }, { cefr: 'B1', pos: 'num', teach: false }]); seen.add(x.entry); }
	const ids = await trx('lex_occurrences').whereIn('entry_id', [...seen]).pluck('id');
	const asked = await wordQuestions(trx, ids, 'vi-VN');
	assert.equal(asked.size, 4);
	for (const q of asked.values()) for (const o of q.options) assert.match(o.text, /nghĩa 1$/);
}));

test('a meaning read differently shows and saves its own pronunciation', () => withStore(async (trx, word) => {
	const w = await word('qadelegate', 'B1', [{ cefr: 'B1' }, { cefr: 'B1', ipa: '/second/' }]);
	const user = await learner(trx);
	const places = await trx('lex_occurrences').where('entry_id', w.entry).select('id', 'sense_id', 'n');
	const at = (s: string) => places.find((p: any) => p.sense_id === s);
	const asked = await wordQuestions(trx, places.map((p: any) => p.id), 'vi-VN');
	assert.equal(asked.get(at(w.senses[0]!).id)!.ipa, '/word/');
	assert.equal(asked.get(at(w.senses[1]!).id)!.ipa, '/second/');
	assert.equal(at(w.senses[1]!).n, 2);
	assert.equal(await keepWord(trx, user, at(w.senses[1]!).id), 'saved');
	assert.equal((await trx('user_words').where({ user_id: user, word: 'qadelegate' }).first('ipa')).ipa, '/second/');
	assert.deepEqual(await pick(trx, user, 3), [w.senses[0]], 'the first meaning is still to be learnt');
}));

/** The real routes, called on the transaction */
const api = (trx: any, user: string) => {
	const routes = new Map<string, any>();
	const add = (m: string) => (path: string, h: any) => { routes.set(`${m} ${path}`, h); };
	const router = { get: add('GET'), post: add('POST'), put: add('PUT'), delete: add('DELETE') };
	registerWordsRoutes(router, { database: trx }); registerDictRoutes(router, { database: trx });
	return async (route: string, input: any = {}) => {
		let out: any;
		const res = { status: () => res, set: () => res, json: (x: any) => { out = x; return res; } };
		await routes.get(route)({ accountability: { user }, query: input, body: input, params: input }, res);
		assert.equal(out?.success, true, `${route}: ${out?.message}`);
		return out.data;
	};
};

test('a bookmark is about one meaning: the dictionary gives each its own, removing one never takes the others', () => withStore(async (trx, word) => {
	const w = await word('qastress', 'B1', [{ cefr: 'B1' }, { cefr: 'B1' }, { cefr: 'B2' }]);
	const [a, b, c] = w.senses as [string, string, string];
	await trx('lex_forms').insert({ entry_id: w.entry, form: 'qastressed' });
	await trx('wiktionary_en').insert([{ w: 'qastress', doc: { w: 'qastress', senses: [] } }, { w: 'qastressed', doc: { w: 'qastressed', senses: [], form_of: { lemma: 'qastress' } } }]);
	const user = await learner(trx);
	const call = api(trx, user);
	const mine = async () => (await trx('user_words').where('user_id', user).orderBy('date_created')).map((r: any) => r.sense_id).sort();
	const marks = async (...k: string[]) => (await call('GET /words/saved', { w: k.join(',') })).saved;
	for (const form of ['qastress', 'qastressed']) assert.deepEqual((await call('GET /dict/:word', { word: form })).meanings.map((m: any) => m.sense_id), [a, b, c]);
	await call('POST /words', { word: 'qastress', sense_id: a, source: 'dict' });
	// Looked up as a form: saved under the base word, heard as either
	await call('POST /words', { word: 'qastressed', sense_id: b, source: 'dict' });
	await call('POST /words', { word: 'qastress', sense_id: c, source: 'dict' });
	assert.deepEqual(await mine(), [a, b, c].sort());
	const second = await trx('user_words').where({ user_id: user, sense_id: b }).first();
	assert.equal(second.word, 'qastress'); assert.deepEqual(second.forms, ['qastressed']);
	assert.deepEqual(await marks(`qastressed|${b}`, `qastress|${b}`), [`qastressed|${b}`, `qastress|${b}`]);
	const cards = async () => (await trx('review_cards').where({ user_id: user, kind: 'word' })).length;
	await call('POST /words/remove', { word: 'qastressed', sense_id: b });
	assert.deepEqual(await mine(), [a, c].sort()); assert.equal(await cards(), 2);
	assert.deepEqual(await marks(`qastress|${a}`, `qastress|${b}`, `qastress|${c}`), [`qastress|${a}`, `qastress|${c}`]);
	// A caller that does not know the meaning (an app not updated yet) takes out one, not all
	await call('POST /words/remove', { word: 'qastress', meaning: 'qastress nghĩa 3' });
	assert.deepEqual(await mine(), [a]);
	// A meaning merged since is the one it became
	await trx('lex_senses').where('id', b).update({ merged_into: a, teach: false });
	assert.deepEqual(await marks(`qastress|${b}`), [`qastress|${b}`]);
	await call('POST /words/remove', { word: 'qastress', sense_id: b });
	assert.deepEqual(await mine(), []); assert.equal(await cards(), 0);
	// Another word's meaning is never taken for this one's
	const x = await word('qaother', 'B1', [{ cefr: 'B1' }]);
	await call('POST /words', { word: 'qastress', sense_id: x.senses[0], source: 'dict' });
	assert.deepEqual(await mine(), [a]);
}));
