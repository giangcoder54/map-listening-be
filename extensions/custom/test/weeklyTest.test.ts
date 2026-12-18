/**
 * The weekly test, case by case (src/lib/level/levelTest.ts): the window, a sitting, running out of time,
 * grading, the next week, running out of questions, the bought attempt.
 *
 *   npm run test:weekly      (needs the local stack)
 *
 * Runs against the real database with its approved test questions, each case in a transaction that is rolled back.
 */
import { after, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DEFAULT_LEVEL_RULES, familiesOfLevel } from '../src/lib/level/ability';
import { nextB } from '../src/lib/level/fit';
import { processAnswerLog } from '../src/lib/level/itemStats';
import { weekStartOf } from '../src/lib/level/planner';
import { questionsOf } from '../src/lib/level/levelQuestions';
import { refreshGrowthConfig } from '../src/lib/growth/growthConfig';
import {
	buyOffer, buyTest, closeExpired, rankWindows, saveTestAnswer, sizeOf, startTest, submitTest, testInfo, testState, windowTimes,
} from '../src/lib/level/levelTest';

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
if (!knexDir) throw new Error(`knex not found in ${PNPM}: run this inside the API container`);
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

const WEEK = weekStartOf();
const DAY = 86_400_000;
/** day 0 = Monday of this week, Vietnam time */
const vn = (day: number, h: number, m = 0, s = 0) => new Date(Date.parse(`${WEEK}T00:00:00Z`) + day * DAY + ((h - 7) * 3600 + m * 60 + s) * 1000);
async function at<T>(when: Date, run: () => Promise<T>): Promise<T> {
	mock.timers.enable({ apis: ['Date'], now: when.getTime() });
	try { return await run(); } finally { mock.timers.reset(); }
}

/** One transaction, rolled back. free_beta is off unless a case turns it on */
const inTrx = (name: string, run: (trx: any) => Promise<void>) => test(name, async () => {
	const trx = await db.transaction();
	try {
		await trx.raw(`UPDATE growth_settings SET free_beta = false, level_rules = COALESCE(level_rules, '{}'::jsonb) - 'lock_skipped_test'`);
		await refreshGrowthConfig(trx);
		await run(trx);
	} finally {
		mock.timers.reset();
		await trx.rollback();
	}
});

async function learner(trx: any, level: number | null = 3) {
	const id = randomUUID();
	await trx('directus_users').insert({ id, email: `wt-${id}@example.com`, status: 'active' });
	if (level) await trx('learner_profile').insert({ user_id: id, level });
	return id;
}
const attemptRow = (trx: any, id: string) => trx('test_attempts').where('id', id).first();
const levelOf = async (trx: any, u: string) => (await trx('learner_profile').where('user_id', u).first('level')).level;
const coinsOf = async (trx: any, u: string) => Number((await trx('user_xp').where('user_id', u).first('coins'))?.coins ?? 0);
/** as if it was started this many seconds ago */
const age = (trx: any, id: string, seconds: number) => trx('test_attempts').where('id', id).update({ started_at: trx.raw(`clock_timestamp() - ? * interval '1 second'`, [seconds]) });

/** Answer every question of an attempt: right(family, nth of that family) says whether this one is right */
async function answer(trx: any, u: string, id: string, right: (family: string, n: number) => boolean) {
	const items = (await attemptRow(trx, id)).items as { id: string }[];
	const questions = await questionsOf(trx, items.map((i) => i.id), 'vi-VN');
	const family = new Map<string, string>((await trx('learn_items').whereIn('id', items.map((i) => i.id)).select('id', 'family')).map((r: any) => [r.id, r.family]));
	const n = new Map<string, number>();
	for (const item of items) {
		const q = questions.get(item.id)!;
		const f = family.get(item.id)!;
		const k = n.get(f) ?? 0;
		n.set(f, k + 1);
		await saveTestAnswer(trx, u, id, { question_id: item.id, option_id: right(f, k) ? q.answer_id : 'nope', listens: 1 });
	}
}

inTrx('window: closed until Saturday 19:00, open to Sunday 23:00, closed again', async (trx) => {
	const u = await learner(trx);
	const cases: [Date, boolean, string][] = [
		[vn(0, 9), false, 'Monday'], [vn(4, 20), false, 'Friday evening'], [vn(5, 18, 59, 59), false, 'Saturday 18:59:59'],
		[vn(5, 19), true, 'Saturday 19:00:00'], [vn(6, 3), true, 'Sunday 03:00'], [vn(6, 23), true, 'Sunday 23:00:00'],
		[vn(6, 23, 0, 1), false, 'Sunday 23:00:01'], [vn(7, 0, 30), false, 'Monday 00:30, next week'],
	];
	for (const [when, open, label] of cases) assert.equal((await testState(trx, u, 3, when)).open, open, label);
	assert.equal(windowTimes(WEEK).opens.getTime(), vn(5, 19).getTime());
	await assert.rejects(at(vn(5, 18, 59), () => startTest(trx, u, 'vi-VN')), /NOT_OPEN/);
	await assert.rejects(at(vn(6, 23, 5), () => startTest(trx, u, 'vi-VN')), /NOT_OPEN/);
	const info = await at(vn(2, 12), () => testInfo(trx, u));
	assert.deepEqual([info.state, info.no_questions], ['upcoming', false]);
});

inTrx('no entry test yet: there is no weekly test', async (trx) => {
	const u = await learner(trx, null);
	await assert.rejects(at(vn(5, 20), () => testInfo(trx, u)), /NEEDS_ENTRY_TEST/);
	await assert.rejects(at(vn(5, 20), () => startTest(trx, u, 'vi-VN')), /NEEDS_ENTRY_TEST/);
});

inTrx('every Level 1 to 9 gets a full paper without the answers', async (trx) => {
	for (let level = 1; level <= 9; level++) {
		const u = await learner(trx, level);
		const a = await at(vn(5, 20), () => startTest(trx, u, 'vi-VN'));
		assert.equal(a.questions.length, sizeOf(level), `level ${level}: size`);
		assert.equal(new Set(a.questions.map((q) => q.id)).size, sizeOf(level), `level ${level}: no question twice`);
		for (const q of a.questions) {
			assert.ok(q.video_id && q.end > q.start && q.options.length >= 2, `level ${level}: bad question ${q.id}`);
			assert.ok(!('answer_id' in q) && !('explain' in q), `level ${level}: answer sent to the page`);
			assert.equal(q.listens_max, level <= 4 ? 2 : 1);
		}
		const rows = await trx('learn_items').whereIn('id', a.questions.map((q) => q.id)).select('family');
		const count: Record<string, number> = {};
		for (const r of rows) count[r.family] = (count[r.family] ?? 0) + 1;
		for (const f of await familiesOfLevel(trx, level)) assert.ok((count[f] ?? 0) >= 4, `level ${level}: only ${count[f] ?? 0} of ${f}`);
		console.log(`L${level}`, JSON.stringify(count));
	}
});

inTrx('a sitting: come back to it, the first pick stays, nobody else can touch it, handing in twice pays once', async (trx) => {
	const u = await learner(trx);
	const other = await learner(trx);
	const a = await sit(trx, u);
	const [q1, q2] = a.questions;
	await saveTestAnswer(trx, u, a.attempt_id, { question_id: q1!.id, option_id: 'o0', listens: 9 });
	await saveTestAnswer(trx, u, a.attempt_id, { question_id: q1!.id, option_id: 'o1', listens: 1 });
	const again = await startTest(trx, u, 'vi-VN');
	assert.equal(again.attempt_id, a.attempt_id, 'the same paper, not a new one');
	assert.deepEqual(again.questions.map((q) => q.id), a.questions.map((q) => q.id), 'same order');
	assert.deepEqual(again.answers, { [q1!.id]: 'o0' }, 'no going back');
	assert.equal(((await attemptRow(trx, a.attempt_id)).answers as any)[q1!.id].listens, 5, 'listens capped');
	await assert.rejects(saveTestAnswer(trx, u, a.attempt_id, { question_id: randomUUID(), option_id: 'o0' }), /NOT_IN_TEST/);
	await assert.rejects(saveTestAnswer(trx, other, a.attempt_id, { question_id: q2!.id, option_id: 'o0' }), /NOT_FOUND/);
	await assert.rejects(submitTest(trx, other, a.attempt_id, 'vi-VN'), /NOT_FOUND/);
	const first = await submitTest(trx, u, a.attempt_id, 'vi-VN');
	const coins = await coinsOf(trx, u);
	assert.deepEqual(await submitTest(trx, u, a.attempt_id, 'vi-VN'), first);
	assert.equal(await coinsOf(trx, u), coins, 'paid once');
	assert.equal(coins, 0, 'one answer in a paper is under gems_min_pct: nothing paid, and still not twice');
	await assert.rejects(saveTestAnswer(trx, u, a.attempt_id, { question_id: q2!.id, option_id: 'o0' }), /SUBMITTED/);
});

/** Start a sitting on this week's Saturday, then put its clock back to now so answers are in time */
async function sit(trx: any, u: string) {
	const a = await at(vn(5, 20), () => startTest(trx, u, 'vi-VN'));
	await age(trx, a.attempt_id, 0);
	return a;
}

inTrx('time: answers are taken for 60 seconds past the limit, then not', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	await age(trx, a.attempt_id, 15 * 60 + 30);
	await saveTestAnswer(trx, u, a.attempt_id, { question_id: a.questions[0]!.id, option_id: 'o0' });
	await age(trx, a.attempt_id, 15 * 60 + 90);
	await assert.rejects(saveTestAnswer(trx, u, a.attempt_id, { question_id: a.questions[1]!.id, option_id: 'o0' }), /TIME_UP/);
});

inTrx('left unfinished: handed in by itself with what was saved, and next week has its own test', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	await answer(trx, u, a.attempt_id, () => true);
	await age(trx, a.attempt_id, 60);
	assert.equal(await closeExpired(trx, u), 0, 'still in time: left alone');
	assert.equal((await attemptRow(trx, a.attempt_id)).submitted_at, null);
	await age(trx, a.attempt_id, 3600);
	const info = await at(vn(5, 22), () => testInfo(trx, u));
	assert.deepEqual([info.state, info.result_id], ['taken', a.attempt_id]);
	assert.equal(await levelOf(trx, u), 4, 'all right: the level moves');
	assert.equal(await coinsOf(trx, u), 100, 'the level-up reward, not the finishing one');
	assert.equal((await attemptRow(trx, a.attempt_id)).auto_closed, true);
	const next = await at(vn(12, 20), () => startTest(trx, u, 'vi-VN'));
	assert.notEqual(next.attempt_id, a.attempt_id);
});

inTrx('left unfinished with nothing answered, found by the hourly job', async (trx) => {
	const u = await learner(trx);
	const v = await learner(trx);
	const a = await sit(trx, u);
	const b = await sit(trx, v);
	await age(trx, a.attempt_id, 3600);
	assert.ok((await closeExpired(trx)) >= 1);
	const done = await attemptRow(trx, a.attempt_id);
	assert.deepEqual([done.submitted_at != null, Number(done.percent), done.passed], [true, 0, false]);
	assert.equal((await attemptRow(trx, b.attempt_id)).submitted_at, null, 'the one still running is left alone');
});

inTrx('an old abandoned paper does not stand in for this week', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	await age(trx, a.attempt_id, 7 * 86_400);
	const next = await at(vn(12, 20), () => startTest(trx, u, 'vi-VN'));
	assert.notEqual(next.attempt_id, a.attempt_id);
	assert.equal(next.seconds_left > 0 || next.questions.length > 0, true);
	assert.ok((await attemptRow(trx, a.attempt_id)).submitted_at);
});

/** Level 3 = D1, D3, D6, M1: all of one family wrong except `keep` of them */
for (const [label, wrong, passes] of [
	['all right', () => false, true],
	['one skill fully wrong', (f: string) => f === 'D1', false],
	['everything wrong', () => true, false],
	['one wrong in each skill', (_: string, n: number) => n === 0, true],
	['two wrong in each skill', (_: string, n: number) => n < 2, false],
] as [string, (f: string, n: number) => boolean, boolean][]) {
	inTrx(`grading: ${label}`, async (trx) => {
		const u = await learner(trx);
		const a = await sit(trx, u);
		await answer(trx, u, a.attempt_id, (f, n) => !wrong(f, n));
		const r = await submitTest(trx, u, a.attempt_id, 'vi-VN');
		console.log(label, { pct: r.pct, skills: r.skills.map((s) => s.pct).join('/') });
		assert.equal(r.passed, r.pct >= 80 && r.skills.every((s) => s.pct >= 70), 'the rule');
		assert.equal(r.passed, passes);
		assert.equal(await levelOf(trx, u), passes ? 4 : 3);
		assert.equal(r.gems, passes ? 130 : r.pct >= 50 ? 30 : 0, 'gems_min_pct: answering at random pays nothing');
		assert.equal(r.next_focus === null, passes);
	});
}

inTrx('Level 9 passed: stays 9', async (trx) => {
	const u = await learner(trx, 9);
	const a = await sit(trx, u);
	await answer(trx, u, a.attempt_id, () => true);
	const r = await submitTest(trx, u, a.attempt_id, 'vi-VN');
	assert.deepEqual([r.passed, r.new_level, r.gems, await levelOf(trx, u)], [true, 9, 30, 9]);
});

inTrx('a question rejected while someone is sitting it still counts for them', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	await trx('learn_items').where('id', a.questions[0]!.id).update({ state: 'retired' });
	assert.equal((await startTest(trx, u, 'vi-VN')).questions.length, a.questions.length);
});

inTrx('week after week at one Level: never the same question, until none are left', async (trx) => {
	for (const level of [1, 3, 9]) {
		const u = await learner(trx, level);
		const seen = new Set<string>();
		let week = 0;
		for (; week < 30; week++) {
			const when = vn(5 + 7 * week, 20);
			const info = await at(when, () => testInfo(trx, u));
			if (info.state !== 'open') {
				assert.equal(info.no_questions, true, 'the page says why');
				await assert.rejects(at(when, () => startTest(trx, u, 'vi-VN')), /NOT_OPEN/);
				break;
			}
			const a = await at(when, () => startTest(trx, u, 'vi-VN'));
			for (const q of a.questions) { assert.ok(!seen.has(q.id), `repeated in week ${week + 1}`); seen.add(q.id); }
			await age(trx, a.attempt_id, 0);
			await answer(trx, u, a.attempt_id, () => false); // all wrong: stays at this Level
			await submitTest(trx, u, a.attempt_id, 'vi-VN');
		}
		console.log(`Level ${level}: ${week} weekly tests before the questions run out`);
		assert.ok(week >= 1 && week < 30);
	}
});

inTrx('bought attempt: Monday to Wednesday, once, for a week learned and not passed', async (trx) => {
	const u = await learner(trx);
	await trx('user_xp').insert({ user_id: u, coins: 20 });
	const tue = vn(8, 12); // Tuesday of next week: this week is "last week"
	assert.equal(await at(tue, () => buyOffer(trx, u, 3, tue)), null, 'did not learn last week: nothing to buy');
	await trx('plan_weeks').insert({ user_id: u, week_start: WEEK, level: 3, focus: 'D1' });
	for (const [day, on] of [[7, true], [9, true], [10, false], [12, false]] as const) {
		assert.equal((await at(vn(day, 12), () => buyOffer(trx, u, 3, vn(day, 12)))) != null, on, `day ${day}`);
	}
	await assert.rejects(at(tue, () => buyTest(trx, u, 'vi-VN')), /NOT_ENOUGH/);
	assert.equal((await trx('test_attempts').where('user_id', u)).length, 0, 'no paper without paying');
	await trx('user_xp').where('user_id', u).update({ coins: 60 });
	const a = await at(tue, () => buyTest(trx, u, 'vi-VN'));
	assert.equal(await coinsOf(trx, u), 0);
	// the database clock is today's, the case is on next Tuesday
	await trx('test_attempts').where('id', a.attempt_id).update({ started_at: tue });
	assert.equal((await at(tue, () => buyTest(trx, u, 'vi-VN'))).attempt_id, a.attempt_id, 'asked twice');
	assert.equal(await coinsOf(trx, u), 0, 'charged once');
	await age(trx, a.attempt_id, 0);
	const r = await submitTest(trx, u, a.attempt_id, 'vi-VN');
	assert.equal(r.gems, 0, 'a bought attempt pays no finishing reward');
	assert.equal(await at(tue, () => buyOffer(trx, u, 3, tue)), null, 'once a week');
	await assert.rejects(at(tue, () => buyTest(trx, u, 'vi-VN')), /NOT_ON_SALE/);
});

inTrx('bought attempt: not after passing; free while free beta is on', async (trx) => {
	const u = await learner(trx);
	await trx('plan_weeks').insert({ user_id: u, week_start: WEEK, level: 3, focus: 'D1' });
	const a = await sit(trx, u);
	await answer(trx, u, a.attempt_id, () => true);
	await submitTest(trx, u, a.attempt_id, 'vi-VN');
	assert.equal(await at(vn(8, 12), () => buyOffer(trx, u, 4, vn(8, 12))), null);

	const v = await learner(trx);
	await trx('plan_weeks').insert({ user_id: v, week_start: WEEK, level: 3, focus: 'D1' });
	await trx.raw('UPDATE growth_settings SET free_beta = true, free_beta_until = NULL');
	await refreshGrowthConfig(trx);
	assert.deepEqual(await at(vn(8, 12), () => buyOffer(trx, v, 3, vn(8, 12))), { price: 0 });
	await at(vn(8, 12), () => buyTest(trx, v, 'vi-VN'));
	assert.equal(await coinsOf(trx, v), 0);
});

inTrx('ranking: only after the window closes, only weekly tests', async (trx) => {
	await trx('test_attempts').delete();
	const ids: string[] = [];
	for (const rightOfFour of [4, 2, 0]) {
		const u = await learner(trx);
		const a = await sit(trx, u);
		await answer(trx, u, a.attempt_id, (_, n) => n % 4 < rightOfFour);
		await submitTest(trx, u, a.attempt_id, 'vi-VN');
		ids.push(a.attempt_id);
	}
	await trx.raw(`UPDATE test_windows SET opens_at = now() - interval '1 day', closes_at = now() + interval '1 hour' WHERE week_start = ?`, [WEEK]);
	assert.equal(await rankWindows(trx, 3), 0, 'still open');
	await trx.raw(`UPDATE test_windows SET opens_at = now() - interval '1 day', closes_at = now() - interval '1 hour' WHERE week_start = ?`, [WEEK]);
	assert.equal(await rankWindows(trx, 50), 0, 'too few people');
	assert.equal(await rankWindows(trx, 3), 3);
	const ranks = [];
	for (const id of ids) ranks.push(Number((await attemptRow(trx, id)).rank_percent));
	assert.deepEqual(ranks, [34, 67, 100]);
});

inTrx('handed in by the server: unanswered questions score wrong, move no skill, and the unseen ones go back to the bank', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	const ids = a.questions.map((q) => q.id);
	const right = await questionsOf(trx, ids, 'vi-VN');
	for (const q of a.questions.slice(0, 5)) await saveTestAnswer(trx, u, a.attempt_id, { question_id: q.id, option_id: right.get(q.id)!.answer_id, listens: 1 });
	await age(trx, a.attempt_id, 3600);
	assert.equal(await closeExpired(trx, u), 1);
	const row = await attemptRow(trx, a.attempt_id);
	assert.ok(Number(row.percent) <= 25, `only 5 of 25 right, got ${row.percent}`);
	assert.equal(await coinsOf(trx, u), 0, 'no reward');
	const seen = new Set((await trx('learn_item_seen').where('user_id', u).select('item_id')).map((r: any) => r.item_id));
	const order = ((row.items) as { id: string }[]).map((i) => i.id);
	assert.equal(seen.size, 6, 'the 5 answered and the one on screen');
	assert.ok(seen.has(order[5]!), 'the one on screen when time ran out is met');
	assert.ok(order.slice(6).every((id) => !seen.has(id)), 'the rest were never shown');
	const logged = await trx('learn_answer_log').whereIn('item_id', ids).count('* as n').first();
	assert.equal(Number(logged.n), 5, 'only the answered ones count into the skills and the question stats');
});

inTrx('a paper that cannot be graded does not stop the pages', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	// an issued paper is pinned and still gradable: only an attempt without one (older) can break through its items
	await trx('test_attempt_papers').where('attempt_id', a.attempt_id).delete();
	await trx('test_attempts').where('id', a.attempt_id).update({ items: trx.raw(`'"broken"'::jsonb`), started_at: trx.raw(`now() - interval '2 hours'`) });
	const errors: unknown[] = [];
	assert.equal(await closeExpired(trx, u, (e) => errors.push(e)), 0);
	assert.equal(errors.length, 1);
	assert.equal(await closeExpired(trx, u, () => {}), 0, 'tried again later, still no throw');
});

inTrx('an answer tells the page the server time left', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	await age(trx, a.attempt_id, 100);
	const r = await saveTestAnswer(trx, u, a.attempt_id, { question_id: a.questions[0]!.id, option_id: 'o0' });
	assert.ok(Math.abs(r.seconds_left - (15 * 60 - 100)) <= 2, String(r.seconds_left));
});

inTrx('a question comes back to the same learner after test_reuse_days, not before', async (trx) => {
	const u = await learner(trx, 1);
	for (let week = 0; ; week++) {
		const info = await at(vn(5 + 7 * week, 20), () => testInfo(trx, u));
		if (info.state !== 'open') break;
		const a = await at(vn(5 + 7 * week, 20), () => startTest(trx, u, 'vi-VN'));
		await age(trx, a.attempt_id, 0);
		await answer(trx, u, a.attempt_id, () => false);
		await submitTest(trx, u, a.attempt_id, 'vi-VN');
	}
	const later = vn(5 + 7 * 20, 20);
	assert.equal((await at(later, () => testInfo(trx, u))).state, 'open', 'questions met 20 weeks ago are forgotten');
	await trx('learn_item_seen').where('user_id', u).update({ seen_at: trx.raw(`now()`) });
	await trx.raw(`UPDATE learn_item_seen SET seen_at = ?::timestamptz - make_interval(days => ?) WHERE user_id = ?`, [later.toISOString(), DEFAULT_LEVEL_RULES.test_reuse_days - 1, u]);
	assert.equal((await at(later, () => testInfo(trx, u))).no_questions, true, 'a day short of test_reuse_days: not yet');
});

inTrx('question stats: nothing at hand-in, the night job adds them up with the same formula', async (trx) => {
	const u = await learner(trx);
	const a = await sit(trx, u);
	const q = a.questions[0]!;
	const before = await trx('learn_items').where('id', q.id).first('b', 'level', 'uses', 'correct');
	const theta = Number((await trx('learner_skill').where({ user_id: u }).first('theta'))?.theta ?? -1);
	await answer(trx, u, a.attempt_id, () => true);
	await submitTest(trx, u, a.attempt_id, 'vi-VN');
	const at_ = await trx('learn_items').where('id', q.id).first('b', 'uses', 'correct');
	assert.deepEqual([Number(at_.uses), Number(at_.correct)], [Number(before.uses), Number(before.correct)], 'handing in touches no shared row');
	const log = await trx('learn_answer_log').where('item_id', q.id).whereNull('processed_at').orderBy('id');
	await trx('learn_answer_log').whereNull('processed_at').whereNot('item_id', q.id).update({ processed_at: trx.fn.now() });
	const done = await processAnswerLog(trx);
	assert.equal(done!.questions, 1);
	let b = Number(before.b);
	let uses = Number(before.uses);
	for (const r of log) { b = nextB({ b, level: Number(before.level), uses }, Number(r.theta), r.is_right, DEFAULT_LEVEL_RULES); uses++; }
	const after = await trx('learn_items').where('id', q.id).first('b', 'uses', 'correct');
	assert.equal(Number(after.uses), Number(before.uses) + log.length);
	assert.equal(Number(after.correct), Number(before.correct) + log.filter((r: any) => r.is_right).length);
	assert.ok(Math.abs(Number(after.b) - b) < 1e-4, `${after.b} vs ${b}`);
	assert.equal((await processAnswerLog(trx))!.answers, 0, 'run again: nothing left');
	void theta;
});

inTrx('ranking leaves out papers the server handed in', async (trx) => {
	await trx('test_attempts').delete();
	for (const auto of [false, false, true]) {
		const u = await learner(trx);
		const a = await sit(trx, u);
		await answer(trx, u, a.attempt_id, () => true);
		await submitTest(trx, u, a.attempt_id, 'vi-VN', { auto });
	}
	await trx.raw(`UPDATE test_windows SET opens_at = now() - interval '1 day', closes_at = now() - interval '1 hour' WHERE week_start = ?`, [WEEK]);
	assert.equal(await rankWindows(trx, 2), 2);
	assert.equal(Number((await trx('test_attempts').where('auto_closed', true).first('rank_percent')).rank_percent ?? -1), -1);
});
