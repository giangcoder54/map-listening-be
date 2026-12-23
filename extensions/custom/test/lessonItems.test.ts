import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { itemsOf, savableItem, savedItems } from '../src/lib/lessonItems';
import { registerAdminLessonItemRoutes } from '../src/v1/adminLessonItemRoutes';
import { registerAdminIntensiveRoutes } from '../src/v1/adminIntensiveRoutes';
import { registerAdminLinesRoutes } from '../src/v1/adminLinesRoutes';
import { registerAdminWordRoutes } from '../src/v1/adminWordRoutes';
import { registerExtensiveRoutes } from '../src/v1/extensiveRoutes';

/** What a lesson teaches (lib/lessonItems.ts, v1/adminLessonItemRoutes.ts) on the local database; every write is rolled back. */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const db = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex')({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
after(() => db.destroy());
const ROLLBACK = new Error('rollback');
type Call = (method: string, path: string, params?: any, body?: any, more?: any) => Promise<{ status: number; body: any }>;
const withApi = async (fn: (call: Call, trx: any) => Promise<void>) => {
	try {
		await db.transaction(async (trx: any) => {
			const routes = new Map<string, any>();
			const on = (m: string) => (path: string, h: any) => routes.set(m + path, h);
			const router = { get: on('GET'), post: on('POST'), put: on('PUT'), delete: on('DELETE'), patch: on('PATCH') };
			for (const register of [registerAdminLessonItemRoutes, registerAdminIntensiveRoutes, registerAdminLinesRoutes, registerAdminWordRoutes, registerExtensiveRoutes]) register(router, { database: trx, logger: { error: console.error }, env: {} } as any);
			await fn(async (method, path, params = {}, body = {}, more = {}) => {
				const out = { status: 200, body: null as any };
				const res: any = { status(s: number) { out.status = s; return res; }, json(b: any) { out.body = b; return res; }, set() { return res; }, setHeader() { return res; } };
				await routes.get(method + path)({ method, path, params, query: {}, headers: {}, body, accountability: { admin: true, user: 'qa' }, ...more }, res);
				return out;
			}, trx);
			throw ROLLBACK;
		});
	} catch (e) { if (e !== ROLLBACK) throw e; }
};
const IL = '/admin/intensive/:id/vocab', EL = '/admin/extensive/:id/vocab';
/** An Intensive sentence with a plain word that is not an item yet */
const spot = async (trx: any) => (await trx.raw(`SELECT s.lesson_id, s.id, s.line_id, l.text, split_part(l.text, ' ', 1) || ' ' || split_part(l.text, ' ', 2) AS two FROM il_sentences s JOIN video_lines l ON l.id = s.line_id
	WHERE l.text ~ '^[A-Za-z]+ [a-z]+ [a-z]+ ' AND NOT EXISTS (SELECT 1 FROM lesson_items i WHERE i.sentence_id = s.id) ORDER BY s.id LIMIT 1`)).rows[0];

test('every item of every lesson reads whole, and is said in its line', async () => {
	const lessons = await db('lesson_items').distinct('lesson_id').orderBy('lesson_id').limit(60);
	for (const { lesson_id } of lessons) for (const i of await itemsOf(db, lesson_id, 'vi-VN')) {
		assert.ok(i.meaning && i.term && i.text, JSON.stringify(i));
		assert.equal(!!i.sense_id, i.type === 'word');
	}
	const [en] = await itemsOf(db, lessons[0].lesson_id, 'en-US');
	assert.ok(en!.meaning);
	const [th] = await itemsOf(db, lessons[0].lesson_id, 'th-TH'), [vi] = await itemsOf(db, lessons[0].lesson_id, 'vi-VN');
	assert.equal(th!.meaning, vi!.meaning, 'no text in this language: the base one');
});

test('a sentence or a line with words of a lesson is not deleted under them', () => withApi(async (call, trx) => {
	const { rows: [i] } = await trx.raw(`SELECT i.id, i.lesson_id, i.sentence_id, i.line_id, i.term FROM lesson_items i JOIN il_lessons l ON l.id = i.lesson_id
		WHERE i.type = 'word' AND NOT EXISTS (SELECT 1 FROM lesson_items x WHERE x.sentence_id = i.sentence_id AND x.id <> i.id) ORDER BY i.id LIMIT 1`);
	await trx('il_attempts').where('lesson_id', i.lesson_id).delete();
	await trx('il_translations').where('lesson_id', i.lesson_id).delete();
	await trx('il_lessons').where('id', i.lesson_id).update({ status: 'draft' });
	const cut = () => call('DELETE', '/admin/intensive/:id/sentences/:sid', { id: i.lesson_id, sid: i.sentence_id });
	const no = await cut();
	assert.equal(no.status, 409);
	assert.ok(no.body.message.includes(i.term), no.body.message);
	assert.equal((await call('DELETE', IL + '/:item', { id: i.lesson_id, item: i.id })).status, 200);
	assert.equal((await cut()).status, 200);
	const { rows: [w] } = await trx.raw(`SELECT o.line_id FROM lex_occurrences o WHERE o.line_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM il_sentences s WHERE s.line_id = o.line_id)
		AND NOT EXISTS (SELECT 1 FROM question_lines q WHERE q.line_id = o.line_id) AND NOT EXISTS (SELECT 1 FROM transcript_line_reviews r WHERE r.line_id = o.line_id) LIMIT 1`);
	const line = await call('DELETE', '/admin/lines/:id', { id: w.line_id });
	assert.equal(line.status, 409);
	assert.ok(line.body.message.includes('từ vựng'), line.body.message);
}));

test('a grammar pattern: added, used again as the same row, refused twice in a sentence, kept while a lesson uses it', () => withApi(async (call, trx) => {
	const s = await spot(trx);
	const at = { line_id: s.line_id, surface: s.two };
	const made = await call('POST', IL, { id: s.lesson_id }, { type: 'grammar', ...at, pattern: { pattern: 'qa zz ... then', meaning: 'nghĩa thử', meaning_en: 'a test' } });
	assert.equal(made.status, 200, JSON.stringify(made.body));
	const item = (await itemsOf(trx, s.lesson_id, 'en-US')).find((i) => i.id === made.body.data.id)!;
	assert.deepEqual([item.type, item.meaning, item.sense_id], ['grammar', 'a test', null]);
	const listed = (await call('GET', IL, { id: s.lesson_id })).body.data.find((i: any) => i.id === item.id);
	assert.equal(listed.lessons, 1, 'the lessons that use it, not all lessons');
	assert.equal(await savableItem(trx, item.id), null, 'a pattern has no bookmark');
	assert.equal((await call('POST', IL, { id: s.lesson_id }, { type: 'grammar', ...at, pattern_id: item.pattern_id })).status, 422);
	assert.equal((await call('POST', '/admin/grammar-patterns', {}, { pattern: 'QA zz … then', meaning: 'x' })).status, 422, 'the same pattern is not made twice');
	assert.equal((await call('DELETE', '/admin/grammar-patterns/:id', { id: item.pattern_id })).status, 409);
	const found = (await call('GET', '/admin/lesson-items/find', {}, {}, { query: { type: 'grammar', q: 'qa zz' } })).body.data;
	assert.equal(found[0].lessons, 1);
	assert.equal((await call('DELETE', IL + '/:item', { id: s.lesson_id, item: item.id })).status, 200);
	assert.equal((await call('DELETE', '/admin/grammar-patterns/:id', { id: item.pattern_id })).status, 200);
}));

test('a word: a new meaning is not taught daily; a stored one is linked unchanged; words not said there are refused', () => withApi(async (call, trx) => {
	const s = await spot(trx);
	const at = { type: 'word', line_id: s.line_id };
	assert.equal((await call('POST', IL, { id: s.lesson_id }, { ...at, surface: 'zebra crossing', sense: {} })).status, 422);
	const sense = { word: 'qazz thing', pos: 'phrase', short: 'thứ để thử', en: 'a thing to test', cefr: 'B1' };
	const made = await call('POST', IL, { id: s.lesson_id }, { ...at, surface: s.two, sense, usage_en: 'a qazz thing', usage_tr: 'một thứ để thử' });
	assert.equal(made.status, 200, JSON.stringify(made.body));
	const item = (await itemsOf(trx, s.lesson_id, 'vi-VN')).find((i) => i.id === made.body.data.id)!;
	assert.deepEqual([item.term, item.meaning, item.daily, item.usage], ['qazz thing', 'thứ để thử', false, { en: 'a qazz thing', tr: 'một thứ để thử' }]);
	assert.equal((await call('POST', IL, { id: s.lesson_id }, { ...at, surface: s.two, sense })).status, 422, 'the meaning is in the store: pick it');
	const daily = await call('PUT', '/admin/words/senses/:sense/daily', { sense: item.sense_id }, { on: true });
	assert.equal(daily.status, 422); assert.match(daily.body.message, /câu ví dụ/);
	// Another meaning of the store
	const known = (await call('GET', '/admin/lesson-items/find', {}, {}, { query: { type: 'word', q: 'stopped' } })).body.data;
	assert.equal(known[0].term, 'stop', 'found by a form of it');
	const before = await trx('lex_sense_translations').where('sense_id', known[0].sense_id).select();
	assert.equal((await call('PUT', IL + '/:item', { id: s.lesson_id, item: item.id }, { ...at, surface: s.two, sense_id: known[0].sense_id })).status, 200);
	assert.deepEqual(await trx('lex_sense_translations').where('sense_id', known[0].sense_id).select(), before);
	assert.equal((await call('DELETE', IL + '/:item', { id: s.lesson_id, item: item.id })).status, 200);
	assert.equal(await trx('lex_occurrences').where('id', item.id).first(), undefined);
	assert.ok(await trx('lex_senses').where('id', item.sense_id).first(), 'the store keeps the meaning');
}));

test('Extensive: a daily place taken out of the list still teaches; no line notes there', () => withApi(async (call, trx) => {
	const o = await trx('lex_occurrences').where({ owner_type: 'el_lesson', daily: true }).whereNotNull('n').orderBy('id').first();
	assert.equal((await call('POST', EL, { id: o.el_lesson_id }, { type: 'note', line_id: o.line_id, surface: o.surface, text: 'x' })).status, 422);
	assert.equal((await call('DELETE', EL + '/:item', { id: o.el_lesson_id, item: o.id })).status, 200);
	assert.deepEqual(await trx('lex_occurrences').where('id', o.id).first('n', 'daily'), { n: null, daily: true });
	assert.ok(!(await itemsOf(trx, o.el_lesson_id, 'vi-VN')).some((i) => i.id === o.id));
}));

test('Extensive shows a usage only when the line says it, and keeps the daily ones when the item is saved', () => withApi(async (call, trx) => {
	const { rows: [o] } = await trx.raw(`SELECT o.id, o.el_lesson_id AS lesson, o.line_id, o.surface, o.sense_id, n.usage, v.text FROM lex_occurrences o JOIN lex_notes n ON n.occurrence_id = o.id AND n.lang = 'vi-VN' JOIN video_lines v ON v.id = o.line_id
		WHERE o.owner_type = 'el_lesson' AND o.n IS NOT NULL AND o.daily AND n.usage->0->>'en' = 'energy burden' LIMIT 1`);
	const read = async () => (await itemsOf(trx, o.lesson, 'vi-VN', { id: o.id }))[0]!;
	assert.equal((await read()).usage, null);
	const body = { type: 'word', line_id: o.line_id, surface: o.surface, sense_id: o.sense_id };
	assert.equal((await call('PUT', EL + '/:item', { id: o.lesson, item: o.id }, { ...body, usage_en: 'energy burden', usage_tr: 'x' })).status, 422);
	assert.equal((await call('PUT', EL + '/:item', { id: o.lesson, item: o.id }, { ...body, usage_en: 'a grave burden', usage_tr: 'một gánh nặng lớn' })).status, 200);
	assert.equal((await read()).usage!.en, 'a grave burden');
	const kept = (await trx('lex_notes').where({ occurrence_id: o.id, lang: 'vi-VN' }).first('usage')).usage;
	assert.deepEqual(kept.slice(1), o.usage, 'what the daily session shows is still there');
}));

test('saving a lesson word keeps its meaning, once, and unsaving takes only that one', () => withApi(async (call, trx) => {
	const user = (await trx('directus_users').orderBy('id').first('id')).id;
	const row = await trx('lesson_items').where('type', 'word').whereNull('sentence_id').orderBy('id').first();
	await trx('user_words').where('user_id', user).delete();
	const as = { accountability: { user, admin: false } }, path = '/extensive/vocab/:id/save';
	for (let k = 0; k < 2; k++) assert.equal((await call('POST', path, { id: row.id }, { saved: true }, as)).status, 200);
	const kept = await trx('user_words').where('user_id', user).select();
	assert.deepEqual([kept.length, kept[0].sense_id, kept[0].source_id], [1, row.sense_id, row.id]);
	const items = await itemsOf(trx, row.lesson_id, 'vi-VN');
	assert.deepEqual([...await savedItems(trx, user, items)], [row.id]);
	assert.equal((await trx.raw('SELECT user_word_sense(?, ?, NULL) AS s', [kept[0].word, row.id])).rows[0].s, row.sense_id);
	await call('POST', path, { id: row.id }, { saved: false }, as);
	assert.equal((await trx('user_words').where('user_id', user)).length, 0);
	const g = await trx('lesson_items').where('type', 'grammar').first('id');
	assert.equal((await call('POST', path, { id: g.id }, { saved: true }, as)).status, 404);
}));

test('a new word in the admin takes the line that says it', () => withApi(async (call, trx) => {
	const line = (await trx.raw(`SELECT d.w FROM wiktionary_en d WHERE length(d.w) > 8 AND d.w ~ '^[a-z]+$' AND NOT EXISTS (SELECT 1 FROM lex_entries e WHERE e.norm = d.w)
		AND EXISTS (SELECT 1 FROM el_lessons l JOIN video_lines v ON v.source_video_id = l.source_video_id AND v.kind = 'sentence' AND v.start_ms >= l.start_ms AND v.end_ms <= l.end_ms WHERE l.status = 'published' AND v.text ~* ('\\m' || d.w || '\\M')) LIMIT 1`)).rows[0];
	if (!line) return;
	const r = await call('POST', '/admin/words', {}, { word: line.w, level: 'B1', ipa: '', senses: [{ pos: 'noun', cefr: null, ipa: '', teach: true, short: 'thử', meaning: '', en: 'test', example: '', example_tr: '', topics: [] }], places: [] });
	assert.equal(r.status, 200, JSON.stringify(r.body));
}));
