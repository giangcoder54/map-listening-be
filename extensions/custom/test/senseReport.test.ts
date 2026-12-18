import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { registerWordsRoutes } from '../src/v1/wordsRoutes';

test('A listening-review report keeps what the learner was given and refuses another learner\'s attempt', async () => {
    assert.equal(process.env.DB_DATABASE, 'transcript_qa');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: { host: 'db', database: 'transcript_qa', user: 'transcript_qa', password: process.env.DB_PASSWORD } });
    const trx = await db.transaction();
    try {
        const user = randomUUID();
        const other = randomUUID();
        const video = randomUUID();
        const line = randomUUID();
        const occurrence = randomUUID();
        const attemptId = randomUUID();
        await trx.raw(`CREATE TABLE IF NOT EXISTS level_issues (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), item_id uuid NOT NULL, user_id uuid, issue text NOT NULL,
            comment text, typed text, source text, question text NOT NULL DEFAULT '', answer text NOT NULL DEFAULT '', video_id text NOT NULL DEFAULT '', start_ms int NOT NULL DEFAULT 0,
            end_ms int, status text NOT NULL DEFAULT 'new', resolution text, delivery jsonb, date_created timestamptz NOT NULL DEFAULT now())`);
        await trx.raw('CREATE TABLE IF NOT EXISTS lex_occurrences (id uuid PRIMARY KEY, line_id uuid)');
        await trx.raw(`CREATE TABLE IF NOT EXISTS sense_listening_attempts (id uuid PRIMARY KEY, user_id uuid, sense_id uuid, occurrence_id uuid, payload jsonb, outcome text, understood boolean)`);
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk' });
        await trx('video_lines').insert({ id: line, source_video_id: video, kind: 'sentence', start_ms: 1000, end_ms: 3000, text: 'The bank was closed.' });
        await trx('lex_occurrences').insert({ id: occurrence, line_id: line });
        const options = [{ id: 'a', text: 'ngân hàng' }, { id: 'b', text: 'bờ sông' }];
        await trx('sense_listening_attempts').insert({
            id: attemptId, user_id: user, sense_id: randomUUID(), occurrence_id: occurrence,
            payload: JSON.stringify({ video_id: 'abcdefghijk', start: 1000, end: 3000, heard_as: 'bank', options, answer_id: 'a' }), outcome: 'answered', understood: false,
        });
        const routes = new Map<string, (req: any, res: any) => Promise<void>>();
        const register = (method: string) => (path: string, fn: (req: any, res: any) => Promise<void>) => routes.set(method + path, fn);
        registerWordsRoutes({ get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') }, { database: trx, logger: console });
        const report = async (who: string, body: object) => {
            let status = 200;
            const res = { status(code: number) { status = code; return this; }, json() {} };
            await routes.get('POST/words/sense-attempts/:id/report')!({ accountability: { user: who }, body, params: { id: attemptId }, query: {} }, res);
            return status;
        };
        assert.equal(await report(user, { issue: 'bogus' }), 400);
        assert.equal(await report(other, { issue: 'wrong_answer' }), 404);
        assert.equal(await report(user, { issue: 'wrong_answer', comment: 'sai' }), 200);
        const rows = await trx('level_issues');
        assert.equal(rows.length, 1);
        assert.equal(rows[0].delivery.channel, 'sense');
        assert.equal(rows[0].delivery.attempt_id, attemptId);
        assert.equal(rows[0].delivery.answer_id, 'a');
        assert.equal(rows[0].delivery.submitted_option_id, null);
        assert.equal(rows[0].delivery.lines[0].text, 'The bank was closed.');
        assert.equal(rows[0].answer, 'ngân hàng');
        assert.equal(rows[0].item_id, occurrence);
        assert.equal(rows[0].video_id, 'abcdefghijk');
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
