import assert from 'node:assert/strict';
import { request } from './full-http.mjs';

const user = process.argv.includes('--flow-only') ? 'guidelingo-full-qa-weekly-fixture-only' : 'guidelingo-full-qa-daily-fixture-only';
const admin = 'guidelingo-full-qa-admin-fixture-only';
const bank = '90000000-0000-4000-8000-000000000042';
const river = '90000000-0000-4000-8000-000000000043';
const answer = { outcome: 'answered', option: 'o0', listens: 1, assisted: false };
const defaults = { successful_days: 3, contexts: 2, stability_days: 21 };
const rules = (value, token = admin, status = 200) => request('/admin/sense-listening/rules', token, value, 'PUT', status);

if (!process.argv.includes('--defaults-only')) {
    await request('/words/senses', user, { sense_id: bank });
    await request('/words/senses', user, { sense_id: river });
    const due = await request('/words/senses/due', user);
    assert.equal(due.find((row) => row.sense_id === river).has_audio, true);
    assert.equal(due.find((row) => row.sense_id === bank).has_audio, false);
    assert.equal((await request(`/words/senses/${bank}/start`, user, {})).state, 'waiting_for_audio');
    const start = () => request(`/words/senses/${river}/start`, user, { lang: 'vi-VN' });
    const first = await start();
    assert.ok(first.attempt_id);
    assert.deepEqual(await start(), first);
    assert.equal('options' in first, false);
    const recognize = (id, typed, listens, assisted = false) => request(`/words/sense-attempts/${id}/recognize`, user, { typed, listens, assisted });
    const finish = (id, body, status = 200) => request(`/words/sense-attempts/${id}/finish`, user, body, 'POST', status);
    await finish(first.attempt_id, answer, 409);
    const notPlayed = await finish(first.attempt_id, { outcome: 'playback_error', listens: 0, assisted: false });
    assert.equal(notPlayed.independent, false);
    assert.equal(notPlayed.recognized, null);

    const assisted = await start();
    const options = await recognize(assisted.attempt_id, 'bank', 2, true);
    const right = options.options.find((option) => option.text === 'bờ sông');
    assert.ok(right);
    assert.equal('answer_id' in options, false);
    const helped = await finish(assisted.attempt_id, { ...answer, option: right.id });
    assert.equal(helped.recognized, true);
    assert.equal(helped.understood, true);
    assert.equal(helped.independent, false);
    assert.equal(helped.status, 'unassessed');

    await rules({ successful_days: 1, contexts: 1, stability_days: 1 }, user, 403);
    await rules({ successful_days: 1, contexts: 1, stability_days: 1 });
    try {
        const solo = await start();
        assert.notEqual(solo.audio.start, assisted.audio.start);
        const options = await recognize(solo.attempt_id, 'bank', 1);
        await recognize(solo.attempt_id, 'wrong retry', 1);
        const correct = options.options.find((option) => option.text === 'bờ sông');
        const response = await finish(solo.attempt_id, { ...answer, option: correct.id });
        assert.equal(response.independent, true);
        assert.equal(response.recognized, true);
        assert.equal(response.understood, true);
        assert.equal(response.status, 'mastered');
        assert.deepEqual(await finish(solo.attempt_id, { ...answer, option: 'o0', listens: 3 }), response);
        assert.equal((await start()).state, 'not_due');
    } finally {
        await rules(defaults);
    }
    console.log('Sense listening: due and missing audio, hidden answers, independent recognition and meaning, context rotation, adjustable criteria and retry all passed');
}

if (!process.argv.includes('--flow-only')) {
    const otherUser = '90000000-0000-4000-8000-000000000021';
    const otherToken = 'guidelingo-full-qa-extensive-fixture-only';
    await request('/words/senses', otherToken, { sense_id: river });
    const { execFileSync } = await import('node:child_process');
    const sql = (input) => execFileSync('docker', [
        'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
        'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
    ], { input });
    sql(`
    UPDATE learner_sense_reviews SET due_at = now(),
        fsrs_card = jsonb_build_object('due', now(), 'last_review', now() - interval '2 days',
            'stability', 30, 'difficulty', 5, 'state', 2, 'reps', 2, 'lapses', 0)
    WHERE user_id = '${otherUser}' AND sense_id = '${river}';
    INSERT INTO sense_listening_attempts
        (user_id, sense_id, occurrence_id, context_key, payload, closed_at, review_day, recognized, understood, independent, outcome)
    SELECT '${otherUser}', '${river}', '90000000-0000-4000-8000-000000000045', '90000000-0000-4000-8000-000000000047',
        '{}', now() - i * interval '1 day', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - i, true, true, true, 'answered'
    FROM generate_series(1, 2) i;`);
    const third = await request(`/words/senses/${river}/start`, otherToken, { lang: 'vi-VN' });
    assert.equal(third.audio.start, 9100);
    const choices = await request(`/words/sense-attempts/${third.attempt_id}/recognize`, otherToken, { typed: 'bank', listens: 1, assisted: false });
    const semantic = choices.options.find((option) => option.text === 'bờ sông');
    const mastery = await request(`/words/sense-attempts/${third.attempt_id}/finish`, otherToken, { ...answer, option: semantic.id });
    assert.equal(mastery.status, 'mastered');
    sql(`UPDATE learner_sense_reviews SET due_at = now() WHERE user_id = '${otherUser}' AND sense_id = '${river}';`);
    const failed = await request(`/words/senses/${river}/start`, otherToken, { lang: 'vi-VN' });
    const failedChoices = await request(`/words/sense-attempts/${failed.attempt_id}/recognize`, otherToken, { typed: 'bank', listens: 1, assisted: false });
    const mismatch = failedChoices.options.find((option) => option.text !== 'bờ sông');
    const reinforcement = await request(`/words/sense-attempts/${failed.attempt_id}/finish`, otherToken, { ...answer, option: mismatch.id });
    assert.equal(reinforcement.recognized, true);
    assert.equal(reinforcement.understood, false);
    assert.equal(reinforcement.status, 'reinforce');
    console.log('Default rules: three days, two contexts and stability 21, then a meaning miss requires reinforcement');
}
