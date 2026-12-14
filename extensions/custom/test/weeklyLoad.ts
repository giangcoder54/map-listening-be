/**
 * Load test of the weekly test: 50, 200, 500 learners (SIZES=...) open, start, answer and hand in at once.
 * LOCAL database only: it commits temporary learners, then removes them, their answer log rows, and puts the question stats back.
 *
 *   npm run load:weekly
 */
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { weekStartOf } from '../src/lib/level/planner';
import { questionsOf } from '../src/lib/level/levelQuestions';
import { saveTestAnswer, startTest, submitTest, testInfo } from '../src/lib/level/levelTest';

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'))!;
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 2, max: 10 }, acquireConnectionTimeout: 60_000 });

const saturday = Date.parse(`${weekStartOf()}T13:00:00Z`) + 5 * 86_400_000;
const stats = (ms: number[]) => { const s = [...ms].sort((a, b) => a - b); const q = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0); return `p50 ${q(0.5)} ms · p95 ${q(0.95)} ms · max ${q(1)} ms`; };
async function burst<T>(label: string, list: T[], run: (x: T) => Promise<unknown>) {
	const ms: number[] = []; const errors = new Map<string, number>(); const t0 = performance.now();
	await Promise.all(list.map(async (x) => {
		const t = performance.now();
		try { await run(x); ms.push(performance.now() - t); }
		catch (e: any) { const k = String(e.code || e.message).slice(0, 60); errors.set(k, (errors.get(k) ?? 0) + 1); }
	}));
	console.log(`  ${label}: ok ${ms.length}/${list.length} · ${stats(ms)} · all done in ${((performance.now() - t0) / 1000).toFixed(1)} s`, errors.size ? Object.fromEntries(errors) : '');
}

const before = await db('learn_items').where('state', 'test').select('id', 'b', 'uses', 'correct');
// answers of these made-up learners must not reach the night job's question stats
const logFrom = Number((await db('learn_answer_log').max('id as n').first())?.n ?? 0);
for (const n of (process.env.SIZES || '50,200,500').split(',').map(Number)) {
	console.log(`${n} learners at once`);
	const users = Array.from({ length: n }, (_, i) => ({ id: randomUUID(), level: 1 + (i % 9), attempt: null as any }));
	try {
		await db.batchInsert('directus_users', users.map((u) => ({ id: u.id, email: `load-${u.id}@example.com`, status: 'active' })));
		await db.batchInsert('learner_profile', users.map((u) => ({ user_id: u.id, level: u.level })));
		mock.timers.enable({ apis: ['Date'], now: saturday });
		await burst('open page', users, (u) => testInfo(db, u.id));
		await burst('press Start', users, async (u) => { u.attempt = await startTest(db, u.id, 'vi-VN'); });
		mock.timers.reset();
		const started = users.filter((u) => u.attempt);
		const ids = [...new Set(started.flatMap((u) => u.attempt.questions.map((q: any) => q.id)))] as string[];
		const right = await questionsOf(db, ids, 'vi-VN');
		const first = started.map((u) => ({ u, q: u.attempt.questions[0] }));
		await burst('one answer each', first, ({ u, q }) => saveTestAnswer(db, u.id, u.attempt.attempt_id, { question_id: q.id, option_id: right.get(q.id)!.answer_id, listens: 1 }));
		for (let k = 1; k < 25; k++) await Promise.all(started.filter((u) => u.attempt.questions[k]).map((u) => saveTestAnswer(db, u.id, u.attempt.attempt_id, { question_id: u.attempt.questions[k].id, option_id: right.get(u.attempt.questions[k].id)!.answer_id, listens: 1 })));
		await burst('hand in', started, (u) => submitTest(db, u.id, u.attempt.attempt_id, 'vi-VN'));
	} finally {
		mock.timers.reset();
		const ids = users.map((u) => u.id);
		await db('learner_profile').whereIn('user_id', ids).delete();
		await db('directus_users').whereIn('id', ids).delete();
		for (const r of before) await db('learn_items').where('id', r.id).update({ b: r.b, uses: r.uses, correct: r.correct });
		await db('learn_answer_log').where('id', '>', logFrom).delete();
	}
}
console.log('left behind:', (await db('directus_users').where('email', 'like', 'load-%').count('* as n').first()).n);
await db.destroy();
