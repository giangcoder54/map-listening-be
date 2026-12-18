import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request } from './full-http.mjs';

const learner = 'guidelingo-full-qa-learner-fixture-only';
const other = 'guidelingo-full-qa-extensive-fixture-only';
const admin = 'guidelingo-full-qa-admin-fixture-only';
const clip = '90000000-0000-4000-8000-000000000085';
const sql = (q) => execFileSync('docker', ['compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db', 'psql', '-X', '-At', '-U', 'full_qa', '-d', 'guidelingo_full_qa', '-c', q], { encoding: 'utf8' }).trim();

const user = '90000000-0000-4000-8000-000000000004';
sql(`insert into review_cards (user_id, kind, ref_id) values ('${user}', 'clip', '${clip}') on conflict do nothing`);
try {
// the review report is filed server-side into the shared question-report box, from the learner's own card
await request('/daily-review/report', learner, { kind: 'clip', id: clip, issue: 'nope' }, 'POST', 400);
await request('/daily-review/report', other, { kind: 'clip', id: clip, issue: 'subtitle_off' }, 'POST', 404);
await request('/daily-review/report', learner, { kind: 'clip', id: clip, issue: 'subtitle_off', comment: 'lệch phụ đề', clip: { video_id: 'FORGED00000', start: 1, end: 2 } }, 'POST', 200);
const row = JSON.parse(sql(`select row_to_json(t) from (select source, issue, video_id, start_ms, end_ms, delivery->>'channel' as channel from level_issues where item_id = '${clip}' order by date_created desc limit 1) t`));
assert.equal(row.channel, 'review');
assert.equal(row.source, 'review_clip');
assert.notEqual(row.video_id, 'FORGED00000', 'the clip comes from the server, not the page');
assert.ok(row.end_ms > row.start_ms);
const listed = (await request('/admin/level-issues?status=new', admin)).items.find((i) => i.item_id === clip);
assert.equal(listed.channel, 'review');
assert.equal(listed.hidden, false);
await request(`/admin/level-issues/${listed.id}`, admin);
} finally {
    sql(`delete from level_issues where item_id = '${clip}'; delete from review_cards where user_id = '${user}' and ref_id = '${clip}'`);
}
console.log('Review report: filed into the question-report box from the learner\'s own card, clip read on the server, admin list and detail open');
