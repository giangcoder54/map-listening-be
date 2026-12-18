import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

test('video pool rejects opposite claims from lesson, exam and example writers', async () => {
    assert.equal(process.env.DB_DATABASE, 'transcript_qa');
    assert.equal(process.env.DB_HOST, 'db');
    const modules = '/directus/node_modules/.pnpm';
    const dir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(dir);
    const knex = createRequire(import.meta.url)(modules + '/' + dir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: { host: 'db', database: 'transcript_qa', user: 'transcript_qa', password: process.env.DB_PASSWORD } });
    const video = randomUUID();
    const other = randomUUID();
    const line = randomUUID();
    const lesson = randomUUID();
    const phrase = randomUUID();
    const question = randomUUID();
    const passage = randomUUID();
    const indexed = randomUUID();
    try {
        await db('source_videos').insert([{ id: video }, { id: other }]);
        await db('video_lines').insert({ id: line, source_video_id: other, kind: 'sentence', start_ms: 1000, end_ms: 2000, text: 'A sample line.' });
        const races = await Promise.allSettled([
            db('il_lessons').insert({ id: lesson, source_video_id: video }),
            db('learn_passages').insert({ source_video_id: video, pool: 'test', start_ms: 5000, end_ms: 8000 }),
        ]);
        assert.equal(races.filter((result) => result.status === 'fulfilled').length, 1);
        assert.equal(races.find((result) => result.status === 'rejected')?.reason.constraint, 'video_content_pool_split');
        await db('diag_items').insert({ id: phrase, line_id: line });
        await assert.rejects(db('lex_occurrences').insert({ line_id: line }), { constraint: 'video_content_pool_split' });
        await assert.rejects(db('el_lessons').insert({ id: randomUUID(), source_video_id: other }), { constraint: 'video_content_pool_split' });
        await db('learn_passages').insert({ id: passage, source_video_id: other, pool: 'test', start_ms: 5000, end_ms: 8000 });
        await db('test_questions').insert({ id: question, source_video_id: other });
        await assert.rejects(db('learn_items').insert({ id: indexed, source_id: question, source: 'test_question', passage_id: passage, state: 'practice' }),
            { constraint: 'video_content_pool_split' });
        await db('learn_items').insert({ id: indexed, source_id: question, source: 'test_question', passage_id: passage, state: 'trial' });
        await db('diag_items').where({ id: phrase }).delete();
        await assert.rejects(db('listening_clips').insert({ id: randomUUID(), source_video_id: other }), { constraint: 'video_content_pool_split' });
    } finally {
        try {
            await db('learn_items').where({ id: indexed }).delete();
            await db('test_questions').where({ id: question }).delete();
            await db('learn_passages').where({ id: passage }).delete();
            await db('diag_items').where({ id: phrase }).delete();
            await db('il_lessons').where({ id: lesson }).delete();
            await db('learn_passages').where('source_video_id', video).delete();
            await db('video_lines').where({ id: line }).delete();
            await db('source_videos').whereIn('id', [video, other]).delete();
        } finally {
            await db.destroy();
        }
    }
});
