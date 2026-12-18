import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const base = new URL(process.env.GUIDELINGO_QA_HTTP || 'http://127.0.0.1:18056');
assert.equal(base.hostname, '127.0.0.1');
assert.ok(['18056', '13004'].includes(base.port));
const prefix = base.port === '13004' ? '/api' : '';
const basePath = process.env.GUIDELINGO_QA_ENDPOINT || '/v1';
assert.ok(['/v1', '/guidelingo-full-qa'].includes(basePath));
const admin = 'guidelingo-full-qa-admin-fixture-only';
const learner = 'guidelingo-full-qa-learner-fixture-only';
const video = '90000000-0000-4000-8000-000000000011';
const line = '90000000-0000-4000-8000-000000000012';
const lesson = '90000000-0000-4000-8000-000000000013';
const sentence = '90000000-0000-4000-8000-000000000014';
const transcriptPath = `/admin/videos/${video}/lines?lang=vi-VN`;
const startPath = `/intensive/lessons/${lesson}/start`;

export async function request(path, token, body, method = body ? 'POST' : 'GET', status = 200) {
    const response = await fetch(new URL(prefix + basePath + path, base), {
        method, redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${payload.message ?? payload.errors?.[0]?.message ?? ''}`);
    if (status === 200) assert.equal(payload.success, true);
    return payload.data;
}

if (process.argv.includes('--exercise')) {
    const before = await request(transcriptPath, admin);
    assert.equal(before.lines.length, 400);
    const source = before.lines.find((row) => row.id === line);
    // Toggle the end by 200 ms so the scenario remains repeatable after a successful run.
    const nextEnd = source.end_ms === 3000 ? 3200 : 3000;
    const started = await request(startPath, learner, { fresh: true, lang: 'vi-VN' });
    const id = started.attempt_id;
    assert.equal(started.playback.sentences[0].end, source.end_ms);
    const expected = { text: source.text, start_ms: source.start_ms, end_ms: source.end_ms };
    const impact = await request(`/admin/lines/${line}/impact`, admin, { expected, end_ms: nextEnd });
    assert.ok(impact.used_in.some((use) => use.kind === 'intensive' && use.id === lesson));
    const queued = await request(`/admin/lines/${line}`, admin, { expected, end_ms: nextEnd }, 'PUT');
    assert.ok(queued.pending_review);
    const pending = await request(`/admin/line-reviews?video=${video}`, admin);
    assert.ok(pending.reviews.some((review) => review.id === queued.pending_review));
    assert.equal((await request(transcriptPath, admin)).lines.find((row) => row.id === line).end_ms, source.end_ms);
    const resolve = `/admin/line-reviews/${queued.pending_review}/resolve`;
    await request(resolve, learner, { decision: 'published' }, 'POST', 403);
    await request(resolve, admin, { decision: 'published' });
    assert.equal((await request(transcriptPath, admin)).lines.find((row) => row.id === line).end_ms, nextEnd);
    const checked = await request('/intensive/check', learner, { sentence_id: sentence, attempt_id: id, typed: source.text });
    assert.equal(checked.right, checked.total);
    assert.ok(checked.total > 0);
    const resumed = await request(startPath, learner, { lang: 'ja-JP' });
    assert.equal(resumed.attempt_id, id);
    assert.deepEqual(resumed.playback, started.playback);
    await request(`/intensive/attempts/${id}/finish`, learner, {});
    const result = await request(`/intensive/attempts/${id}`, learner);
    assert.equal(result.playback.sentences[0].end, source.end_ms);
    assert.equal(result.rows[0].check.text, source.text);
    assert.equal((await request(startPath, learner, { fresh: true })).playback.sentences[0].end, nextEnd);
    console.log('HTTP passed: preview, stage, publish, resume, grade and reopen on full schema');
}

if (process.argv.includes('--bench')) {
    for (let i = 0; i < 10; i++) await request(transcriptPath, admin);
    for (let round = 1; round <= 3; round++) {
        const samples = [];
        for (let i = 0; i < 100; i++) {
            const started = performance.now();
            await request(transcriptPath, admin);
            samples.push(performance.now() - started);
        }
        samples.sort((a, b) => a - b);
        console.log(JSON.stringify({ path: prefix + basePath + transcriptPath, round, samples: 100, p50_ms: samples[49].toFixed(2), p95_ms: samples[94].toFixed(2) }));
    }
}

