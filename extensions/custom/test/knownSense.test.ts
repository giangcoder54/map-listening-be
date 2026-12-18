import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { keepWord, newWordsLeft, pickWords } from '../src/lib/level/levelWords';
import { declareKnownSense, saveSenseReview } from '../src/lib/senseReview';
import { vnDay } from '../src/lib/days';

test('knowing one sense leaves the other sense teachable without marking it heard', async () => {
    assert.equal(process.env.DB_DATABASE, 'guidelingo_full_qa');
    assert.equal(process.env.DB_HOST, 'db');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: {
        host: 'db', database: 'guidelingo_full_qa', user: 'full_qa', password: process.env.DB_PASSWORD,
    } });
    const trx = await db.transaction();
    try {
        const user = randomUUID();
        const entry = '90000000-0000-4000-8000-000000000041';
        const financial = '90000000-0000-4000-8000-000000000042';
        const river = '90000000-0000-4000-8000-000000000043';
        await trx('directus_users').insert({ id: user });
        await trx('lex_entries').where('id', entry).update({ cefr: 'A2' });
        await trx('lex_sense_translations').insert({ sense_id: financial, lang: 'vi-VN', short: 'ngân hàng', meaning: 'ngân hàng', source: 'qa' })
            .onConflict(['sense_id', 'lang']).ignore();
        await trx('lex_known').insert({ user_id: user, entry_id: entry });
        await declareKnownSense(trx, user, financial);
        await declareKnownSense(trx, user, financial);
        const planned = await pickWords(trx, user, 1, [], 1, 'word');
        assert.equal(planned.length, 1);
        const example = await trx('lex_occurrences').where('id', planned[0]).first('sense_id');
        assert.equal(example.sense_id, river);
        assert.equal((await trx('learner_known_senses').where('user_id', user)).length, 1);
        assert.equal((await trx('learner_sense_reviews').where('user_id', user)).length, 0);
        await saveSenseReview(trx, user, river, planned[0]);
        assert.deepEqual(await pickWords(trx, user, 1, [], 1, 'word'), []);

        const standalone = randomUUID();
        const financialExample = '90000000-0000-4000-8000-000000000044';
        await trx('directus_users').insert({ id: standalone });
        const day = vnDay();
        await trx('user_words').insert(Array.from({ length: 8 }, (_, index) => ({
            user_id: standalone, word: `qa-legacy-${index}`, shown: `qa-legacy-${index}`, source: 'dict', learnt_on: day,
        })));
        assert.equal(await newWordsLeft(trx, standalone), 2);
        assert.equal(await keepWord(trx, standalone, financialExample, river, true), 'unavailable');
        assert.equal(await keepWord(trx, standalone, financialExample, financial, true), 'saved');
        assert.equal(await newWordsLeft(trx, standalone), 1);
        await trx('user_words').insert({ user_id: standalone, word: 'qa-extra', shown: 'qa-extra', source: 'dict', learnt_on: day });
        assert.equal(await keepWord(trx, standalone, planned[0], river, true), 'limit');
        assert.equal(await trx('learner_sense_reviews').where({ user_id: standalone, sense_id: river }).first('sense_id'), undefined);
        await trx('user_words').where({ user_id: standalone, word: 'qa-extra' }).delete();
        assert.equal(await keepWord(trx, standalone, planned[0], river, true), 'saved');
        assert.equal(await newWordsLeft(trx, standalone), 0);
        assert.equal(await keepWord(trx, standalone, financialExample, financial, true), 'saved');
        assert.equal(await newWordsLeft(trx, standalone, '2000-01-01'), 10);
        assert.equal((await trx('user_words').where({ user_id: standalone, word: 'bank' })).length, 1);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
