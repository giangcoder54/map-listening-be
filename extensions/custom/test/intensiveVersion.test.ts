import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { queueLineEdit, resolveLineEdit } from '../src/lib/lines';
import { registerIntensiveRoutes } from '../src/v1/intensiveRoutes';

test('Intensive gives identical learners one stored version and preserves playback, checks and gist after editing', async () => {
    assert.equal(process.env.DB_DATABASE, 'transcript_qa');
    assert.equal(process.env.DB_HOST, 'db');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: { host: 'db', database: 'transcript_qa', user: 'transcript_qa', password: process.env.DB_PASSWORD } });
    const trx = await db.transaction();
    try {
        const user = randomUUID();
        const other = randomUUID();
        const lesson = randomUUID();
        const video = randomUUID();
        const line = randomUUID();
        const sentence = randomUUID();
        const text = 'The keys are on the desk.';
        const sub = 'Chìa khóa ở trên bàn.';
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk' });
        await trx('il_lessons').insert({
            id: lesson, source_video_id: video, status: 'published', start_ms: 1000, end_ms: 3000, is_premium: false,
            gist_prompt: 'Where are the keys?', gist_options: JSON.stringify(['Desk', 'Car']), gist_answer: 0,
        });
        await trx('video_lines').insert({ id: line, source_video_id: video, kind: 'sentence', start_ms: 1000, end_ms: 3000, text });
        await trx('il_sentences').insert({ id: sentence, lesson_id: lesson, line_id: line, n: 1, start_ms: 1000, end_ms: 3000, text, traps: '[]' });
        await trx('video_line_translations').insert({ line_id: line, languages_code: 'vi-VN', text: sub, source_hash: trx.raw('md5(?)', [text]), origin: 'human' });
        const routes = new Map<string, (req: any, res: any) => Promise<void>>();
        const register = (method: string) => (path: string, fn: (req: any, res: any) => Promise<void>) => routes.set(method + path, fn);
        registerIntensiveRoutes({ get: register('GET'), post: register('POST') }, { database: trx, logger: console });
        const request = async (method: string, path: string, userId: string, body = {}, params = {}, query = {}) => {
            let status = 200;
            let payload: any;
            const res = { status(code: number) { status = code; return this; }, json(data: unknown) { payload = data; } };
            await routes.get(method + '/intensive/' + path)!({ accountability: { user: userId }, body, params, query }, res);
            return { status, data: payload.data };
        };
        const start = (who: string, lang = 'vi-VN') => request('POST', 'lessons/:key/start', who, { lang }, { key: lesson });
        const initial = await start(user);
        assert.equal(initial.status, 200);
        const attemptId = initial.data.attempt_id;
        assert.equal(initial.data.playback.sentences[0].start, 1000);
        assert.equal(Buffer.from(initial.data.playback.sentences[0].sk, 'base64').toString(), sub);
        assert.equal(Object.hasOwn(initial.data.playback.gist, 'answer'), false);
        const otherStart = await start(other);
        const ids = [attemptId, otherStart.data.attempt_id];
        const links = await trx('il_attempt_versions').whereIn('attempt_id', ids);
        assert.equal(links.length, 2);
        assert.equal(new Set(links.map((link: any) => link.version_hash)).size, 1);
        assert.equal((await request('GET', 'lessons/:key/gist-answer', user, {}, { key: lesson }, { attempt_id: attemptId })).status, 404);

        await trx('il_lessons').where('id', lesson).update({ gist_answer: 1, gist_prompt: 'Edited', end_ms: 5000 });
        await trx('il_sentences').where('id', sentence).update({ text: 'Different words.', start_ms: 2000 });
        const proposal = await queueLineEdit(trx, line, { text: 'Different words.', start_ms: 2000 }, { author: user });
        assert.ok(proposal);
        await resolveLineEdit(trx, proposal.pending_review, user, 'published');
        await trx('video_line_translations').where('line_id', line).delete();
        const check = await request('POST', 'check', user, { sentence_id: sentence, attempt_id: attemptId, typed: text, lang: 'ja-JP' });
        assert.equal(check.status, 200);
        assert.equal(check.data.text, text);
        assert.equal(check.data.right, check.data.total);
        assert.equal(check.data.sub, sub);
        assert.equal((await trx('il_results').where('attempt_id', attemptId).first()).answer_text, text);
        const resume = await start(user, 'ja-JP');
        assert.deepEqual(resume.data.playback, initial.data.playback);
        assert.equal(resume.data.resume.rows[0].check.text, text);
        await request('POST', 'lessons/:key/gist', user, { attempt_id: attemptId, choice: 0 }, { key: lesson });
        assert.equal((await trx('il_attempts').where('id', attemptId).first()).gist_right, true);
        await trx('il_attempts').where('id', attemptId).update({ finished_at: trx.fn.now() });
        const result = await request('GET', 'attempts/:id', user, {}, { id: attemptId });
        assert.deepEqual(result.data.playback, initial.data.playback);
        assert.equal(result.data.rows[0].check.sub, sub);
        assert.equal((await request('GET', 'attempts/:id', other, {}, { id: attemptId })).status, 404);
        assert.equal((await request('GET', 'lessons/:key/gist-answer', user, {}, { key: lesson }, { attempt_id: attemptId })).data.answer, 0);
        const fresh = await start(user, 'ja-JP');
        assert.equal(fresh.data.playback.sentences[0].start, 2000);
        assert.equal(fresh.data.playback.sentences[0].sk, undefined);
        // A report names the attempt: the delivered sentence is kept from the pinned version, not from the client or the edited source
        await trx.raw('CREATE TABLE IF NOT EXISTS il_issues (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lesson_id uuid, sentence_n int, user_id uuid, issue text, comment text, typed text, status text DEFAULT \'new\', date_created timestamptz DEFAULT now())');
        await trx.raw('ALTER TABLE il_issues ADD COLUMN IF NOT EXISTS delivery jsonb');
        const report = (who: string, body: object) => request('POST', 'lessons/:key/issue', who, { issue: 'subtitle_off', sentence: 1, ...body }, { key: lesson });
        assert.equal((await report(user, { attempt_id: attemptId })).status, 200);
        assert.equal((await report(other, { attempt_id: attemptId })).status, 200);
        const reports = await trx('il_issues').where('lesson_id', lesson).orderBy('date_created');
        assert.equal(reports[0].delivery.attempt_id, attemptId);
        assert.equal(reports[0].delivery.sentence.text, text);
        assert.equal(reports[0].delivery.sentence.start_ms, 1000);
        assert.equal(reports[1].delivery, null);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
