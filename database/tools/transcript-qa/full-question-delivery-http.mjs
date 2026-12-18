import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request } from './full-http.mjs';

const item = randomUUID();
const question = randomUUID();
const runs = [1, 2, 3].map(() => ({ user: randomUUID(), week: randomUUID(), session: randomUUID() }));
const lesson = '90000000-0000-4000-8000-000000000024';
const segment = '90000000-0000-4000-8000-000000000025';
const passage = '90000000-0000-4000-8000-000000000027';
const sql = (input) => execFileSync('docker', [
    'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
    'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
], { input, encoding: 'utf8' }).trim();
const open = (run, lang = 'vi-VN') => request(`/level/session/${run.session}?lang=${lang}`, run.user);

sql(`BEGIN;
    INSERT INTO el_questions (id, lesson_id, segment_id, prompt, options, answer, answer_start, answer_end)
    VALUES ('${question}', '${lesson}', '${segment}', 'QA version one', '["Desk","Car"]', 0, 1000, 3000);
    INSERT INTO learn_items (id, passage_id, source, source_id, family, format, level)
    VALUES ('${item}', '${passage}', 'el_question', '${question}', 'F1', 'F4', 1);
    ${runs.map(({ user, week, session }) => `
        INSERT INTO directus_users (id, email, token) VALUES ('${user}', '${user}@qa.invalid', '${user}');
        INSERT INTO learner_profile (user_id, level) VALUES ('${user}', 1);
        INSERT INTO plan_weeks (id, user_id, week_start, level, focus)
        VALUES ('${week}', '${user}', date_trunc('week', now())::date, 1, 'F1');
        INSERT INTO plan_sessions (id, week_id, user_id, n, minutes, stages)
        VALUES ('${session}', '${week}', '${user}', 1, 10, '[{"key":"main","items":["${item}"],"extra":true}]');
    `).join('\n')}
COMMIT;`);

try {
    const [first, also] = await Promise.all([open(runs[0]), open(runs[1])]);
    assert.deepEqual(first.stages, also.stages);
    assert.equal(first.stages[0].questions[0].prompt, 'QA version one');
    assert.equal(sql(`SELECT count(DISTINCT version_hash) FROM plan_session_question_versions WHERE item_id = '${item}'`), '1');
    sql(`UPDATE el_questions SET prompt = 'QA version two', answer = 1 WHERE id = '${question}';`);
    const next = await open(runs[2]);
    assert.equal(next.stages[0].questions[0].prompt, 'QA version two');
    assert.equal(next.stages[0].questions[0].answer_id, 'o1');
    assert.deepEqual(await open(runs[0], 'ja-JP'), first);
    await request(`/level/session/${runs[0].session}/answer`, runs[0].user, { question_id: item, option_id: 'o0' });
    await request(`/level/session/${runs[0].session}/stage`, runs[0].user, { stage: 0 });
    assert.equal(sql(`SELECT stages->0->>'right' FROM plan_sessions WHERE id = '${runs[0].session}'`), '1');

    const down = readFileSync('database/migrations/rollback/2027-03-22_question_delivery_versions.down.sql', 'utf8')
        .replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, '');
    const restored = sql(`BEGIN; ${down}
        SELECT content->'entries'->'${item}'->'question'->>'prompt'
        FROM plan_session_content WHERE session_id IN (${runs.map(({ session }) => `'${session}'`).join(', ')})
        ORDER BY 1;
    ROLLBACK;`);
    assert.equal(restored, 'QA version one\nQA version one\nQA version two');
    assert.equal(sql(`SELECT count(*) FROM question_delivery_versions WHERE item_id = '${item}'`), '2');
    console.log('QA HTTP: concurrent delivery, revised answer, pinned grading and rollback passed');
} finally {
    sql(`BEGIN;
        DELETE FROM directus_users WHERE id IN (${runs.map(({ user }) => `'${user}'`).join(', ')});
        DELETE FROM question_delivery_versions WHERE item_id = '${item}';
        DELETE FROM learn_items WHERE id = '${item}';
        DELETE FROM el_questions WHERE id = '${question}';
    COMMIT;`);
}
