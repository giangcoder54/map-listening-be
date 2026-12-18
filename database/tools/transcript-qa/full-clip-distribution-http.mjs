import assert from 'node:assert/strict';
import { request } from './full-http.mjs';

const clip = '90000000-0000-4000-8000-000000000085';
const video = '90000000-0000-4000-8000-000000000084';
const admin = 'guidelingo-full-qa-admin-fixture-only';
const learner = 'guidelingo-full-qa-learner-fixture-only';
const endpoint = `/admin/practice/clips/${clip}`;

const row = async (path) => (await request(path, admin)).clips.find(({ id }) => id === clip);
const check = async (hidden, dailyHidden) => {
    for (const path of ['/admin/practice/questions', `/admin/practice/${video}`]) {
        const item = await row(path);
        assert.equal(item?.hidden, hidden);
        assert.equal(item?.daily_hidden, dailyHidden);
    }
    await request(`/listening-lab/practice/${clip}`, learner, undefined, 'GET', hidden ? 404 : 200);
};

const before = await row('/admin/practice/questions');
assert.ok(before);
assert.equal(typeof before.daily_hidden, 'boolean');
try {
    await request(endpoint, learner, { hidden: false }, 'PUT', 403);
    await request(endpoint, admin, { hidden: true, daily_hidden: false }, 'PUT');
    await check(true, false);
    await request(endpoint, admin, { hidden: false }, 'PUT');
    await check(false, false);
    await request(endpoint, admin, { daily_hidden: true }, 'PUT');
    await check(false, true);
} finally {
    await request(endpoint, admin, { hidden: before.hidden, daily_hidden: before.daily_hidden }, 'PUT');
}
console.log('QA HTTP verified independent clip settings and learner bank visibility');
