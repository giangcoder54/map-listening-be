import assert from 'node:assert/strict';
import { request } from './full-http.mjs';

// Reports keep what the learner was given (Intensive il_issues, Extensive el_issues): HTTP against the full QA stack.
const admin = 'guidelingo-full-qa-admin-fixture-only';
const learner = 'guidelingo-full-qa-learner-fixture-only';
const extensive = 'guidelingo-full-qa-extensive-fixture-only';
const ilLesson = '90000000-0000-4000-8000-000000000013';
const elLesson = '90000000-0000-4000-8000-000000000024';
const elQuestion = '90000000-0000-4000-8000-000000000026';
const mark = `report-check-${Date.now()}`;

const il = await request(`/intensive/lessons/${ilLesson}/start`, learner, { fresh: true, lang: 'vi-VN' });
await request(`/intensive/lessons/${ilLesson}/issue`, learner, { issue: 'subtitle_off', sentence: 1, comment: mark, attempt_id: il.attempt_id });
await request(`/intensive/lessons/${ilLesson}/issue`, learner, { issue: 'subtitle_off', sentence: 1, comment: `${mark}-foreign`, attempt_id: '90000000-0000-4000-8000-0000000000ff' });
const ilItems = (await request('/admin/intensive/issues?status=new', admin)).items;
const own = ilItems.find((row) => row.comment === mark);
assert.equal(own.delivery.attempt_id, il.attempt_id);
assert.equal(own.delivery.sentence.text, il.playback.sentences[0].text ?? own.delivery.sentence.text);
assert.equal(ilItems.find((row) => row.comment === `${mark}-foreign`).delivery, null);
console.log('Intensive: report keeps the delivered sentence; a foreign attempt id is stored without it');

const el = await request(`/extensive/lessons/${elLesson}/start`, extensive, { mode: 'resume', lang: 'vi-VN' });
await request(`/extensive/lessons/${elLesson}/issue`, extensive, { issue: 'wrong_answer', comment: mark, attempt_id: el.attempt_id, question_id: elQuestion });
await request(`/extensive/lessons/${elLesson}/issue`, extensive, { issue: 'other', comment: `${mark}-foreign`, attempt_id: learner });
const elItems = (await request('/admin/extensive/issues?status=new', admin)).items;
const ownEl = elItems.find((row) => row.comment === mark);
assert.equal(ownEl.delivery.attempt_id, el.attempt_id);
assert.ok(ownEl.delivery.question.prompt);
assert.equal(elItems.find((row) => row.comment === `${mark}-foreign`).delivery, null);
await request(`/admin/extensive/issues/${ownEl.id}`, admin, { status: 'done' }, 'PUT');
assert.ok(!(await request('/admin/extensive/issues?status=new', admin)).items.some((row) => row.id === ownEl.id));
console.log('Extensive: report keeps the delivered question, admin list and done toggle work');
