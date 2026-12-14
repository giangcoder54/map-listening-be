/**
 * The Level system's bell notices (docs/system-design.md 9). The ones that come from the clock are written when the
 * learner's bell is read, the first time after their moment has come: a bell is only seen on the site, so no job needed.
 * "You moved up" is an event and is written by lib/level/levelTest.ts.
 *
 *   study_reminder   after the reminder hour (19:00 unless the learner set one), nothing studied today
 *   test_open        Saturday's test is open and not handed in
 *   test_last_call   Sunday from 20:00, still not handed in
 *   week_result      from Monday, last week's test result
 */
import { notify } from '../notify';
import { dayKind, weekStartOf } from './planner';
import { closeExpired, testState } from './levelTest';
import { vnDay } from '../days';

const vnTime = (now: Date) => new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(11, 16);
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export async function levelNotices(db: any, userId: string, now = new Date()) {
	const profile = await db('learner_profile').where('user_id', userId).first('level', 'remind_at');
	if (!profile?.level) return;
	const week = weekStartOf(now);
	const day = vnDay(now);
	await closeExpired(db, userId);
	const state = await testState(db, userId, profile.level, now);

	if (state.open && !state.submitted) {
		await notify(db, userId, 'test_open', `test:${week}`, {});
		if (day === shift(week, 6) && vnTime(now) >= '20:00') await notify(db, userId, 'test_last_call', `lastcall:${week}`, {});
	} else if (vnTime(now) >= String(profile.remind_at ?? '19:00').slice(0, 5)) {
		// only someone who has started the course is reminded
		const learning = await db('plan_weeks').where('user_id', userId).first('id');
		const studied = learning && (await db('plan_sessions').where({ user_id: userId, status: 'finished' })
			.whereRaw(`(finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?`, [day]).first('id'));
		if (learning && !studied && dayKind(day)) await notify(db, userId, 'study_reminder', `study:${day}`, {});
	}

	const last = shift(week, -7);
	const taken = await db('test_attempts as a').join('test_windows as w', 'w.id', 'a.window_id')
		.where({ 'a.user_id': userId, 'a.kind': 'weekly', 'w.week_start': last }).whereNotNull('a.submitted_at').first('a.percent');
	if (taken) await notify(db, userId, 'week_result', `result:${last}`, { pct: Math.round(Number(taken.percent)), level: profile.level });
}
