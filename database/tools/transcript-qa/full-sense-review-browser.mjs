import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// Run from the web workspace. The player is simulated because the fixture video IDs have no real audio.
const { chromium } = createRequire(resolve('package.json'))('playwright-core');
const origin = 'http://127.0.0.1:13004';
const sense = '90000000-0000-4000-8000-000000000043';
const simulateError = process.argv.includes('--audio-error');
const token = simulateError ? 'guidelingo-full-qa-admin-fixture-only' : 'guidelingo-full-qa-learner-fixture-only';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--no-proxy-server'] });
try {
    const page = await browser.newPage();
    await page.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (!url.pathname.startsWith('/api/')) return route.continue();
        return route.continue({ headers: { ...route.request().headers(), authorization: 'Bearer ' + token } });
    });
    await page.addInitScript((shouldFail) => {
        window.YT = {
            Player: class {
                constructor(_element, { events }) {
                    this.events = events;
                    this.time = 0;
                    setTimeout(() => events.onReady(), 0);
                }
                seekTo(time) { this.time = time; }
                getCurrentTime() { this.time += 0.15; return this.time; }
                playVideo() { setTimeout(() => shouldFail ? this.events.onError() : this.events.onStateChange({ data: 1 }), 0); }
                pauseVideo() { this.events.onStateChange({ data: 2 }); }
                destroy() {}
            },
        };
    }, simulateError);
    await page.goto(origin + '/api/server/health');
    const saved = await page.evaluate(async ({ id, auth }) => {
        const response = await fetch('/api/v1/words/senses', {
            method: 'POST', headers: { authorization: 'Bearer ' + auth, 'content-type': 'application/json' },
            body: JSON.stringify({ sense_id: id }),
        });
        return response.status;
    }, { id: sense, auth: token });
    assert.equal(saved, 200);
    const doc = await page.goto(origin + '/vi/my-words/listening-review', { waitUntil: 'commit', timeout: 60000 });
    assert.equal(doc.status(), 200);
    const play = page.getByRole('button', { name: /^(Play sentence|Phát câu)$/ });
    await play.waitFor({ timeout: 45000 });
    assert.equal(await page.getByText('Land alongside a river', { exact: true }).count(), 0);
    await play.click();
    const finish = () => page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/finish')
        && response.request().method() === 'POST' && response.ok());
    if (simulateError) {
        const savedResult = finish();
        await page.getByRole('button', { name: /Skip this audio|Bỏ qua đoạn lỗi/ }).click();
        const result = (await (await savedResult).json()).data;
        assert.equal(result.outcome, 'playback_error');
        assert.equal(result.independent, false);
        assert.equal(result.recognized, null);
        console.log('Edge: simulated playback error recorded without independent evidence');
    } else {
        const heard = page.locator('#heard-word');
        await heard.fill('bank');
        await page.getByRole('button', { name: /^(Choose a meaning|Chọn nghĩa)$/ }).click();
        const savedResult = finish();
        await page.getByRole('button', { name: /Land alongside a river|bờ sông/i }).click();
        const result = (await (await savedResult).json()).data;
        assert.equal(result.recognized, true);
        assert.equal(result.understood, true);
        assert.equal(result.independent, true);
        await page.getByRole('heading', { name: 'bank', exact: true }).waitFor();
        console.log('Edge: listen, recognize, choose a meaning and save passed with simulated playback');
    }
} finally {
    await browser.close();
}


