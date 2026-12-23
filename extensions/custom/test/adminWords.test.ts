import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { registerAdminWordRoutes } from '../src/v1/adminWordRoutes';

/** The admin word screen (v1/adminWordRoutes.ts) on the local database; every write is rolled back. */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const db = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex')({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
after(() => db.destroy());
const ROLLBACK = new Error('rollback');
type Call = (method: string, path: string, params?: any, more?: any) => Promise<{ status: number; body: any }>;
const withApi = async (fn: (call: Call, trx: any) => Promise<void>) => {
	try {
		await db.transaction(async (trx: any) => {
			const routes = new Map<string, any>();
			const on = (m: string) => (path: string, h: any) => routes.set(m + path, h);
			registerAdminWordRoutes({ get: on('GET'), post: on('POST'), put: on('PUT'), delete: on('DELETE') }, { database: trx, logger: { error: console.error } });
			await fn(async (method, path, params = {}, more = {}) => {
				const out = { status: 200, body: null as any };
				const res: any = { status(s: number) { out.status = s; return res; }, json(b: any) { out.body = b; return res; } };
				await routes.get(method + path)({ method, path, params, query: {}, body: {}, accountability: { admin: true, user: 'qa' }, ...more }, res);
				return out;
			}, trx);
			throw ROLLBACK;
		});
	} catch (e) { if (e !== ROLLBACK) throw e; }
};
const words = '/admin/words', one = '/admin/words/:id';
const wordWith = (trx: any, sql: string) => trx('lex_entries as e').whereNotNull('e.cefr').whereRaw(sql).orderBy('e.norm').first('e.id', 'e.norm');

test('the list: pages follow each other, counts are those of the store', () => withApi(async (call, trx) => {
	const get = async (query: any) => (await call('GET', words, {}, { query })).body.data;
	const all = await get({ limit: 100, page: 1 }), a = await get({ limit: 50, page: 1 }), b = await get({ limit: 50, page: 2 });
	assert.deepEqual([...a.items, ...b.items], all.items);
	assert.equal(all.counts.reduce((n: number, c: any) => n + c.n, 0), all.total);
	for (const t of all.topics) assert.equal((await get({ topic: t.code, limit: 1 })).total, t.n, t.code);
	const [exact] = (await get({ q: 'charge' })).items.filter((x: any) => x.lemma === 'charge');
	assert.match(exact.meaning, / · /);
	assert.equal((await get({ q: 'zzzzqq' })).items.length, 0);
}));

test('a phrase opened and saved as it is keeps its part of speech; a meaning has a level of its own', () => withApi(async (call, trx) => {
	const e = await wordWith(trx, `(SELECT count(*) FROM lex_senses s WHERE s.entry_id = e.id AND s.pos = 'phrase') = 1 AND (SELECT count(*) FROM lex_senses s WHERE s.entry_id = e.id) = 1`);
	const level = (await trx('lex_entries').where('id', e.id).first('cefr')).cefr;
	const form = (await call('GET', one, { id: e.id })).body.data;
	assert.equal(form.senses[0].cefr, null);
	const save = (cefr: any) => call('PUT', one, { id: e.id }, { body: { ...form, senses: [{ ...form.senses[0], cefr }] } });
	const read = () => trx('lex_senses').where('id', form.senses[0].id).first('pos', 'cefr', 'cefr_source', 'cefr_reviewed');
	assert.equal((await save(null)).status, 200);
	assert.deepEqual({ ...await read() }, { pos: 'phrase', cefr: null, cefr_source: null, cefr_reviewed: false });
	await save('C2');
	assert.deepEqual({ ...await read() }, { pos: 'phrase', cefr: 'C2', cefr_source: 'admin', cefr_reviewed: true });
	assert.equal((await trx('lex_entries').where('id', e.id).first('cefr')).cefr, level, 'who is taught the word does not change');
	await trx('lex_senses').where('id', form.senses[0].id).update({ cefr: 'B1', cefr_source: 'batch', cefr_reviewed: false });
	await save('B1');
	assert.equal((await read()).cefr_source, 'batch', 'an unchanged level keeps where it came from');
}));

test('a meaning a learner has saved is not deleted, and a place cannot point at a meaning of another word', () => withApi(async (call, trx) => {
	const e = await wordWith(trx, `(SELECT count(*) FROM lex_senses s WHERE s.entry_id = e.id AND s.source = 'basic_words') = 2`);
	const form = (await call('GET', one, { id: e.id })).body.data;
	const [first, second] = form.senses;
	await trx('lex_occurrences').where('sense_id', second.id).delete();
	await trx('learner_known_senses').insert({ user_id: (await trx('directus_users').first('id')).id, sense_id: second.id });
	assert.equal((await call('PUT', one, { id: e.id }, { body: { ...form, senses: [first] } })).status, 409);
	assert.equal((await call('DELETE', one, { id: e.id })).status, 409);
	const other = await trx('lex_occurrences').whereNot('entry_id', e.id).first('id');
	await assert.rejects(trx.transaction((t: any) => t('lex_occurrences').where('id', other.id).update({ sense_id: first.id })), /lex_occurrences_sense_id_fkey/);
	assert.ok(first && second);
}));

test('a second meaning with a level and an example is taught; it can be stopped, read differently and, unused, deleted', () => withApi(async (call, trx) => {
	const e = await wordWith(trx, `(SELECT count(*) FROM lex_senses s WHERE s.entry_id = e.id) = 1 AND (SELECT count(*) FROM lex_occurrences o WHERE o.entry_id = e.id AND o.owner_type = 'word') = 1`);
	const params = { id: e.id };
	const open = async () => (await call('GET', one, params)).body.data;
	const put = async (form: any) => call('PUT', one, params, { body: { ...form, level: form.level, ipa: form.ipa ?? '' } });
	const form = await open();
	form.senses.push({ id: '', pos: 'verb', cefr: 'B2', ipa: '/second/', teach: true, short: 'nghĩa thử', meaning: '', en: '', example: `They ${e.norm} it.`, example_tr: '', topics: [] });
	assert.equal((await put(form)).status, 200);
	const saved = await open();
	const second = saved.senses[1];
	assert.deepEqual([second.ipa, second.teach, second.cefr], ['/second/', true, 'B2']);
	const place = () => trx('lex_occurrences').where('sense_id', second.id).first('owner_type', 'n');
	assert.equal((await place()).owner_type, 'word');
	assert.ok((await place()).n > 1);
	second.teach = false;
	assert.equal((await put(saved)).status, 200);
	const stopped = await open();
	assert.equal(stopped.senses[1].teach, false);
	stopped.senses.splice(1, 1);
	assert.equal((await put(stopped)).status, 200, 'no session has used it');
	assert.equal((await open()).senses.length, 1);
	assert.equal(await trx('lex_occurrences').where('sense_id', second.id).first('id'), undefined);
}));
