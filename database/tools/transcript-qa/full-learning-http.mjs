import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request } from './full-http.mjs';

const extensive = 'guidelingo-full-qa-extensive-fixture-only';
const daily = 'guidelingo-full-qa-daily-fixture-only';
const weekly = 'guidelingo-full-qa-weekly-fixture-only';
const elLesson = '90000000-0000-4000-8000-000000000024';
const elQuestion = '90000000-0000-4000-8000-000000000026';
const dailyId = '90000000-0000-4000-8000-000000000030';
const dailyItem = '90000000-0000-4000-8000-000000000028';

const active = await request(`/extensive/lessons/${elLesson}/start`, extensive, { mode: 'restart', lang: 'vi-VN' });
const elBefore = active.playback.segments[0].questions[0];
const dailyBefore = await request(`/level/session/${dailyId}?lang=vi-VN`, daily);
assert.equal(dailyBefore.stages[0].questions[0].id, dailyItem);
const paper = await request('/level/test/skip', weekly, { lang: 'vi-VN' });
assert.equal(paper.questions.length, 21);
assert.equal(Object.hasOwn(paper.questions[0], 'answer_id'), false);

execFileSync('docker', [
    'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
    'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
], {
    input: `BEGIN;
        UPDATE el_questions SET prompt = 'Edited after issue', answer = 1 - answer WHERE id = '${elQuestion}';
        UPDATE test_questions SET prompt = 'Edited test after issue', answer = 1 - answer, start_ms = 1300
        WHERE source_video_id = '90000000-0000-4000-8000-000000000031';
        COMMIT;`,
});

const resumed = await request(`/extensive/lessons/${elLesson}/start`, extensive, { mode: 'resume', lang: 'ja-JP' });
assert.deepEqual(resumed.playback, active.playback);
const elAnswer = await request('/extensive/answer', extensive, { attempt_id: active.attempt_id, question_id: elQuestion, choice: elBefore.key.answer });
assert.equal(elAnswer.right, true);
const elDone = await request(`/extensive/attempts/${active.attempt_id}/finish`, extensive, { listened_s: 5 });
assert.equal(elDone.right, 1);
assert.equal(elDone.total, 1);
assert.deepEqual((await request(`/extensive/attempts/${active.attempt_id}`, extensive)).playback, active.playback);
console.log('Extensive: resume, pinned grading, finish and reopen passed');

const dailyAfter = await request(`/level/session/${dailyId}?lang=ja-JP`, daily);
assert.deepEqual(dailyAfter, dailyBefore);
await request(`/level/session/${dailyId}/answer`, daily, { question_id: dailyItem, option_id: dailyBefore.stages[0].questions[0].answer_id });
await request(`/level/session/${dailyId}/stage`, daily, { stage: 0 });
const finished = await request(`/level/session/${dailyId}/finish`, daily, {});
assert.equal(finished.right, 1);
assert.equal(finished.total, 1);
console.log('Daily: unchanged payload, answer, close stage and finish passed');

const samePaper = await request('/level/test/start', weekly, { lang: 'ja-JP' });
assert.deepEqual(samePaper.questions, paper.questions);
const trialId = execFileSync('docker', [
    'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
    'psql', '-X', '-qAt', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
    '-c', "SELECT md5('full-qa-test-item-21')::uuid",
], { encoding: 'utf8' }).trim();
const one = paper.questions.find((question) => question.id !== trialId);
await request(`/level/test/${paper.attempt_id}/answer`, weekly, { question_id: one.id, option_id: 'o0' });
const grade = await request(`/level/test/${paper.attempt_id}/submit`, weekly, {});
assert.equal(grade.pct, 5);
assert.equal((await request(`/level/test/${paper.attempt_id}/result`, weekly)).pct, 5);
console.log('Weekly test: issue via skip, reopen, grade and read result passed');
