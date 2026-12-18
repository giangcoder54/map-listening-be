import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// Run from the web workspace, which provides the Playwright dependency.
const { chromium } = createRequire(resolve('package.json'))('playwright-core');
const origin = 'http://127.0.0.1:13004';
const video = '90000000-0000-4000-8000-000000000011';
const lesson = '90000000-0000-4000-8000-000000000013';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--no-proxy-server'] });
try {
    const page = await browser.newPage();
    await page.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (!url.pathname.startsWith('/api/')) return route.continue();
        return route.continue({
            headers: { ...route.request().headers(), authorization: 'Bearer guidelingo-full-qa-learner-fixture-only' },
        });
    });
    const apiRead = page.waitForResponse((response) => response.url().startsWith(origin + '/api/v1/intensive/lessons/' + lesson)
        && response.request().method() === 'GET' && response.ok());
    const document = await page.goto(origin + '/listening-lab/intensive/' + lesson, { waitUntil: 'domcontentloaded', timeout: 60000 });
    assert.equal(document.status(), 200);
    await apiRead;
    await page.getByText('Full QA Intensive', { exact: true }).first().waitFor({ timeout: 20000 });
    const start = page.waitForResponse((response) => (new URL(response.url()).origin === origin && /^\/api\/v1\/intensive\/lessons\/[^/]+\/start$/.test(new URL(response.url()).pathname))
        && response.request().method() === 'POST' && response.ok());
    await page.locator('[data-tour="il-start"]').click();
    const started = (await (await start).json()).data;
    assert.ok(started.attempt_id);
    assert.ok(started.playback.sentences[0].end > 1000);
    await page.getByText('Where are the keys?', { exact: true }).first().waitFor({ timeout: 20000 });
    console.log('Edge passed: Nuxt Intensive page loaded and started a real QA attempt');

    await page.route('**/api/v1/admin/videos/**', (route) => route.continue({
        headers: { ...route.request().headers(), authorization: 'Bearer guidelingo-full-qa-admin-fixture-only' },
    }));
    const benchmark = await page.evaluate(async (path) => {
        const read = async () => {
            const response = await fetch(path, { cache: 'no-store' });
            const body = await response.json();
            if (!response.ok || body.data?.lines?.length !== 400) throw new Error('Transcript HTTP benchmark failed: ' + response.status);
        };
        for (let i = 0; i < 10; i++) await read();
        const rounds = [];
        for (let round = 1; round <= 3; round++) {
            const samples = [];
            for (let i = 0; i < 100; i++) {
                const started = performance.now();
                await read();
                samples.push(performance.now() - started);
            }
            samples.sort((a, b) => a - b);
            rounds.push({ round, samples: 100, p50_ms: samples[49].toFixed(2), p95_ms: samples[94].toFixed(2) });
        }
        return rounds;
    }, `/api/v1/admin/videos/${video}/lines?lang=vi-VN`);
    console.log(JSON.stringify(benchmark));
} finally {
    await browser.close();
}

