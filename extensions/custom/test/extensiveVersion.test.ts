import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { queueLineEdit, resolveLineEdit } from '../src/lib/lines';
import { registerExtensiveRoutes } from '../src/v1/extensiveRoutes';

test('Extensive keeps answer evidence, the score denominator and transcript when reopening after edits', async () => {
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
        const segment = randomUUID();
        const id = randomUUID();
        const final = randomUUID();
        const text = 'The keys are on the desk.';
        const sub = 'Chìa khóa ở trên bàn.';
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk' });
        await trx('el_lessons').insert({ id: lesson, source_video_id: video, status: 'published', start_ms: 1000, end_ms: 5000, is_premium: false, level: 4 });
        await trx('el_levels').insert({ user_id: user, level: 4, source: 'default' });
        // An earlier attempt makes this one a redo, so the integration test exercises finish without XP or gem rewards.
        await trx('el_attempts').insert({ user_id: user, lesson_id: lesson, kind: 'first', finished_at: trx.fn.now() });
        await trx('el_segments').insert({ id: segment, lesson_id: lesson, n: 1, start_ms: 1000, end_ms: 5000 });
        const seed = { lesson_id: lesson, prompt: 'Where?', options: JSON.stringify(['Desk', 'Car']), answer: 0, answer_start: 1000, answer_end: 3000, explain: 'It says desk.' };
        await trx('el_questions').insert([{ ...seed, id, n: 1, segment_id: segment }, { ...seed, id: final, n: 2 }]);
        await trx('video_lines').insert({ id: line, source_video_id: video, kind: 'sentence', start_ms: 1000, end_ms: 3000, text });
        await trx('question_lines').insert({ line_id: line, source_id: id, source: 'el_question' });
        await trx('video_line_translations').insert({ line_id: line, languages_code: 'vi-VN', text: sub, source_hash: trx.raw('md5(?)', [text]), origin: 'human' });

        const routes = new Map<string, (req: any, res: any) => Promise<void>>();
        const register = (method: string) => (path: string, fn: (req: any, res: any) => Promise<void>) => routes.set(method + path, fn);
        registerExtensiveRoutes({ get: register('GET'), post: register('POST') }, { database: trx, logger: console });
        const request = async (method: string, path: string, who: string, body = {}, params = {}, query = {}) => {
            let status = 200;
            let payload: any;
            const res = { status(code: number) { status = code; return this; }, json(data: unknown) { payload = data; } };
            await routes.get(method + '/extensive/' + path)!({ accountability: { user: who }, body, params, query }, res);
            return { status, data: payload?.data };
        };
        const initial = await request('POST', 'lessons/:key/start', user, {}, { key: lesson });
        assert.equal(initial.status, 200);
        const attempt = initial.data.attempt_id;
        assert.equal(initial.data.playback.lines[0].tr, sub);
        assert.equal(initial.data.playback.segments[0].questions[0].key.lines[0].text, text);

        await trx('el_questions').where({ id }).update({ answer: 1, prompt: 'Edited' });
        await trx('el_questions').where({ id: final }).delete();
        await trx('el_lessons').where({ id: lesson }).update({ end_ms: 9000 });
        const proposal = await queueLineEdit(trx, line, { text: 'Different words.', start_ms: 2000 }, { author: user });
        assert.ok(proposal);
        await resolveLineEdit(trx, proposal.pending_review, user, 'published');
        await trx('video_line_translations').where('line_id', line).delete();

        const resumed = await request('POST', 'lessons/:key/start', user, { mode: 'resume', lang: 'ja-JP' }, { key: lesson });
        assert.deepEqual(resumed.data.playback, initial.data.playback);
        const openLesson = await request('GET', 'lessons/:key', user, {}, { key: lesson });
        assert.equal(openLesson.data.end, 5000);
        const answer = (question_id: string, choice: number) => request('POST', 'answer', user, { attempt_id: attempt, question_id, choice });
        assert.equal((await answer(id, 9)).status, 400);
        const old = await answer(id, 1);
        assert.equal(old.data.right, false);
        assert.equal(old.data.lines[0].tr, sub);
        assert.equal((await answer(id, 0)).data.right, true);
        assert.equal((await answer(final, 0)).data.right, true);

        const done = await request('POST', 'attempts/:id/finish', user, { listened_s: 60 }, { id: attempt });
        assert.equal(done.status, 200);
        assert.equal(done.data.right, 1);
        assert.equal(done.data.total, 2);
        assert.equal(done.data.missed[0].lines[0].text, text);
        assert.equal((await trx('el_attempts').where({ id: attempt }).first()).listened_s, 12);
        const reopened = await request('GET', 'attempts/:id', user, {}, { id: attempt });
        assert.deepEqual(reopened.data.playback, initial.data.playback);
        assert.equal(reopened.data.right, 1);
        assert.equal((await request('GET', 'attempts/:id', other, {}, { id: attempt })).status, 404);
        const after = await request('GET', 'lessons/:key/after', user, {}, { key: lesson }, { attempt_id: attempt, lang: 'ja-JP' });
        assert.equal(after.data.lines[0].tr, sub);
        // A report names the attempt and question: what was delivered comes from the pinned version, only for the owner's own attempt
        await trx.raw('CREATE TABLE IF NOT EXISTS el_issues (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lesson_id uuid, user_id uuid, issue text, comment text, status text DEFAULT \'new\', date_created timestamptz DEFAULT now())');
        await trx.raw('ALTER TABLE el_issues ADD COLUMN IF NOT EXISTS delivery jsonb');
        const report = (who: string) => request('POST', 'lessons/:key/issue', who, { issue: 'wrong_answer', attempt_id: attempt, question_id: id }, { key: lesson });
        assert.equal((await report(user)).status, 200);
        assert.equal((await report(other)).status, 200);
        const reports = await trx('el_issues').where('lesson_id', lesson).orderBy('date_created');
        assert.equal(reports[0].delivery.attempt_id, attempt);
        assert.equal(reports[0].delivery.question.prompt, 'Where?');
        assert.equal(reports[0].delivery.question.answer, 0);
        assert.equal(reports[1].delivery, null);
        const restart = await request('POST', 'lessons/:key/start', user, { mode: 'restart', lang: 'ja-JP' }, { key: lesson });
        assert.equal(restart.data.playback.end, 9000);
        assert.equal(restart.data.playback.final, null);
        assert.equal(restart.data.playback.lines[0].tr, null);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
