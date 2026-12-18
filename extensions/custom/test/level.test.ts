/**
 * Level system smoke check: θ (src/lib/ability.ts), the item index and the planner (src/lib/planner.ts).
 *
 *   npm run test:level      (needs the local stack and the 2027-02 migrations)
 *
 * Runs against the real database in one transaction that is rolled back.
 */
import { after, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { DEFAULT_LEVEL_RULES, barOf, loadLevelRules, recordAnswers, skillPercent, step } from '../src/lib/level/ability';
import { planSession, weekStartOf } from '../src/lib/level/planner';
import { nextReach, openedStep, reachOf, reachWeight } from '../src/lib/level/reach';
import { levelNotices } from '../src/lib/level/levelNotices';
import { recordRoom } from '../src/lib/rooms/coopEvidence';
import { keepWord, pickWords } from '../src/lib/level/levelWords';
import { gapOf, questionsOf } from '../src/lib/level/levelQuestions';
import { pickDictation } from '../src/lib/level/dictation';
import { intensiveAnswers } from '../src/lib/evidence';
import { buySession, extraSession, finishSession, getSession, saveAnswer, saveStage, today } from '../src/lib/level/levelSession';
import { buyOffer, moveDown, placementOffer, rankWindows, saveTestAnswer, skipTest, startTest, submitTest, testInfo } from '../src/lib/level/levelTest';

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
if (!knexDir) throw new Error(`knex not found in ${PNPM}: run this inside the API container (npm run test:level)`);
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

test('θ: a hard item right moves more than an easy one, wrong goes down', () => {
	const r = DEFAULT_LEVEL_RULES;
	assert.ok(step(0, 0, 1.5, true, false, r).theta > step(0, 0, -1.5, true, false, r).theta);
	assert.ok(step(0, 0, -1.5, false, false, r).theta < 0);
	assert.equal(skillPercent(0, 4), 50);
	assert.equal(barOf([80, 80], r), 95);
	assert.equal(weekStartOf(new Date('2026-12-13T10:00:00Z')), '2026-12-07');
});

test('reach: one step of one dimension at a time', () => {
	const r = DEFAULT_LEVEL_RULES;
	const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`;
	/** a level 4 session of 10 answers on the opened steps (150 words a minute, 10 seconds) */
	const session = (day: number, right: number) => ({ finishedAt: at(day), answers: Array.from({ length: 10 }, (_, i) => ({ wpm: 150, seconds: 10, passage: `p${i}`, right: i < right })) });
	const start = reachOf(null);
	assert.equal(nextReach([session(1, 9)], 4, start, r), start, 'too few answers');
	const longer = nextReach([session(2, 9), session(1, 9)], 4, start, r);
	assert.deepEqual([longer.length.offset, longer.speed.offset], [1, 0], 'length first; speed is held for 3 sessions');
	const faster = nextReach([session(3, 9), session(2, 9), session(1, 9)], 4, { ...start, length: { offset: 1, at: at(9) } }, r);
	assert.deepEqual([faster.length.offset, faster.speed.offset], [1, 1]);
	const back = nextReach([session(12, 4), session(11, 5)], 4, { ...start, length: { offset: 0, at: at(1) } }, r);
	assert.equal(openedStep('length', 4, back), 0, 'two poor sessions close a step');
	assert.ok(reachWeight({ wpm: 200, seconds: 10 }, 4, start, r) < reachWeight({ wpm: 150, seconds: 10 }, 4, start, r));
});

// Friday to Sunday plan no ordinary session: the tests that need one run as the Thursday of the week
const onWeekday = () => {
	if ((new Date(Date.now() + 7 * 3_600_000).getUTCDay() + 6) % 7 >= 4) mock.timers.enable({ apis: ['Date'], now: Date.parse(`${weekStartOf()}T05:00:00Z`) + 3 * 86_400_000 });
};

test('index, record, plan', async () => {
	const trx = await db.transaction();
	try {
		onWeekday();
		const again = (await trx.raw('SELECT learn_index_sync() AS r')).rows[0].r;
		assert.equal(again.added, 0, 'a second sync adds nothing');

		const user = await trx('directus_users').first('id');
		await trx('learner_skill').where('user_id', user.id).delete();
		await trx('learn_item_seen').where('user_id', user.id).delete();
		await trx('plan_weeks').where('user_id', user.id).delete();
		await trx.raw('INSERT INTO learner_profile (user_id, level) VALUES (?, 4) ON CONFLICT (user_id) DO UPDATE SET level = 4, minutes = 20', [user.id]);

		const item = await trx('learn_items').where({ source: 'clip', active: true, family: 'D2' }).first();
		const answer = { item: { source: 'clip' as const, sourceId: item.source_id }, right: true };
		const once = await recordAnswers(trx, user.id, [answer]);
		assert.deepEqual([once.counted, once.seen], [1, 1]);
		assert.equal(once.moves[0]?.family, 'D2', 'the skill it moved');
		const twice = await recordAnswers(trx, user.id, [answer]);
		assert.deepEqual([twice.counted, twice.seen, twice.moves], [0, 1, []], 'the same item again does not count');
		assert.ok((await trx('learner_profile').where('user_id', user.id).first()).bar > 0);

		const plan = await planSession(trx, user.id);
		assert.equal(plan.state, 'ready');
		if (plan.state !== 'ready') return;
		const stages = plan.session.stages as { key: string; family?: string; format?: string; items: string[] }[];
		console.log('week', { focus: plan.week.focus, keep: plan.week.review_families, own: plan.week.own_family, formats: plan.week.formats });
		console.log('session', stages.map((s) => `${s.key}${s.family ? ' ' + s.family : ''}${s.format ? ' ' + s.format : ''}: ${s.items.length}`).join(' | '));
		const ids = stages.flatMap((s) => s.items);
		assert.ok(ids.length >= 15, `only ${ids.length} items`);
		assert.equal(new Set(ids).size, ids.length, 'no item twice');
		assert.ok(!ids.includes(item.id), 'an item just heard is not asked again');
		assert.equal((await planSession(trx, user.id) as any).resumed, true, 'Start again resumes');

		// The routes' side: what the pages read, then a whole session answered
		const now = await today(trx, user.id, 'en-US');
		assert.equal(now.session?.id, plan.session.id);
		const page = await getSession(trx, user.id, plan.session.id, 'en-US');
		const asked = page.stages.flatMap((s) => s.questions);
		assert.equal(asked.length, ids.length, 'every planned item has a question');
		for (const q of asked) assert.ok(q.video_id && q.end > q.start && (q.typed ? q.typed.answer.length > 0 : q.options.some((o) => o.id === q.answer_id)), `bad question ${q.id}`);
		for (const [i, s] of page.stages.entries()) {
			for (const q of s.questions) await saveAnswer(trx, user.id, page.id, { question_id: q.id, option_id: q.answer_id, typed: q.typed?.answer, listens: 1 });
			await saveStage(trx, user.id, page.id, i);
		}
		const end = await finishSession(trx, user.id, page.id, 'vi-VN');
		console.log('end', { gems: end.gems, skill: end.skill, bar: end.bar, heard: !!end.heard });
		assert.deepEqual(await finishSession(trx, user.id, page.id, 'vi-VN'), end, 'finishing twice pays once');

		// the test below runs on the real clock: its time limit is counted from the database's now
		mock.timers.reset();

		// The weekly test, with items made test items for this transaction only
		await trx.raw(`UPDATE learn_items SET state = 'test' WHERE id IN (
			SELECT i.id FROM learn_items i WHERE i.source = 'el_question' AND i.level BETWEEN 4 AND 6 AND i.family IN ('M3', 'D2', 'D6') AND NOT EXISTS (SELECT 1 FROM learn_item_seen s WHERE s.item_id = i.id) LIMIT 40)`);
		const saturday = new Date(`${weekStartOf()}T00:00:00Z`);
		saturday.setUTCDate(saturday.getUTCDate() + 5);
		await trx('test_attempts').where('user_id', user.id).delete();
		await testInfo(trx, user.id);
		const window = (await trx.raw(`INSERT INTO test_windows (week_start, opens_at, closes_at) VALUES (?, now() - interval '1 hour', now() + interval '1 hour') ON CONFLICT (week_start) DO UPDATE SET opens_at = EXCLUDED.opens_at RETURNING id`, [weekStartOf()])).rows[0];
		const picked = await trx('learn_items').where('state', 'test').limit(25).select('id');
		const [attempt] = await trx('test_attempts').insert({ user_id: user.id, window_id: window.id, kind: 'weekly', level: 4, items: JSON.stringify(picked), started_at: trx.fn.now() }).returning('id');
		const running = await startTest(trx, user.id, 'vi-VN');
		assert.equal(running.attempt_id, attempt.id, 'an unfinished attempt is resumed');
		assert.ok(running.questions.length >= 20);
		assert.ok(!('answer_id' in running.questions[0]!) && !('explain' in running.questions[0]!), 'a test never carries the answer');
		await saveTestAnswer(trx, user.id, attempt.id, { question_id: running.questions[0]!.id, option_id: 'o0', listens: 1 });
		const result = await submitTest(trx, user.id, attempt.id, 'vi-VN');
		console.log('test', { pct: result.pct, passed: result.passed, level: result.new_level, gems: result.gems, skills: result.skills });
		assert.equal(result.passed, false);

		const il = await trx('il_attempts as a').join('il_results as r', 'r.attempt_id', 'a.id').first('a.id', 'a.lesson_id');
		if (il) console.log('intensive attempt gives', (await intensiveAnswers(trx, il.id, il.lesson_id)).length, 'places');
	} finally {
		mock.timers.reset();
		await trx.rollback();
	}
});

test('extra session, skip a level, move down, buy a missed test, ranking', async () => {
	const trx = await db.transaction();
	try {
		onWeekday();
		const user = await trx('directus_users').first('id');
		const u = user.id;
		for (const t of ['learner_skill', 'learn_item_seen', 'plan_weeks', 'test_attempts', 'level_history']) await trx(t).where('user_id', u).delete();
		await trx.raw(`INSERT INTO learner_profile (user_id, level, level_at) VALUES (?, 4, now() - interval '1 day') ON CONFLICT (user_id) DO UPDATE SET level = 4, minutes = 20, level_at = now() - interval '1 day'`, [u]);
		await trx.raw('INSERT INTO user_xp (user_id, coins) VALUES (?, 100) ON CONFLICT (user_id) DO UPDATE SET coins = 100', [u]);
		const coins = async () => Number((await trx('user_xp').where('user_id', u).first('coins')).coins);
		const finishAll = async (id: string, right: boolean) => {
			const page = await getSession(trx, u, id, 'vi-VN');
			for (const [i, s] of page.stages.entries()) {
				for (const q of s.questions) await saveAnswer(trx, u, id, { question_id: q.id, option_id: right ? q.answer_id : 'nope', typed: right ? q.typed?.answer : 'zzz', listens: 1 });
				await saveStage(trx, u, id, i);
			}
			return finishSession(trx, u, id, 'vi-VN');
		};

		// the free session first, then a paid one that pays nothing back
		const first = await extraSession(trx, u);
		assert.equal(await coins(), 100, 'the session of the day is free');
		await finishAll(first.id, true);
		const before = await coins();
		const extra = await extraSession(trx, u);
		assert.notEqual(extra.id, first.id);
		assert.equal(await coins(), before - 40);
		assert.equal((await extraSession(trx, u)).id, extra.id, 'asked twice, charged once');
		assert.equal(await coins(), before - 40);
		await finishAll(extra.id, true);
		assert.equal(await coins(), before - 40, 'an extra session earns nothing');

		// two sessions all right: the free test to skip the level
		await trx.raw(`UPDATE learn_items SET state = 'test' WHERE id IN (
			SELECT i.id FROM learn_items i WHERE i.source = 'el_question' AND i.level BETWEEN 4 AND 6 AND i.family IN ('M3', 'D2', 'D6') AND NOT EXISTS (SELECT 1 FROM learn_item_seen s WHERE s.item_id = i.id) LIMIT 60)`);
		await trx.raw(`UPDATE plan_sessions SET finished_at = clock_timestamp() WHERE user_id = ?`, [u]);
		assert.deepEqual(await placementOffer(trx, u, 4), { kind: 'easy' });
		const skip = await skipTest(trx, u, 'vi-VN');
		assert.ok(skip.questions.length >= 25);
		await submitTest(trx, u, skip.attempt_id, 'vi-VN');
		assert.equal((await testInfo(trx, u)).result_id, null, 'a skip test is not the weekly one');

		// sessions all wrong: offer to move down, and do it
		await trx('plan_sessions').where('user_id', u).delete();
		await trx('test_attempts').where('user_id', u).delete();
		await assert.rejects(moveDown(trx, u), /NOT_OFFERED/);
		for (let i = 0; i < 3; i++) {
			await trx.raw(`INSERT INTO plan_sessions (week_id, user_id, n, minutes, stages, status, finished_at)
				SELECT id, ?, ?, 20, '[{"key":"focus","items":[],"total":10,"right":2,"done_at":"x"}]', 'finished', clock_timestamp() FROM plan_weeks WHERE user_id = ? LIMIT 1`, [u, i + 1, u]);
		}
		assert.deepEqual(await placementOffer(trx, u, 4), { kind: 'hard', to: 3 });
		assert.deepEqual(await moveDown(trx, u), { level: 3 });
		assert.equal(await placementOffer(trx, u, 3), null, 'old sessions do not offer it again');

		// Tuesday, learning last week, no test passed: it can be bought
		const monday = new Date(`${weekStartOf()}T00:00:00Z`);
		const tuesday = new Date(monday.getTime() + 86_400_000 + 3_600_000);
		const friday = new Date(monday.getTime() + 4 * 86_400_000 + 3_600_000);
		assert.equal(await buyOffer(trx, u, 4, tuesday), null, 'new this week: nothing to buy');
		await trx.raw(`INSERT INTO plan_weeks (user_id, week_start, level, focus) VALUES (?, ?::date - 7, 4, 'M3')`, [u, weekStartOf()]);
		assert.deepEqual(await buyOffer(trx, u, 4, tuesday), { price: 60 });
		assert.equal(await buyOffer(trx, u, 4, friday), null);

		assert.equal(typeof (await rankWindows(trx, 50)), 'number');

		// Skipped test with the lock on: no new lessons, and handing a test in opens them
		await trx('test_attempts').where('user_id', u).delete();
		await trx('plan_sessions').where('user_id', u).delete();
		await trx('plan_weeks').where({ user_id: u, week_start: weekStartOf() }).delete();
		await trx.raw(`INSERT INTO test_windows (week_start, opens_at, closes_at) VALUES (?::date - 7, now() - interval '9 days', now() - interval '8 days')
			ON CONFLICT (week_start) DO UPDATE SET opens_at = EXCLUDED.opens_at, closes_at = EXCLUDED.closes_at`, [weekStartOf()]);
		await trx.raw(`UPDATE growth_settings SET level_rules = COALESCE(level_rules, '{}'::jsonb) || '{"lock_skipped_test": 1}'`);
		const shut = await today(trx, u, 'vi-VN');
		assert.equal(shut.locked, true);
		assert.equal(shut.session, null);
	} finally {
		mock.timers.reset();
		await trx.rollback();
	}
});

test('everyone of a level gets the same 5 anchor questions that week', async () => {
	const trx = await db.transaction();
	try {
		const users = await trx('directus_users').limit(2).select('id');
		await trx.raw(`UPDATE learn_items SET state = 'test' WHERE source = 'test_question' AND level BETWEEN 3 AND 5`);
		const window = (await trx.raw(`INSERT INTO test_windows (week_start, opens_at, closes_at) VALUES (?, now() - interval '1 hour', now() + interval '1 hour')
			ON CONFLICT (week_start) DO UPDATE SET opens_at = EXCLUDED.opens_at RETURNING id`, [weekStartOf()])).rows[0];
		assert.ok(window.id);
		const saturday = new Date(`${weekStartOf()}T13:00:00Z`);
		saturday.setUTCDate(saturday.getUTCDate() + 5);
		const sets: string[] = [];
		for (const { id } of users) {
			await trx('test_attempts').where('user_id', id).delete();
			await trx('learn_item_seen').where('user_id', id).delete();
			await trx.raw('INSERT INTO learner_profile (user_id, level) VALUES (?, 3) ON CONFLICT (user_id) DO UPDATE SET level = 3', [id]);
			mock.timers.enable({ apis: ['Date'], now: saturday.getTime() });
			let started;
			try { started = await startTest(trx, id, 'vi-VN'); } finally { mock.timers.reset(); }
			const items = (await trx('test_attempts').where('id', started.attempt_id).first('items')).items as { id: string; anchor?: boolean }[];
			assert.equal(items.length, 25);
			assert.equal(new Set(items.map((i) => i.id)).size, 25);
			sets.push(items.filter((i) => i.anchor).map((i) => i.id).sort().join());
		}
		assert.equal(sets[0]!.split(',').length, 5);
		assert.equal(sets[0], sets[1]);
	} finally {
		await trx.rollback();
	}
});

test('bell: the reminder, the open test and the last call, each once', async () => {
	const trx = await db.transaction();
	try {
		const u = (await trx('directus_users').first('id')).id;
		for (const t of ['notifications', 'test_attempts', 'plan_sessions', 'plan_weeks']) await trx(t).where('user_id', u).delete();
		await trx.raw('INSERT INTO learner_profile (user_id, level) VALUES (?, 3) ON CONFLICT (user_id) DO UPDATE SET level = 3, remind_at = NULL', [u]);
		await trx.raw(`INSERT INTO plan_weeks (user_id, week_start, level, focus) VALUES (?, ?, 3, 'D1')`, [u, weekStartOf()]);
		await trx.raw(`UPDATE learn_items SET state = 'test' WHERE source = 'test_question' AND level BETWEEN 3 AND 5`);
		const at = (dayOfWeek: number, vnHour: number) => new Date(Date.parse(`${weekStartOf()}T00:00:00Z`) + dayOfWeek * 86_400_000 + (vnHour - 7) * 3_600_000);
		const kinds = async () => (await trx('notifications').where('user_id', u).select('kind')).map((r: any) => r.kind).sort();
		await levelNotices(trx, u, at(2, 18));
		assert.deepEqual(await kinds(), [], 'before the reminder hour');
		await levelNotices(trx, u, at(2, 20));
		await levelNotices(trx, u, at(2, 21));
		assert.deepEqual(await kinds(), ['study_reminder']);
		await levelNotices(trx, u, at(6, 21));
		assert.deepEqual(await kinds(), ['study_reminder', 'test_last_call', 'test_open']);
	} finally {
		await trx.rollback();
	}
});

test('a finished room counts into the player skills', async () => {
	const trx = await db.transaction();
	try {
		const u = (await trx('directus_users').first('id')).id;
		await trx('learn_item_seen').where('user_id', u).delete();
		const clip = await trx('learn_items').where({ source: 'clip', active: true }).first();
		const trap = await trx('learn_items').where({ source: 'il_trap', active: true }).first();
		const sentence = await trx('il_sentences').where('id', trap.source_id).first('id', 'traps');
		const all = (sentence.traps as any[]).map((t) => String(t.text)).join(' ');
		const [room] = await trx('coop_rooms').insert({
			host_id: u, status: 'done', mode: 'duel',
			questions: JSON.stringify([{ clip_id: clip.source_id }, { kind: 'dict', source: 'il', ref_id: sentence.id, text: all }]),
		}).returning('*');
		await trx('coop_answers').insert([
			{ room_id: room.id, idx: 0, user_id: u, choice: 0, correct: true },
			{ room_id: room.id, idx: 1, user_id: u, choice: 0, correct: false, typed: all },
		]);
		assert.ok((await recordRoom(trx, room)) >= 2);
		assert.equal((await trx('learn_item_seen').where({ user_id: u, item_id: clip.id }).first()).last_right, true);
		assert.equal((await trx('learn_item_seen').where({ user_id: u, item_id: trap.id }).first()).last_right, true);
	} finally {
		await trx.rollback();
	}
});

test('dictation: the gap is cut out of the sentence and typed answers are graded', async () => {
	assert.deepEqual(gapOf("I didn't just go.", "didn't just"), { before: 'I ', after: ' go.', answer: "didn't just" });
	assert.deepEqual(gapOf('He’s here, the rest of us left', 'rest of us')?.answer, 'rest of us');
	assert.equal(gapOf('A cartoon', 'art'), null);
	const rows = await db('learn_items').where({ source: 'il_trap', active: true }).select('id');
	const made = await questionsOf(db, rows.map((r: any) => r.id), 'vi-VN');
	assert.ok(made.size >= rows.length * 0.95, `${made.size} of ${rows.length} make a question`);
	for (const q of made.values()) assert.ok(q.typed!.answer && q.end > q.start);
});

test('whole sentences: a stage of the step asks each sentence once, hides the traps, and every trap counts', async () => {
	const trx = await db.transaction();
	try {
		const u = (await trx('directus_users').first('id')).id;
		const rules = await loadLevelRules(trx);
		for (const t of ['learner_skill', 'learn_item_seen', 'plan_sessions', 'plan_weeks']) await trx(t).where('user_id', u).delete();
		await trx.raw('INSERT INTO learner_profile (user_id, level) VALUES (?, 6) ON CONFLICT (user_id) DO UPDATE SET level = 6', [u]);
		await trx.raw(`UPDATE il_sentences SET dictate_alone = true, dictate_run = 0`);
		await trx.raw(`UPDATE il_sentences s SET dictate_run = 2 WHERE EXISTS (SELECT 1 FROM il_sentences x WHERE x.lesson_id = s.lesson_id AND x.n = s.n + 1)`);
		const fit = { on: false, theta: () => 0, target: 0.7, p: {} };
		const [week] = await trx('plan_weeks').insert({ user_id: u, week_start: weekStartOf(), level: 6, focus: 'D1', review_families: [], formats: ['F1'] }).returning('id');
		for (const [step, wholes] of [[0, 0], [1, 2], [3, 4], [4, 3], [5, 2]]) {
			const d = await pickDictation(trx, u, 6, ['D1', 'D2'], 4, step!, () => true, rules, fit);
			assert.ok(d, `step ${step} has sentences`);
			assert.equal(d!.step, step);
			assert.equal(Object.keys(d!.whole).length, wholes, `step ${step}`);
			const sentences = [...Object.values(d!.whole).flatMap((w) => w.sentences), ...(await trx('learn_items').whereIn('id', d!.items.filter((x) => !d!.whole[x])).pluck('source_id'))];
			assert.equal(new Set(sentences).size, sentences.length, 'a sentence twice');
			const [s] = await trx('plan_sessions').insert({ user_id: u, week_id: week.id, n: step! + 1, minutes: 20, status: 'active', stages: JSON.stringify([{ key: 'main', format: 'F1', items: d!.items, step: d!.step, whole: d!.whole }]) }).returning('id');
			const page = await getSession(trx, u, s.id, 'vi-VN');
			const asked = page.stages[0]!.questions;
			assert.deepEqual(asked.map((q) => q.id), d!.items);
			assert.ok(!JSON.stringify(page).includes('"spots"') && !JSON.stringify(page).includes('"whole":{'), 'the traps stay here');
			for (const q of asked) {
				const n0 = Number((await trx('learn_item_seen').where('user_id', u).count('* as n').first())!.n);
				await saveAnswer(trx, u, s.id, { question_id: q.id, typed: q.typed!.answer, listens: 1 });
				const n1 = Number((await trx('learn_item_seen').where('user_id', u).count('* as n').first())!.n);
				if (q.typed!.whole) assert.equal(n1 - n0, d!.whole[q.id]!.items.length, 'every trap of it counted');
			}
			await trx('plan_sessions').where('id', s.id).delete();
			await trx('learn_item_seen').where('user_id', u).delete();
		}
	} finally { await trx.rollback(); }
});

test('new words: five of the level, heard in a sentence, a missed one joins My words, none is taught twice', async () => {
	const user = (await db('directus_users').first('id')).id;
	const trx = await db.transaction();
	try {
		await trx('plan_sessions').where('user_id', user).delete();
		await trx('user_words').where('user_id', user).delete();
		for (let level = 1; level <= 9; level++) {
			const ids = await pickWords(trx, user, level, [], 5);
			assert.equal(ids.length, 5, `level ${level}`);
			const made = await questionsOf(trx, ids, 'vi-VN');
			assert.equal(made.size, 5, `level ${level} questions`);
			for (const q of made.values()) {
				assert.ok(q.word && (!q.video_id || q.end > q.start) && q.options.some((o) => o.id === q.answer_id));
				assert.equal(new Set(q.options.map((o) => o.text.toLowerCase())).size, q.options.length);
			}
			// asked again it is the same question
			assert.deepEqual((await questionsOf(trx, ids, 'vi-VN')).get(ids[0]!)!.options, made.get(ids[0]!)!.options);
		}
		const [first] = await pickWords(trx, user, 4, [], 1);
		await keepWord(trx, user, first!);
		assert.equal(Number((await trx('user_words').where('user_id', user).count('* as n').first())!.n), 1);
		assert.equal(Number((await trx('review_cards').where({ user_id: user, kind: 'word' }).count('* as n').first())!.n) >= 1, true);
		const word = (await questionsOf(trx, [first!], 'vi-VN')).get(first!)!.word;
		const again = await questionsOf(trx, await pickWords(trx, user, 4, [], 40), 'vi-VN');
		assert.ok(![...again.values()].some((q) => q.word === word));
	} finally {
		await trx.rollback();
	}
});

test('minimal pairs: two words side by side, the answer is one of them', async () => {
	const items = await db('learn_items').where({ format: 'F8', state: 'practice', active: true }).limit(20).select('id');
	assert.ok(items.length > 0, 'load docs/giao-trinh/practice/F8-lo1.py first');
	for (const q of (await questionsOf(db, items.map((i: any) => i.id), 'vi-VN')).values()) {
		assert.equal(q.pair, true);
		assert.equal(q.options.length, 2);
		assert.ok(q.prompt.includes('___') && q.options.some((o) => o.id === q.answer_id));
	}
});

test('the week: a missed day is bought once and pays nothing, Friday reviews, the weekend rests, Monday clears', async () => {
	const trx = await db.transaction();
	const monday = Date.parse(`${weekStartOf()}T05:00:00Z`);
	const go = (day: number) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: monday + day * 86_400_000 }); };
	try {
		const u = (await trx('directus_users').first('id')).id;
		for (const t of ['learner_skill', 'learn_item_seen', 'plan_weeks', 'test_attempts']) await trx(t).where('user_id', u).delete();
		await trx.raw('INSERT INTO learner_profile (user_id, level) VALUES (?, 4) ON CONFLICT (user_id) DO UPDATE SET level = 4, minutes = 20', [u]);
		await trx.raw('INSERT INTO user_xp (user_id, coins) VALUES (?, 100) ON CONFLICT (user_id) DO UPDATE SET coins = 100', [u]);
		await trx.raw(`UPDATE growth_settings SET level_rules = COALESCE(level_rules, '{}'::jsonb) || '{"lock_skipped_test": 0}'`);
		const coins = async () => Number((await trx('user_xp').where('user_id', u).first('coins')).coins);
		const dayOf = (i: number) => new Date(monday + i * 86_400_000).toISOString().slice(0, 10);
		const finishAll = async (id: string) => {
			const page = await getSession(trx, u, id, 'vi-VN');
			for (const [i, s] of page.stages.entries()) {
				for (const q of s.questions) await saveAnswer(trx, u, id, { question_id: q.id, option_id: q.answer_id, typed: q.typed?.answer, listens: 1 });
				await saveStage(trx, u, id, i);
			}
			return finishSession(trx, u, id, 'vi-VN');
		};

		go(0);
		const mon = (await today(trx, u, 'vi-VN') as any).session.id;
		go(1);
		const tue: any = await today(trx, u, 'vi-VN');
		assert.notEqual(tue.session.id, mon, 'a new day, a new session');
		assert.deepEqual([tue.week[0].state, tue.week[0].price], ['missed', 40]);

		assert.equal((await buySession(trx, u, dayOf(0))).id, mon, 'Monday comes back as it was');
		assert.equal(await coins(), 60);
		assert.equal((await buySession(trx, u, dayOf(0))).id, mon);
		assert.equal(await coins(), 60, 'paid once');
		assert.equal((await today(trx, u, 'vi-VN') as any).session.id, mon, 'the bought one first');
		await finishAll(mon);
		assert.equal(await coins(), 60, 'a bought session pays nothing');
		assert.equal((await today(trx, u, 'vi-VN') as any).session.id, tue.session.id, 'then today, as it was left');
		await finishAll(tue.session.id);
		await assert.rejects(buySession(trx, u, dayOf(0)), /NOT_FOR_SALE/);
		await assert.rejects(buySession(trx, u, dayOf(3)), /NOT_FOR_SALE/);

		go(4);
		const fri: any = await today(trx, u, 'vi-VN');
		assert.equal(fri.session.review, true, 'Friday is the review');
		assert.ok(!fri.session.stages.some((s: any) => s.kind === 'main'));
		await finishAll(fri.session.id);

		go(5);
		const sat: any = await today(trx, u, 'vi-VN');
		assert.deepEqual([sat.session, sat.rest], [null, true]);
		assert.equal(sat.week[2].state, 'missed', 'Wednesday can still be bought');

		go(7);
		const next: any = await today(trx, u, 'vi-VN');
		assert.ok(next.week.every((d: any) => d.state !== 'missed'), 'a new week');
		await assert.rejects(buySession(trx, u, dayOf(2)), /NOT_FOR_SALE/);
	} finally {
		mock.timers.reset();
		await trx.rollback();
	}
});
