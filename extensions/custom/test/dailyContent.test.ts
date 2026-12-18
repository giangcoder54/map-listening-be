import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getSession, reportQuestion, saveAnswer, saveStage } from '../src/lib/level/levelSession';

test('Daily resumes the issued choices and evidence and grades them after source removal', async () => {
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
        const week = randomUUID();
        const session = randomUUID();
        const sameVersion = randomUUID();
        const nextVersion = randomUUID();
        const embedded = randomUUID();
        const legacy = randomUUID();
        const video = randomUUID();
        const line = randomUUID();
        const question = randomUUID();
        const item = randomUUID();
        const text = 'The keys are on the desk.';
        const sub = 'Chìa khóa ở trên bàn.';
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk' });
        await trx('learner_profile').insert({ user_id: user, level: 1 });
        await trx('level_skills').insert({ level: 1, family: 'F1', sort: 1 });
        await trx('plan_weeks').insert({ id: week, user_id: user, focus: 'F1', level: 1 });
        await trx('test_questions').insert({ id: question, source_video_id: video, prompt: 'Where?', options: JSON.stringify(['Desk', 'Car']), answer: 0, start_ms: 1000, end_ms: 3000 });
        await trx('video_lines').insert({ id: line, source_video_id: video, kind: 'sentence', text, start_ms: 1000, end_ms: 3000 });
        await trx('video_line_translations').insert({ line_id: line, languages_code: 'vi-VN', text: sub, source_hash: trx.raw('md5(?)', [text]), origin: 'human' });
        await trx('question_lines').insert({ line_id: line, source_id: question, source: 'test_question' });
        await trx('learn_items').insert({ id: item, source_id: question, source: 'test_question', source_key: '', family: 'F1', format: 'choice' });
        const payload = { user_id: user, week_id: week, n: 1, status: 'active', stages: JSON.stringify([{ key: 'main', items: [item], extra: true }]) };
        await trx('plan_sessions').insert([
            { id: session, ...payload }, { id: sameVersion, ...payload }, { id: nextVersion, ...payload },
            { id: legacy, ...payload, start_state: '{}' }, { id: embedded, ...payload, start_state: '{}' },
        ]);
        const first = await getSession(trx, user, session, 'vi-VN');
        const shown = first.stages[0]!.questions[0]!;
        assert.equal(shown.options[0]?.text, 'Desk');
        assert.equal(shown.proof?.[0]?.tr, sub);
        const second = await getSession(trx, user, sameVersion, 'vi-VN');
        assert.deepEqual(second.stages, first.stages);
        assert.deepEqual((await trx('plan_session_content').where({ session_id: session }).first('content')).content.entries, {});
        const pinned = await trx('plan_session_question_versions').where({ session_id: session, item_id: item }).first('version_hash');
        assert.ok(pinned?.version_hash);
        assert.deepEqual(await trx('plan_session_question_versions').where({ session_id: sameVersion, item_id: item }).first('version_hash'), pinned);
        const revision = await trx('question_delivery_versions').where({ item_id: item, version_hash: pinned.version_hash }).first('content');
        await trx('plan_session_content').insert({ session_id: embedded, content: JSON.stringify({ lang: 'vi-VN', entries: { [item]: revision.content } }) });
        await trx('test_questions').where({ id: question }).update({ prompt: 'Edited', answer: 1, start_ms: 2000 });
        await trx('video_lines').where({ id: line }).update({ text: 'Different words.', start_ms: 2000 });
        const fresh = await getSession(trx, user, nextVersion, 'vi-VN');
        assert.equal(fresh.stages[0]!.questions[0]!.prompt, 'Edited');
        assert.notDeepEqual(await trx('plan_session_question_versions').where({ session_id: nextVersion, item_id: item }).first('version_hash'), pinned);
        assert.equal((await trx('question_delivery_versions').where({ item_id: item })).length, 2);
        const old = await getSession(trx, user, legacy, 'vi-VN');
        assert.equal(old.stages[0]!.questions[0]!.prompt, 'Edited');
        await trx('learn_items').where({ id: item }).delete();
        const resumed = await getSession(trx, user, session, 'ja-JP');
        assert.deepEqual(resumed, first);
        assert.deepEqual((await getSession(trx, user, embedded, 'ja-JP')).stages, first.stages);
        await assert.rejects(getSession(trx, randomUUID(), session, 'vi-VN'), { code: 'NOT_FOUND' });
        await reportQuestion(trx, user, session, { question_id: item, issue: 'subtitle_off' });
        const report = await trx('level_issues').where({ item_id: item }).first();
        assert.equal(report.question, 'Where?');
        assert.equal(report.source, 'test_question');
        assert.deepEqual(report.delivery.source, { type: 'test_question', id: question });
        assert.equal(report.delivery.version_hash, pinned.version_hash);
        assert.equal(report.delivery.lines[0]?.tr, sub);
        assert.equal(report.delivery.submitted_option_id, null);
        await assert.rejects(saveStage(trx, user, session, 0), { code: 'STAGE_NOT_DONE' });
        await saveAnswer(trx, user, session, { question_id: item, option_id: 'o0' });
        await saveAnswer(trx, user, session, { question_id: item, option_id: 'o1' });
        await saveStage(trx, user, session, 0);
        const stored = (await trx('plan_sessions').where({ id: session }).first()).stages[0];
        assert.equal(stored.total, 1);
        assert.equal(stored.right, 1);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
