import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request } from './full-http.mjs';

const clip = randomUUID();
const item = randomUUID();
const daily = Array.from({ length: 7 }, () => ({ user: randomUUID(), week: randomUUID(), session: randomUUID() }));
const admin = 'guidelingo-full-qa-admin-fixture-only';
const learner = 'guidelingo-full-qa-learner-fixture-only';
const path = `/admin/practice/clips/${clip}/question`;
const psql = [
    'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
    'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
];
const sql = (input) => execFileSync('docker', psql, { input, encoding: 'utf8' }).trim();
const initial = { questions: { 'en-US': 'Where are the keys?', 'ja-JP': '鍵はどこですか？' }, answer: 'Desk', wrong: ['Car', 'Shelf'] };
const next = { questions: { 'en-US': 'Where did you leave the keys?' }, answer: 'Shelf', wrong: ['Desk', 'Car'] };
const dailyPath = (run) => `/level/session/${run.session}`;
const openDaily = (run) => request(`${dailyPath(run)}?lang=en-US`, run.user);
const dailyRevision = (run) => sql(`
    SELECT coalesce(v.content->'bank_revision'->>'revision', 'unlinked')
    FROM plan_session_question_versions s JOIN question_delivery_versions v USING (item_id, version_hash)
    WHERE s.session_id = '${run.session}' AND s.item_id = '${item}';`);

sql(`BEGIN;
    INSERT INTO listening_clips
        (id, lesson_id, source_video_id, start_ms, end_ms, transcript, answer, choices, answer_format, difficulty, level9, role)
    VALUES ('${clip}', '90000000-0000-4000-8000-000000000083', '90000000-0000-4000-8000-000000000011',
            1000, 3000, 'The keys are on the desk.', 'Desk', '["Car","Shelf"]', 'choice', 2, 5, 'pool');
    INSERT INTO listening_clip_questions (clip_id, lang, question)
    VALUES ('${clip}', 'en-US', 'Where are the keys?'), ('${clip}', 'ja-JP', '鍵はどこですか？');
    INSERT INTO learn_items (id, passage_id, source, source_id, family, format, level)
    VALUES ('${item}', '90000000-0000-4000-8000-000000000027', 'clip', '${clip}', 'F1', 'F4', 1);
    ${daily.map(({ user, week, session }) => `
        INSERT INTO directus_users (id, email, token) VALUES ('${user}', '${user}@qa.invalid', '${user}');
        INSERT INTO learner_profile (user_id, level) VALUES ('${user}', 1);
        INSERT INTO plan_weeks (id, user_id, week_start, level, focus)
        VALUES ('${week}', '${user}', date_trunc('week', now())::date, 1, 'F1');
        INSERT INTO plan_sessions (id, week_id, user_id, n, minutes, stages)
        VALUES ('${session}', '${week}', '${user}', 1, 10, '[{"key":"main","items":["${item}"],"extra":true}]');
    `).join('\n')}
COMMIT;`);

try {
    await request(`${path}/revisions`, learner, undefined, 'GET', 403);
    await request(`${path}/draft`, learner, undefined, 'GET', 403);
    assert.equal(await request(`${path}/draft`, admin), null);
    assert.deepEqual((await request(`${path}/revisions`, admin)).revisions, []);
    const incomplete = await request(path, admin, { action: 'save_draft', draft_token: null, expected: initial }, 'PUT');
    await request(path, admin, { action: 'publish_draft', draft_token: incomplete.token }, 'PUT', 400);
    const savedDraft = await request(path, admin, { ...next, action: 'save_draft', draft_token: incomplete.token, expected: initial }, 'PUT');
    assert.notEqual(savedDraft.token, incomplete.token);
    assert.deepEqual(await request(`${path}/draft`, admin), savedDraft);
    await request(path, admin, { action: 'publish_draft', draft_token: incomplete.token }, 'PUT', 409);
    assert.deepEqual((await request(`${path}/revisions`, admin)).revisions, []);
    const before = (await request('/admin/practice/questions', admin)).clips.find(({ id }) => id === clip);
    assert.deepEqual({ questions: before.questions, answer: before.answer, wrong: before.wrong }, initial);
    const draftDown = readFileSync('database/migrations/rollback/2027-03-24_bank_question_drafts.down.sql', 'utf8');
    const draftRollback = spawnSync('docker', psql, { input: draftDown, encoding: 'utf8' });
    assert.notEqual(draftRollback.status, 0);
    assert.match(draftRollback.stderr, /Bank question drafts must be retained/);
    const changed = await request(path, admin, { action: 'publish_draft', draft_token: savedDraft.token }, 'PUT');
    assert.equal(await request(`${path}/draft`, admin), null);
    assert.equal(changed.revision, 2);
    const { revisions } = await request(`${path}/revisions`, admin);
    assert.deepEqual(revisions.map(({ revision }) => revision), [2, 1]);
    assert.deepEqual(revisions[1].content, initial);
    const current = { ...next, questions: { ...next.questions, 'ja-JP': initial.questions['ja-JP'] } };
    assert.deepEqual(revisions[0].content, current);
    assert.equal((await request(`${path}/revisions?before=2`, admin)).revisions[0].revision, 1);
    assert.equal((await request(path, admin, { ...next, expected: current }, 'PUT')).revision, 2);
    await request(path, admin, { ...initial, expected: initial }, 'PUT', 409);
    await request(path, admin, { ...next, expected: null }, 'PUT', 409);
    const live = (await request('/admin/practice/questions', admin)).clips.find(({ id }) => id === clip);
    assert.deepEqual({ questions: live.questions, answer: live.answer, wrong: live.wrong }, current);

    const competing = await Promise.allSettled(['Editor A', 'Editor B'].map((question) =>
        request(path, admin, { ...next, questions: { 'en-US': question }, expected: current }, 'PUT')));
    const accepted = competing.filter((result) => result.status === 'fulfilled');
    const rejected = competing.filter((result) => result.status === 'rejected');
    assert.equal(accepted.length, 1);
    assert.equal(accepted[0].value.revision, 3);
    assert.equal(rejected.length, 1);
    assert.equal(rejected[0].reason.actual, 409);

    const down = readFileSync('database/migrations/rollback/2027-03-23_bank_question_revisions.down.sql', 'utf8');
    const rollback = spawnSync('docker', psql, { input: down, encoding: 'utf8' });
    assert.notEqual(rollback.status, 0);
    assert.match(rollback.stderr, /Bank question revision history must be retained/);
    assert.equal((await request(`${path}/revisions`, admin)).revisions.length, 3);
    console.log('QA HTTP: original revision, new revision, translations, stale edit and rollback guard passed');

    const anonymous_id = randomUUID();
    const startPath = `/listening-lab/practice/${clip}/runs`;
    const opened = await request(startPath, null, { anonymous_id });
    const oldDaily = await openDaily(daily[0]);
    const oldDailyQuestion = oldDaily.stages[0].questions[0];
    const original = opened.items[0];
    assert.equal(original.clip.answer, null);
    assert.equal(original.clip.transcript, null);
    assert.equal(Object.hasOwn(original, 'bank_snapshot'), false);
    assert.equal(sql(`SELECT items->0->'bank_snapshot'->>'revision' FROM listening_runs WHERE id = '${opened.id}'`), '3');
    assert.equal(dailyRevision(daily[0]), '3');
    assert.equal(oldDailyQuestion.prompt, original.questions['en-US']);
    assert.equal(Object.hasOwn(oldDailyQuestion, 'bank_revision'), false);
    assert.equal(oldDailyQuestion.options.find(({ id }) => id === oldDailyQuestion.answer_id).text, 'Shelf');
    const legacyGuest = randomUUID();
    const legacyRun = sql(`
        INSERT INTO listening_runs (learner_key, mode, clip_id, practice_id, items)
        SELECT 'a:${legacyGuest}', mode, clip_id, practice_id, items #- '{0,bank_snapshot}'
        FROM listening_runs WHERE id = '${opened.id}'
        RETURNING id;`);
    const nextDraft = await request(path, admin, { ...initial, action: 'save_draft', draft_token: null }, 'PUT');
    assert.deepEqual(await openDaily(daily[0]), oldDaily);
    const beforePublish = await request(startPath, null, { anonymous_id: randomUUID() });
    assert.equal(beforePublish.items[0].questions['en-US'], original.questions['en-US']);
    const beforePublishDaily = (await openDaily(daily[3])).stages[0].questions[0];
    assert.equal(beforePublishDaily.prompt, original.questions['en-US']);
    assert.equal(dailyRevision(daily[3]), '3');
    assert.equal((await request(path, admin, { action: 'publish_draft', draft_token: nextDraft.token }, 'PUT')).revision, 4);
    sql(`UPDATE listening_clips SET end_ms = 4000, transcript = 'This is the edited transcript.' WHERE id = '${clip}'`);
    const runPath = `/listening-lab/runs/${opened.id}`;
    const resumed = await request(`${runPath}?anonymous_id=${anonymous_id}`, null);
    assert.deepEqual(resumed.items, opened.items);
    await request(`${runPath}?anonymous_id=${randomUUID()}`, null, undefined, 'GET', 404);
    const fresh = await request(startPath, null, { anonymous_id: randomUUID() });
    assert.equal(fresh.items[0].questions['en-US'], initial.questions['en-US']);
    assert.equal(fresh.items[0].clip.end_time, 4);
    assert.equal(sql(`SELECT items->0->'bank_snapshot'->>'revision' FROM listening_runs WHERE id = '${fresh.id}'`), '4');
    const newDaily = (await openDaily(daily[1])).stages[0].questions[0];
    assert.equal(newDaily.prompt, fresh.items[0].questions['en-US']);
    assert.equal(dailyRevision(daily[1]), '4');
    assert.equal(newDaily.options.find(({ id }) => id === newDaily.answer_id).text, 'Desk');
    assert.deepEqual(await openDaily(daily[0]), oldDaily);
    await request(`${dailyPath(daily[0])}/answer`, daily[0].user, { question_id: item, option_id: oldDailyQuestion.answer_id });
    await request(`${dailyPath(daily[0])}/stage`, daily[0].user, { stage: 0 });
    assert.equal(sql(`SELECT stages->0->>'right' FROM plan_sessions WHERE id = '${daily[0].session}'`), '1');
    const legacy = await request(`/listening-lab/runs/${legacyRun}?anonymous_id=${legacyGuest}`, null);
    assert.equal(legacy.items[0].questions['en-US'], initial.questions['en-US']);
    const answer = await request(`${runPath}/answer`, null, { anonymous_id, position: 0, answer: 'Shelf' });
    assert.equal(answer.correct, true);
    assert.equal(answer.expected, 'Shelf');
    assert.equal(answer.clip.answer, 'Shelf');
    assert.equal(answer.clip.transcript, 'The keys are on the desk.');
    const finished = await request(`${runPath}/finish`, null, { anonymous_id });
    assert.equal(finished.correct, true);
    assert.equal(finished.review[0].expected, 'Shelf');
    console.log('QA HTTP: bank run resumed, graded and reviewed with its pinned revision after a new edit');

    const publishTo = async (channel, prompt, content = next) => {
        const { token } = await request(path, admin, { ...content, questions: { 'en-US': prompt }, action: 'save_draft', draft_token: null }, 'PUT');
        return request(path, admin, { action: 'publish_draft', draft_token: token, channel }, 'PUT');
    };
    const bankOnly = await publishTo('bank', 'QA Bank only');
    assert.equal(bankOnly.channel, 'bank');
    assert.equal((await request(startPath, null, { anonymous_id: randomUUID() })).items[0].questions['en-US'], 'QA Bank only');
    assert.equal((await openDaily(daily[4])).stages[0].questions[0].prompt, initial.questions['en-US']);
    assert.equal(dailyRevision(daily[4]), '4');
    const dailyOnly = await publishTo('daily', 'QA Daily only', initial);
    assert.equal(dailyOnly.channel, 'daily');
    const dailyOnlyQuestion = (await openDaily(daily[5])).stages[0].questions[0];
    assert.equal(dailyOnlyQuestion.prompt, 'QA Daily only');
    assert.equal(dailyOnlyQuestion.options.find(({ id }) => id === dailyOnlyQuestion.answer_id).text, 'Desk');
    assert.equal(dailyRevision(daily[5]), String(dailyOnly.revision));
    const splitGuest = randomUUID();
    const splitRun = await request(startPath, null, { anonymous_id: splitGuest });
    assert.equal(splitRun.items[0].questions['en-US'], 'QA Bank only');
    const splitAnswer = await request(`/listening-lab/runs/${splitRun.id}/answer`, null, { anonymous_id: splitGuest, position: 0, answer: 'Shelf' });
    assert.equal(splitAnswer.correct, true);
    assert.equal(splitAnswer.expected, 'Shelf');
    await request(`${runPath}/issue`, null, { anonymous_id: randomUUID(), issue: 'wrong_answer' }, 'POST', 404);
    await request(`${runPath}/issue`, null, { anonymous_id, issue: 'wrong_answer', lang: 'en-US', item_id: item });
    const bankReport = (await request('/admin/level-issues?status=new', admin)).items.find((row) => row.item_id === clip);
    assert.equal(bankReport.channel, 'bank');
    assert.equal(bankReport.question, original.questions['en-US']);
    assert.equal(bankReport.answer, 'Shelf');
    const bankDetails = await request(`/admin/level-issues/${bankReport.id}`, admin);
    assert.deepEqual(bankDetails.delivery.bank_revision, { clip_id: clip, revision: 3 });
    assert.equal(bankDetails.delivery.options.find(({ id }) => id === bankDetails.delivery.submitted_option_id).text, 'Shelf');
    assert.equal(bankDetails.current_question.question, 'QA Bank only');
    assert.equal(bankDetails.current_question.bank_revision.revision, bankOnly.revision);
    assert.equal(bankDetails.lines[0].text, 'The keys are on the desk.');
    assert.equal(bankDetails.link.query.clip, clip);
    assert.equal(bankDetails.hideable, false);
    await request(`/admin/level-issues/${bankReport.id}`, admin, { hidden: true }, 'PUT', 400);
    sql(`DELETE FROM listening_runs WHERE id = '${opened.id}'`);
    assert.deepEqual(await request(`/admin/level-issues/${bankReport.id}`, admin), bankDetails);
    console.log('QA HTTP: Bank report retains its pinned answer and compares against the Bank channel');
    assert.deepEqual((await request(`${path}/revisions`, admin)).channels, { bank: bankOnly.revision, daily: dailyOnly.revision });
    const channelDown = readFileSync('database/migrations/rollback/2027-03-25_bank_question_channels.down.sql', 'utf8');
    const channelRollback = spawnSync('docker', psql, { input: channelDown, encoding: 'utf8' });
    assert.notEqual(channelRollback.status, 0);
    assert.match(channelRollback.stderr, /Bank question channel versions must be retained/);
    const both = await publishTo('both', 'QA Shared again');
    assert.equal((await request(startPath, null, { anonymous_id: randomUUID() })).items[0].questions['en-US'], 'QA Shared again');
    assert.equal((await openDaily(daily[6])).stages[0].questions[0].prompt, 'QA Shared again');
    assert.equal(dailyRevision(daily[6]), String(both.revision));
    console.log('QA HTTP: scoped publication isolates Bank and Daily and can reunify both channels');

    await request(`${dailyPath(daily[0])}/issue`, daily[0].user, { question_id: item, issue: 'wrong_answer', comment: 'QA version report' });
    const inbox = await request('/admin/level-issues?status=new', admin);
    const report = inbox.items.find(({ item_id }) => item_id === item);
    assert.equal(report.question, oldDailyQuestion.prompt);
    assert.equal(report.answer, 'Shelf');
    assert.equal(Object.hasOwn(report, 'delivery'), false);
    const reportPath = `/admin/level-issues/${report.id}`;
    await request(reportPath, daily[0].user, undefined, 'GET', 403);
    const details = await request(reportPath, admin);
    assert.deepEqual(details.delivery.bank_revision, { clip_id: clip, revision: 3 });
    assert.match(details.delivery.version_hash, /^[0-9a-f]{64}$/);
    assert.deepEqual(details.delivery.options, oldDailyQuestion.options);
    assert.equal(details.delivery.submitted_option_id, oldDailyQuestion.answer_id);
    assert.equal(details.current_question.question, 'QA Shared again');
    assert.equal(details.current_question.bank_revision.revision, both.revision);
    sql(`DELETE FROM plan_session_content WHERE session_id = '${daily[0].session}'`);
    assert.deepEqual(await request(reportPath, admin), details);
    const issueDown = readFileSync('database/migrations/rollback/2027-03-26_level_issue_delivery.down.sql', 'utf8');
    const issueRollback = spawnSync('docker', psql, { input: issueDown, encoding: 'utf8' });
    assert.notEqual(issueRollback.status, 0);
    assert.match(issueRollback.stderr, /Reported question delivery context must be retained/);
    console.log('QA HTTP: report retains its issued options, answer and evidence after publication and snapshot removal');

    const staleDraft = await request(path, admin, { ...next, action: 'save_draft', draft_token: null }, 'PUT');
    sql(`UPDATE listening_clip_questions SET question = 'QA direct edit' WHERE clip_id = '${clip}' AND lang = 'en-US'`);
    await request(path, admin, { action: 'publish_draft', draft_token: staleDraft.token }, 'PUT', 409);
    await request(path, admin, { action: 'discard_draft', draft_token: staleDraft.token }, 'PUT');
    assert.equal(await request(`${path}/draft`, admin), null);
    assert.equal((await openDaily(daily[2])).stages[0].questions[0].prompt, 'QA direct edit');
    assert.equal(dailyRevision(daily[2]), 'unlinked');
    console.log('QA HTTP: Bank and Daily link matching revisions, retain previous answers and leave unmatched edits unlinked');
} finally {
    sql(`BEGIN;
        DELETE FROM level_issues WHERE item_id IN ('${item}', '${clip}');
        DELETE FROM directus_users WHERE id IN (${daily.map(({ user }) => `'${user}'`).join(', ')});
        DELETE FROM question_delivery_versions WHERE item_id = '${item}';
        DELETE FROM learn_items WHERE id = '${item}';
        DELETE FROM listening_runs WHERE clip_id = '${clip}';
        DELETE FROM bank_question_channel_heads WHERE clip_id = '${clip}';
        DELETE FROM bank_question_revisions WHERE clip_id = '${clip}';
        DELETE FROM listening_clips WHERE id = '${clip}';
    COMMIT;`);
}
