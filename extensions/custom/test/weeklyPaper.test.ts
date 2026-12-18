import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { mock } from 'node:test';
import { closeExpired, reportTestQuestion, saveTestAnswer, startTest, submitTest } from '../src/lib/level/levelTest';

test('weekly paper survives edits and source removal on resume, manual submission and timeout', async () => {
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
        const secondUser = randomUUID();
        const legacyUser = randomUUID();
        const video = randomUUID();
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk', has_burned_subs: false });
        await trx('learner_profile').insert([{ user_id: user, level: 1 }, { user_id: secondUser, level: 1 }, { user_id: legacyUser, level: 1 }]);
        await trx('level_skills').insert({ level: 1, family: 'F1', sort: 1 });
        const ids = Array.from({ length: 21 }, () => randomUUID());
        await trx('test_questions').insert(ids.map((id) => ({
            id, source_video_id: video, prompt: 'Where?', options: JSON.stringify(['Desk', 'Car']), answer: 0, start_ms: 1000, end_ms: 2000,
        })));
        const items = ids.map((source_id, index) => ({
            id: randomUUID(), source_id, source: 'test_question', source_key: '', family: 'F1', format: 'choice',
            active: true, level: 1, state: index === 20 ? 'trial' : 'test',
        }));
        await trx('learn_items').insert(items);

        let initial: Awaited<ReturnType<typeof startTest>>;
        let timed: typeof initial;
        mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-19T13:00:00Z').getTime() });
        try {
            initial = await startTest(trx, user, 'vi-VN');
            timed = await startTest(trx, secondUser, 'vi-VN');
        } finally { mock.timers.reset(); }
        assert.equal(initial.questions.length, 21);
        const questionId = items[0]!.id;
        const trialId = items[20]!.id;
        const first = initial.questions.find((question) => question.id === questionId);
        assert.equal(first?.options[0]?.text, 'Desk');
        assert.equal(first?.start, 1000);
        assert.equal(Object.hasOwn(first!, 'answer_id'), false);
        const issued = await trx('test_attempts').where('id', initial.attempt_id).first('items', 'window_id');
        await trx('test_attempts').insert({
            user_id: legacyUser, kind: 'weekly', level: 1, window_id: issued.window_id,
            items: JSON.stringify(issued.items), started_at: trx.raw('clock_timestamp()'),
        });
        await trx('test_questions').whereIn('id', ids).update({
            prompt: 'Edited', options: JSON.stringify(['Car', 'Desk']), answer: 1, start_ms: 5000,
        });
        const legacy = await startTest(trx, legacyUser, 'vi-VN');
        assert.equal(legacy.questions.find((question) => question.id === questionId)?.start, 5000);
        await trx('learn_items').whereIn('id', items.slice(0, 20).map((item) => item.id)).delete();
        await trx('growth_settings').insert({ level_rules: JSON.stringify({ pass_total: 95 }) });
        const reopened = await startTest(trx, user, 'ja-JP');
        assert.deepEqual(reopened.questions, initial.questions);

        for (const [owner, attempt] of [[user, initial.attempt_id], [secondUser, timed.attempt_id]]) {
            await saveTestAnswer(trx, owner, attempt, { question_id: questionId, option_id: 'o0' });
            await saveTestAnswer(trx, owner, attempt, { question_id: trialId, option_id: 'o0' });
        }
        // A report keeps the delivered question (not the edited source) and moves no score; another learner's attempt is refused
        await trx.raw(`CREATE TABLE IF NOT EXISTS level_issues (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), item_id uuid NOT NULL, user_id uuid, issue text NOT NULL,
            comment text, typed text, source text, question text NOT NULL DEFAULT '', answer text NOT NULL DEFAULT '', video_id text NOT NULL DEFAULT '', start_ms int NOT NULL DEFAULT 0,
            end_ms int, status text NOT NULL DEFAULT 'new', resolution text, delivery jsonb, date_created timestamptz NOT NULL DEFAULT now())`);
        await assert.rejects(reportTestQuestion(trx, secondUser, initial.attempt_id, { question_id: questionId, issue: 'wrong_answer' }), { status: 404 });
        await assert.rejects(reportTestQuestion(trx, user, initial.attempt_id, { question_id: questionId, issue: 'nope' }), { status: 422 });
        await reportTestQuestion(trx, user, initial.attempt_id, { question_id: questionId, issue: 'wrong_answer', comment: 'sai' });
        const filed = await trx('level_issues').where('user_id', user);
        assert.equal(filed.length, 1);
        assert.equal(filed[0].delivery.channel, 'test');
        assert.equal(filed[0].delivery.pinned, true);
        assert.equal(filed[0].delivery.submitted_option_id, 'o0');
        assert.equal(filed[0].question, 'Where?');
        assert.equal(filed[0].delivery.options[0].text, 'Desk');
        // 20 scored questions in 10 minutes and 1 trial one: the paper runs 600 + ceil(600 x 1 / 20) = 630 seconds, fixed at issue
        assert.equal((await trx('test_attempt_papers').where('attempt_id', initial.attempt_id).first()).paper.time_s, 630);
        await trx('test_attempts').where('id', initial.attempt_id).update({ started_at: trx.raw("now() - interval '680 seconds'") });
        await saveTestAnswer(trx, user, initial.attempt_id, { question_id: items[1]!.id, option_id: 'o0' });
        await trx('test_attempts').where('id', initial.attempt_id).update({ started_at: trx.raw("now() - interval '700 seconds'") });
        await assert.rejects(saveTestAnswer(trx, user, initial.attempt_id, { question_id: items[2]!.id, option_id: 'o0' }), /TIME_UP/);
        await trx('test_attempts').where('id', initial.attempt_id).update({ started_at: trx.raw('clock_timestamp()') });
        const result = await submitTest(trx, user, initial.attempt_id, 'vi-VN');
        assert.equal(result.pct, 10);
        assert.equal(result.need_pct, 80);
        assert.equal((await trx('learn_item_seen').where({ user_id: user, item_id: trialId }).first())?.times, 1);
        assert.equal((await submitTest(trx, user, initial.attempt_id, 'vi-VN')).pct, 10);
        await trx('test_attempts').where('id', timed.attempt_id).update({ started_at: trx.raw("now() - interval '30 minutes'") });
        assert.equal(await closeExpired(trx, secondUser, (error) => { throw error; }), 1);
        assert.equal((await trx('test_attempts').where('id', timed.attempt_id).first()).percent, 5);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
