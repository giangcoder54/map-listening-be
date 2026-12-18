import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { registerAdminLinesRoutes } from '../../../extensions/custom/src/v1/adminLinesRoutes';

assert.equal(process.env.DB_DATABASE, 'transcript_qa');
assert.equal(process.env.DB_HOST, 'db');
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
assert.ok(knexDir);
const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
const db = knex({ client: 'pg', connection: { host: 'db', database: 'transcript_qa', user: 'transcript_qa', password: process.env.DB_PASSWORD } });

try {
    const handlers = new Map<string, (req: unknown, res: unknown) => Promise<void>>();
    registerAdminLinesRoutes({
        get: (path: string, handler: (req: unknown, res: unknown) => Promise<void>) => handlers.set(path, handler),
        post() {}, put() {}, delete() {},
    }, { database: db, logger: console });
    const handler = handlers.get('/admin/videos/:id/lines')!;
    const request = {
        params: { id: '55af154b-56df-db7c-ba05-68695f4dddfd' },
        query: { lang: 'vi-VN' }, accountability: { user: 'qa', admin: true },
    };
    let payload: unknown;
    const response = {
        status(code: number) { assert.equal(code, 200); return this; },
        json(data: { success: boolean; data: { lines: unknown[] } }) {
            assert.equal(data.success, true);
            assert.equal(data.data.lines.length, 400);
            payload = data;
        },
    };
    for (let i = 0; i < 10; i++) await handler(request, response);
    for (let round = 1; round <= 3; round++) {
        const samples: number[] = [];
        for (let i = 0; i < 100; i++) {
            const start = performance.now();
            await handler(request, response);
            samples.push(performance.now() - start);
        }
        samples.sort((a, b) => a - b);
        console.log(JSON.stringify({
            round, samples: samples.length, p50_ms: samples[49]!.toFixed(2), p95_ms: samples[94]!.toFixed(2),
            json_bytes: Buffer.byteLength(JSON.stringify(payload)),
        }));
    }
} finally {
    await db.destroy();
}
