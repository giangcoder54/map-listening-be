import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';
import { vnDay } from '../src/lib/days';
import { activity, dayStatus, daysBefore, learnersOf } from '../src/lib/learnersToday';
import { saveAnswer, skipQuestion } from '../src/lib/level/levelSession';

/** Who learnt today (lib/learnersToday.ts) on the local database; everything is written in a transaction that is rolled back */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const db = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex')({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
after(() => db.destroy());
const ROLLBACK = new Error('rollback');
const inTrx = async (fn: (trx: any) => Promise<void>) => { try { await db.transaction(async (trx: any) => { await fn(trx); throw ROLLBACK; }); } catch (e) { if (e !== ROLLBACK) throw e; } };
// 11:00 in Vietnam, on a day nobody has learnt
const DAY = '2031-03-05', at = (time: string, day = DAY) => new Date(`${day}T${time}:00+07:00`);
const now = at('11:00');
const person = async (trx: any, more = {}) => { const id = randomUUID(); await trx('directus_users').insert({ id, first_name: '[TEST]', ...more }); return id; };
const session = async (trx: any, user: string, items: string[], answered: number, last: Date, more: any = {}) => {
	const [w] = await trx('plan_weeks').insert({ user_id: user, week_start: '2031-03-03', level: 3, focus: 'M1' }).returning('id');
	const answers = Object.fromEntries(items.slice(0, answered).map((i) => [i, { option: 'o0', right: true, listens: 1 }]));
	const [s] = await trx('plan_sessions').insert({ week_id: w.id, user_id: user, n: 1, minutes: 20, day: vnDay(last), stages: JSON.stringify([{ key: 'main', items, answers }]), date_created: new Date(last.getTime() - 600_000), last_at: last, ...more }).returning('id');
	return s.id;
};

test('one person once, with the right state; nobody without an answer; team accounts left out', () => inTrx(async (trx) => {
	const items = (await trx('learn_items').where({ source: 'el_question', active: true }).limit(3)).map((x: any) => x.id);
	const [learning, stopped, done, none, team, blocked] = [await person(trx), await person(trx), await person(trx), await person(trx), await person(trx, { is_internal: true }), await person(trx)];
	await session(trx, learning, items, 1, at('10:45'));
	await session(trx, stopped, items, 2, at('09:00'));
	await session(trx, done, items, 3, at('08:00'), { status: 'finished', finished_at: at('08:00') });
	await session(trx, none, items, 0, at('10:50'));
	await session(trx, team, items, 2, at('10:50'));
	const el = await trx('el_lessons').where('status', 'published').first('id');
	// the same person in another mode, later than the session: still one row
	await trx('el_attempts').insert({ user_id: done, lesson_id: el.id, answers: '{}', right_count: 3, total: 4, finished_at: at('10:00'), date_created: at('09:50') });
	// 23:30 the evening before is not today, 00:10 is
	await trx('el_attempts').insert({ user_id: stopped, lesson_id: el.id, answers: '{}', right_count: 1, total: 4, finished_at: at('23:30', '2031-03-04'), date_created: at('23:20', '2031-03-04') });
	await trx('video_play_errors').insert({ user_id: blocked, video_id: 'aaaaaaaaaaa', code: '150', date_created: at('00:10') });
	const d = await learnersOf(trx, DAY, now);
	const state = Object.fromEntries(d.people.map((p) => [p.id, p.status]));
	assert.deepEqual(state, { [learning]: 'learning', [stopped]: 'stopped', [done]: 'done', [blocked]: 'blocked' });
	assert.deepEqual(d.counts, { learners: 3, done: 1, learning: 1, stopped: 1, errors: 1 });
	assert.match(d.people.find((p) => p.id === stopped)!.log.at(-1)!.text, /Chặng 1\/1, đã trả lời 2\/3 câu/);
	assert.equal(d.people.find((p) => p.id === stopped)!.days, 2);
	assert.match(d.people.find((p) => p.id === done)!.what, /^Extensive/);
	assert.match(d.people.find((p) => p.id === blocked)!.what, /không cho phát ở web khác/);
	const past = await daysBefore(trx, stopped, DAY);
	assert.deepEqual(past.map((x) => [x.day, x.log.length]), [['2031-03-04', 1]]);
}));

test('half an hour of quiet ends "learning"', () => {
	const a = [{ user_id: 'x', at: at('10:30'), what: '', text: '', session: 'open' as const }];
	assert.equal(dayStatus(a, at('11:00')), 'learning');
	assert.equal(dayStatus(a, at('11:01')), 'stopped');
});

test('the people counted are those of the source tables', () => inTrx(async (trx) => {
	const acts = (await activity(trx, '2026-12-08', '2026-12-22')).filter((a) => a.what === 'Extensive');
	const raw = await trx.raw(`SELECT DISTINCT a.user_id FROM el_attempts a JOIN directus_users u ON u.id = a.user_id AND NOT coalesce(u.is_internal, false)
		WHERE (coalesce(a.finished_at, a.date_created) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN '2026-12-08' AND '2026-12-22' AND (a.finished_at IS NOT NULL OR a.answers <> '{}')`);
	assert.deepEqual([...new Set(acts.map((a) => a.user_id))].sort(), raw.rows.map((r: any) => r.user_id).sort());
}));

test('a question whose video does not play can be left out without a report, and is not a miss', () => inTrx(async (trx) => {
	const items = (await trx('learn_items').where({ source: 'el_question', active: true }).limit(2)).map((x: any) => x.id);
	const user = await person(trx), id = await session(trx, user, items, 0, new Date(), { date_created: new Date() });
	await assert.rejects(skipQuestion(trx, user, id, { question_id: items[0] }), /NOT_REPORTED/);
	await skipQuestion(trx, user, id, { question_id: items[0], cant_play: true });
	const [stage] = (await trx('plan_sessions').where('id', id).first()).stages;
	assert.deepEqual([stage.items, stage.skipped, stage.answers], [[items[1]], [items[0]], {}]);
}));

test('work spread over two days shows on both, each with its own part', () => inTrx(async (trx) => {
	const items = (await trx('learn_items').where({ source: 'el_question', active: true }).limit(3)).map((x: any) => x.id);
	const el = await trx('el_lessons').where('status', 'published').first('id');
	const before = '2031-03-04', a = (time: string, day: string, right = true) => ({ choice: 0, option: 'o0', listens: 1, right, at: at(time, day).toISOString() });
	const dayOf = async (user: string, day: string) => (await learnersOf(trx, day, now)).people.find((p) => p.id === user);

	// Extensive begun yesterday, gone on with today, not finished
	const open = await person(trx);
	await trx('el_attempts').insert({ user_id: open, lesson_id: el.id, total: 4, date_created: at('20:00', before), answers: JSON.stringify({ q1: a('20:05', before), q2: a('10:50', DAY), q3: a('10:55', DAY) }) });
	assert.match((await dayOf(open, before))!.what, /chưa xong, trả lời 1 câu/);
	assert.match((await dayOf(open, DAY))!.what, /chưa xong, trả lời 2 câu/);
	assert.equal((await dayOf(open, DAY))!.status, 'learning');
	assert.equal((await dayOf(open, DAY))!.days, 2);
	// begun yesterday, finished today
	const done = await person(trx);
	await trx('el_attempts').insert({ user_id: done, lesson_id: el.id, total: 2, right_count: 2, date_created: at('20:00', before), finished_at: at('09:00'), answers: JSON.stringify({ q1: a('20:05', before), q2: a('08:59', DAY) }) });
	assert.match((await dayOf(done, before))!.what, /chưa xong, trả lời 1 câu/);
	assert.match((await dayOf(done, DAY))!.what, /đúng 2\/2 câu/);
	assert.equal((await dayOf(done, DAY))!.log.length, 1);

	// a daily session opened on the 3rd without an answer, answered on the 4th, finished on the 5th
	const three = await person(trx), id = await session(trx, three, items, 0, at('09:30'), { date_created: at('21:00', '2031-03-03'), status: 'finished', finished_at: at('09:30') });
	await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify([{ key: 'main', items, done_at: at('09:30').toISOString(), right: 3, total: 3, answers: { [items[0]]: a('21:30', before), [items[1]]: a('09:20', DAY), [items[2]]: a('09:29', DAY) } }]) });
	assert.equal(await dayOf(three, '2031-03-03'), undefined, 'opened only: no work');
	assert.equal((await dayOf(three, before))!.status, 'stopped');
	assert.match((await dayOf(three, before))!.what, /Chặng 1\/1, đã trả lời 1\/3 câu/);
	assert.equal((await dayOf(three, DAY))!.status, 'done');

	// a weekly test left on the 4th and closed by the clock on the 5th
	const test = await person(trx);
	await trx('test_attempts').insert({ user_id: test, kind: 'extra', level: 3, answers: JSON.stringify({ x: a('23:50', before) }), started_at: at('23:45', before), submitted_at: at('00:30'), auto_closed: true, percent: 10, passed: false, date_created: at('23:45', before) });
	assert.match((await dayOf(test, before))!.what, /trả lời 1 câu, hết giờ/);
	assert.equal(await dayOf(test, DAY), undefined);
}));

test('an answer of a session is saved with its time', () => inTrx(async (trx) => {
	const item = await trx('learn_items').where({ source: 'el_question', active: true, state: 'practice' }).first('id');
	const user = await person(trx), id = await session(trx, user, [item.id], 0, new Date(), { date_created: new Date() });
	await saveAnswer(trx, user, id, { question_id: item.id, option_id: 'o0', listens: 1 });
	const saved = (await trx('plan_sessions').where('id', id).first()).stages[0].answers[item.id];
	assert.ok(Math.abs(Date.now() - new Date(saved.at).getTime()) < 60_000);
}));
