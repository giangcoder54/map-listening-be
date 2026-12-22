/**
 * Questions that wait for a listening check (lib/level/soundCheck.ts, view daily_learn_items), on the local database in
 * a transaction that is rolled back.   npm run test:sound
 */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { saveSoundCheck, soundList } from '../src/lib/level/soundCheck';

const modules = '/directus/node_modules/.pnpm';
const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

test('only a question that passed the check is served, and a changed one waits again', async () => {
	const trx = await db.transaction();
	try {
		await trx('sound_checks').delete();
		const served = async (id: string) => !!(await trx('daily_learn_items').where('id', id).first('id'));
		const first = await soundList(trx, {});
		assert.ok(first.total > 0 && first.items.length > 0);
		assert.equal((await soundList(trx, { limit: 50 })).items.length, Math.min(50, first.total), 'every question counted can be shown');
		assert.ok(first.items.every((x) => x.question && x.answer && x.video_id && x.end_ms > x.start_ms));
		const { id } = first.items[0]!;
		assert.equal(await served(id), false, 'not listened to');
		await saveSoundCheck(trx, id, 'clear', null);
		assert.equal(await served(id), true, 'clear');
		assert.equal((await soundList(trx, {})).total, first.total - 1);
		await saveSoundCheck(trx, id, 'unclear', null);
		assert.equal(await served(id), false, 'cannot be told by ear');
		await saveSoundCheck(trx, id, 'hard', null);
		assert.equal(await served(id), true, 'hard but can be told');
		await trx('learn_items').where('id', id).update({ answer_hash: 'edited' });
		assert.equal(await served(id), false, 'the answer changed');
		assert.equal((await soundList(trx, { limit: 50 })).items.find((x) => x.id === id)?.changed, true);
		await saveSoundCheck(trx, id, null, null);
		assert.equal(await trx('sound_checks').first(), undefined);
		await assert.rejects(saveSoundCheck(trx, id, 'maybe', null));
	} finally { await trx.rollback(); }
});

test('questions of the other rules are served as before', async () => {
	const { rows } = await db.raw(`SELECT count(*)::int AS n FROM learn_items i WHERE NOT EXISTS (SELECT 1 FROM daily_learn_items d WHERE d.id = i.id)
		AND NOT EXISTS (SELECT 1 FROM listening_skills k WHERE k.id = i.skill_id AND k.sound_check)
		AND NOT EXISTS (SELECT 1 FROM daily_hidden_clips h WHERE i.source = 'clip' AND h.clip_id = i.source_id)`);
	assert.equal(rows[0].n, 0);
});
