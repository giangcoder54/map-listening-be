import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';
import { recordAnswers } from '../src/lib/level/ability';

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
if (!knexDir) throw new Error('run this inside the API container');
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

test('a first independent answer counts once: practice weighs half a daily one, assisted looks count nothing, no top-up', async () => {
	const trx = await db.transaction();
	try {
		const items = await trx('learn_items').where({ active: true }).whereNot('family', 'M2').whereNotNull('family').limit(3).select('id', 'source', 'source_id', 'source_key', 'family');
		assert.equal(items.length, 3, 'needs three indexed items');
		const place = (i: any) => ({ source: i.source, sourceId: i.source_id, key: i.source_key });
		const learner = async () => {
			const id = randomUUID();
			await trx('directus_users').insert({ id, email: `pw-${id}@example.com`, status: 'active' });
			await trx('learner_profile').insert({ user_id: id, level: 5 });
			return id;
		};
		const theta = async (u: string, family: string) => Number((await trx('learner_skill').where({ user_id: u, family }).first('theta'))?.theta ?? 0);
		const [x, y, z] = items;
		const [a, b, c] = [await learner(), await learner(), await learner()];
		// the same item, the same start: a daily answer moves the skill by D, a practice one by half of it
		await recordAnswers(trx, a, [{ item: place(x), right: true }]);
		await recordAnswers(trx, b, [{ item: place(x), right: true }], { practice: true });
		const full = await theta(a, x.family);
		const half = await theta(b, x.family);
		const start = 0; // bOfLevel(5)
		assert.ok(full > start);
		assert.ok(Math.abs((half - start) - (full - start) / 2) < 1e-9, `${half} vs ${full}`);
		// practice first, then the daily session: nothing more (no top-up); the other way round: still nothing more
		await recordAnswers(trx, b, [{ item: place(x), right: true }]);
		assert.equal(await theta(b, x.family), half);
		await recordAnswers(trx, a, [{ item: place(x), right: true }], { practice: true });
		assert.equal(await theta(a, x.family), full);
		// sent twice in one call: counted once
		await recordAnswers(trx, c, [{ item: place(y), right: true }, { item: place(y), right: true }]);
		const once = await theta(c, y.family);
		const d = await learner();
		await recordAnswers(trx, d, [{ item: place(y), right: true }]);
		assert.equal(once, await theta(d, y.family));
		// a hint (assisted) is met, not counted: the first independent answer afterwards still counts
		await recordAnswers(trx, d, [{ item: place(z), right: true, assisted: true }]);
		assert.equal(await theta(d, z.family), z.family === y.family ? once : 0);
		const seen = await trx('learn_item_seen').where({ user_id: d, item_id: z.id }).first('counted_at', 'times');
		assert.equal(seen.counted_at, null);
		const before = await theta(d, z.family);
		await recordAnswers(trx, d, [{ item: place(z), right: true }]);
		assert.notEqual(await theta(d, z.family), before);
		assert.ok((await trx('learn_item_seen').where({ user_id: d, item_id: z.id }).first('counted_at')).counted_at);
		assert.equal((await trx('learn_item_seen').where({ user_id: d, item_id: z.id }).first('times')).times, 2);
	} finally {
		await trx.rollback();
	}
});
