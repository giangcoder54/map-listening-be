import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { loadBankItems } from '../src/lib/bank';
import { PLAYABLE } from '../src/lib/level/playable';
import { registerAdminPracticeRoutes } from '../src/v1/adminPracticeRoutes';

test('legacy hidden clips stay hidden and the two channels can then be changed independently', async () => {
    assert.equal(process.env.DB_HOST, 'db');
    assert.equal(process.env.DB_DATABASE, 'guidelingo_full_qa');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: {
        host: 'db', database: 'guidelingo_full_qa', user: 'full_qa', password: process.env.DB_PASSWORD,
    } });
    const trx = await db.transaction();
    const clipId = '90000000-0000-4000-8000-000000000085';
    try {
        let channelHandler: any;
        registerAdminPracticeRoutes({
            get() {}, post() {}, patch() {}, delete() {},
            put(_path: string, handler: any) { channelHandler = handler; },
        }, { database: trx });
        const update = async (body: Record<string, unknown>, admin = true) => {
            let status = 200;
            const res = { status(code: number) { status = code; return this; }, json() {} };
            await channelHandler({ params: { clipId }, body, accountability: { user: 'qa-user', admin } }, res);
            return status;
        };
        const check = async (inBank: boolean, inDaily: boolean) => {
            assert.equal((await loadBankItems(trx, { clipId })).length, Number(inBank));
            const daily = await trx('daily_learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id')
                .where({ 'i.source': 'clip', 'i.source_id': clipId, 'i.active': true, 'i.state': 'practice', 'p.pool': 'practice' })
                .whereRaw(PLAYABLE).first('i.id');
            assert.equal(Boolean(daily), inDaily);
        };

        await trx.raw('SELECT learn_index_sync()');
        const indexed = await trx('learn_items').where({ source: 'clip', source_id: clipId }).first('id', 'active');
        assert.ok(indexed?.active);
        await check(false, false);
        assert.equal(await update({ daily_hidden: false }, false), 403);
        assert.equal(await update({ daily_hidden: 'false' }), 400);
        await check(false, false);
        assert.equal(await update({ daily_hidden: false }), 200);
        await check(false, true);
        assert.equal(await update({ hidden: false, daily_hidden: true }), 200);
        await check(true, false);
        assert.equal(await update({ daily_hidden: false }), 200);
        await check(true, true);
        assert.equal(await update({ hidden: true }), 200);
        await trx.raw('SELECT learn_index_sync()');
        await check(false, true);
        assert.deepEqual(await trx('learn_items').where({ source: 'clip', source_id: clipId }).first('id', 'active'), indexed);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
