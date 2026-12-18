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
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 2, max: 10 } });
after(() => db.destroy());

// Commits for real (two connections must see each other): run on a scratch copy only, it removes what it made
test('the daily session and a self-practice answer arriving together count the item once, with one weight', async () => {
	const item = await db('learn_items').where({ active: true }).whereNot('family', 'M2').whereNotNull('family').first('id', 'source', 'source_id', 'source_key', 'family');
	assert.ok(item);
	const place = { source: item.source, sourceId: item.source_id, key: item.source_key };
	const users: string[] = [];
	try {
		const ref = randomUUID();
		await db('directus_users').insert({ id: ref, email: `pc-${ref}@example.com`, status: 'active' });
		await db('learner_profile').insert({ user_id: ref, level: 5 });
		users.push(ref);
		await recordAnswers(db, ref, [{ item: place, right: true }]);
		const full = Number((await db('learner_skill').where({ user_id: ref, family: item.family }).first('theta')).theta);
		const seen = new Set<number>();
		for (let i = 0; i < 12; i++) {
			const u = randomUUID();
			await db('directus_users').insert({ id: u, email: `pc-${u}@example.com`, status: 'active' });
			await db('learner_profile').insert({ user_id: u, level: 5 });
			users.push(u);
			await Promise.all(i % 2
				? [recordAnswers(db, u, [{ item: place, right: true }]), recordAnswers(db, u, [{ item: place, right: true }], { practice: true })]
				: [recordAnswers(db, u, [{ item: place, right: true }], { practice: true }), recordAnswers(db, u, [{ item: place, right: true }])]);
			const row = await db('learner_skill').where({ user_id: u, family: item.family }).first('theta', 'n');
			const theta = Number(row.theta);
			// either source may win the race, but only one counts: the skill moved by the full step or by half of it, never both
			assert.ok(Math.abs(theta - full) < 1e-9 || Math.abs(theta - full / 2) < 1e-9, `${theta} is neither ${full} nor ${full / 2}`);
			assert.equal(Number(row.n), 1);
			seen.add(Math.round(theta * 1e6));
			assert.equal((await db('learn_item_seen').where({ user_id: u, item_id: item.id })).length, 1);
		}
		assert.ok(seen.size >= 1);
	} finally {
		await db('learn_answer_log').where('item_id', item.id).whereRaw("theta in (select theta from learner_skill where user_id = any(?))", [users]).delete().catch(() => {});
		await db('learn_item_seen').whereIn('user_id', users).delete();
		await db('learner_skill').whereIn('user_id', users).delete();
		await db('learner_profile').whereIn('user_id', users).delete();
		await db('directus_users').whereIn('id', users).delete();
	}
});
