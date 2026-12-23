/**
 * Who learnt on a day and what they did, from the rows each mode already keeps (admin > Số liệu > Hôm nay).
 *
 *   learner   a signed-in account with at least one answer that Vietnam day; many tabs are still one person
 *   learning  the session is not finished and something was saved in the last 30 minutes (or no session, and just as recent)
 *   stopped   the session is not finished and has been quiet longer than that
 *   done      the last session worked on that day is finished
 *   other     no daily session, only other lessons
 *   blocked   nothing answered, but a video failed or a problem was reported: listed, not counted as a learner
 * Team and test accounts (directus_users.is_internal) are left out, as on the dashboard.
 *
 * Work counts on the day of each answer, so a lesson or session spread over two days shows on both, with that day's part.
 * Answers saved before 2026-12-23 in a session, an Extensive lesson or a weekly test carry no time (`at`): they count on the
 * day their stage or lesson was closed, else the day it was last used. An Extensive lesson started over drops the go before it.
 */
import { TZ, vnDay } from './days';

type Db = any;
export const QUIET_MIN = 30;

export type Act = { user_id: string; at: Date; what: string; text: string; error?: boolean; video_id?: string; session?: 'open' | 'done' };
export type DayStatus = 'learning' | 'stopped' | 'done' | 'other' | 'blocked';

const STAGE: Record<string, string> = { review: 'Ôn lại chỗ sai', words: 'Từ mới', focus: 'Luyện điểm yếu', mix: 'Luyện trộn', main: 'Nghe hiểu' };
const ISSUE: Record<string, string> = {
	subtitle_off: 'Phụ đề bị lệch', wrong_answer: 'Đáp án hoặc transcript sai', marked_wrong: 'Trả lời đúng mà bị chấm sai',
	wrong_explanation: 'Giải thích sai hoặc khó hiểu', video_issue: 'Video không phát được', other: 'Lỗi khác',
};
const PLAY: Record<string, string> = {
	2: 'mã video sai', 5: 'trình duyệt không phát được', 100: 'video đã bị xoá hoặc để riêng tư', 101: 'chủ video không cho phát ở web khác',
	150: 'chủ video không cho phát ở web khác', 153: 'YouTube từ chối trang web', timeout: 'chờ 20 giây vẫn không phát', stuck: 'đang phát thì đứng hình', script: 'không tải được YouTube',
};
export const PLAY_CODES = Object.keys(PLAY);
const RUN: Record<string, string> = { learn: 'Bài học', lesson_test: 'Bài học', skill_test: 'Bài học', review: 'Ôn bài học', bank: 'Kho bài tập', challenge: 'Thử thách' };

const addDays = (day: string, n: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Everything learners did from `from` to `to` (Vietnam days, both included), oldest first; of one learner when given */
export async function activity(db: Db, from: string, to: string, userId: string | null = null): Promise<Act[]> {
	const within = (col: string) => `${col} >= (:from::date)::timestamp AT TIME ZONE '${TZ}' AND ${col} < (:to::date + 1)::timestamp AT TIME ZONE '${TZ}'`;
	const mine = (col: string) => `${userId ? `${col} = :userId::uuid` : `${col} IS NOT NULL`} AND NOT EXISTS (SELECT 1 FROM directus_users iu WHERE iu.id = ${col} AND iu.is_internal)`;
	const q = async (sql: string) => (await db.raw(sql, { from, to, ...(userId ? { userId } : {}) })).rows as any[];
	const day = (col: string) => `(${col} AT TIME ZONE '${TZ}')::date`;
	const start = `(:from::date)::timestamp AT TIME ZONE '${TZ}'`, end = `(:to::date + 1)::timestamp AT TIME ZONE '${TZ}'`;
	const answeredSince = (col: string) => `EXISTS (SELECT 1 FROM jsonb_each(${col}) x WHERE (x.value->>'at')::timestamptz >= ${start})`;

	const [sessions, el, il, runs, words, weekly, diag, played, reports] = await Promise.all([
		q(`SELECT user_id, stages, status, minutes, date_created, last_at, finished_at FROM plan_sessions s
			WHERE last_at >= ${start} AND date_created < ${end} AND ${mine('s.user_id')}`),
		q(`SELECT a.user_id, l.title, a.right_count, a.total, a.subs_used, a.finished_at, a.date_created, a.answers
			FROM el_attempts a JOIN el_lessons l ON l.id = a.lesson_id WHERE a.date_created < ${end} AND ${mine('a.user_id')}
				AND (a.date_created >= ${start} OR a.finished_at >= ${start} OR (a.finished_at IS NULL AND ${answeredSince('a.answers')}))`),
		// Sentences typed, and what was written after listening (the self-review lessons)
		q(`SELECT a.user_id, l.title, max(w.at) AS at, count(DISTINCT w.sentence_id)::int AS sentences, a.finished_at
			FROM (SELECT attempt_id, sentence_id, date_created AS at FROM il_results WHERE ${within('date_created')}
				UNION ALL SELECT attempt_id, NULL, date_created FROM il_notes WHERE ${within('date_created')}) w
			JOIN il_attempts a ON a.id = w.attempt_id JOIN il_lessons l ON l.id = a.lesson_id
			WHERE ${mine('a.user_id')} GROUP BY a.id, l.title, ${day('w.at')}`),
		q(`SELECT a.user_id, coalesce(r.mode, 'learn') AS mode, max(a.date_created) AS at, count(*)::int AS answered, count(*) FILTER (WHERE a.is_correct)::int AS ok
			FROM listening_attempts a LEFT JOIN listening_runs r ON r.id = a.run_id
			WHERE ${within('a.date_created')} AND ${mine('a.user_id')} GROUP BY a.user_id, coalesce(r.mode, 'learn'), ${day('a.date_created')}`),
		q(`SELECT user_id, max(date_created) AS at, count(*)::int AS n, count(*) FILTER (WHERE rating > 1)::int AS ok
			FROM review_log WHERE ${within('date_created')} AND ${mine('user_id')} GROUP BY user_id, ${day('date_created')}`),
		q(`SELECT a.user_id, a.percent, a.passed, a.started_at, a.submitted_at, a.auto_closed, a.answers FROM test_attempts a
			WHERE a.date_created < ${end} AND ${mine('a.user_id')} AND a.answers <> '{}'::jsonb
				AND (a.started_at >= ${start} OR a.submitted_at >= ${start} OR ${answeredSince('a.answers')})`),
		q(`SELECT user_id, finished_at AS at, level FROM diag_attempts WHERE ${within('finished_at')} AND ${mine('user_id')}`),
		q(`SELECT e.user_id, e.date_created AS at, e.code, e.video_id, sv.title FROM video_play_errors e LEFT JOIN source_videos sv ON sv.youtube_video_id = e.video_id
			WHERE ${within('e.date_created')} AND ${mine('e.user_id')}`),
		q(['level_issues', 'el_issues', 'il_issues', 'review_issues'].map((t) => `SELECT user_id, date_created AS at, issue, comment FROM ${t}
			WHERE ${within('date_created')} AND ${mine('user_id')}`).join(' UNION ALL ')),
	]);

	const out: Act[] = [];
	/** The answers by the Vietnam day they were given, each day with its last one; `old` = the time of answers that carry none */
	const byDay = (answers: any, old: any): { day: string; at: Date; list: any[] }[] => {
		const days = new Map<string, { day: string; at: Date; list: any[] }>();
		for (const a of Object.values(answers ?? {}) as any[]) {
			const at = new Date(a.at ?? old), d = days.get(vnDay(at)) ?? { day: vnDay(at), at, list: [] };
			d.list.push(a);
			if (at > d.at) d.at = at;
			days.set(d.day, d);
		}
		return [...days.values()];
	};
	for (const s of sessions) {
		const stages: any[] = (typeof s.stages === 'string' ? JSON.parse(s.stages) : s.stages) || [];
		const worked = stages.map((x) => byDay(x.answers, x.done_at ?? s.last_at));
		if (!worked.some((d) => d.length)) continue;
		const push = (at: any, what: string, text: string, session: 'open' | 'done' = 'open') => out.push({ user_id: s.user_id, at: new Date(at), what, text, session });
		if (worked.some((ds) => ds.some((d) => d.day === vnDay(new Date(s.date_created))))) push(s.date_created, 'Buổi hằng ngày', `Bắt đầu, buổi ${s.minutes} phút`);
		stages.forEach((x, i) => {
			const all = Object.values(x.answers ?? {}) as any[], name = STAGE[x.key] ?? 'Buổi hằng ngày';
			for (const d of worked[i]!) {
				if (x.done_at && vnDay(new Date(x.done_at)) === d.day) push(x.done_at, name, `đúng ${all.filter((a) => a.right).length}/${all.length} câu`);
				else push(d.at, name, `Chặng ${i + 1}/${stages.length}, đã trả lời ${d.list.length}/${x.items.length} câu`);
			}
		});
		if (s.status === 'finished') push(s.finished_at ?? s.last_at, 'Buổi hằng ngày', `Xong buổi, ${stages.length} chặng`, 'done');
	}
	for (const a of el) {
		const push = (at: any, text: string) => out.push({ user_id: a.user_id, at, what: 'Extensive', text: `“${a.title}”, ${text}${a.subs_used ? ', có mở phụ đề' : ''}` });
		const done = a.finished_at ? vnDay(new Date(a.finished_at)) : null;
		for (const d of byDay(a.answers, a.finished_at ?? a.date_created)) if (d.day !== done) push(d.at, `chưa xong, trả lời ${d.list.length} câu`);
		if (done) push(a.finished_at, `đúng ${a.right_count}/${a.total} câu`);
	}
	for (const a of il) out.push({ user_id: a.user_id, at: a.at, what: 'Intensive', text: `“${a.title}”${a.sentences ? `, chép ${a.sentences} câu` : ''}${a.finished_at && vnDay(new Date(a.finished_at)) <= vnDay(new Date(a.at)) ? ', xong bài' : ', chưa xong'}` });
	for (const r of runs) out.push({ user_id: r.user_id, at: r.at, what: RUN[r.mode] ?? 'Bài tập', text: `${r.answered} lượt trả lời, đúng ${r.ok}` });
	for (const w of words) out.push({ user_id: w.user_id, at: w.at, what: 'Ôn từ', text: `${w.n} lượt, đúng ${w.ok}` });
	for (const t of weekly) {
		// A test closed by the clock is no work of that day: only its answers are
		const done = t.submitted_at && !t.auto_closed ? vnDay(new Date(t.submitted_at)) : null;
		for (const d of byDay(t.answers, t.started_at ?? t.submitted_at)) if (d.day !== done) out.push({ user_id: t.user_id, at: d.at, what: 'Bài test tuần', text: `trả lời ${d.list.length} câu, ${t.submitted_at ? 'hết giờ' : 'chưa nộp'}` });
		if (done) out.push({ user_id: t.user_id, at: t.submitted_at, what: 'Bài test tuần', text: `${Math.round(Number(t.percent) || 0)}%, ${t.passed ? 'đạt' : 'chưa đạt'}` });
	}
	for (const d of diag) out.push({ user_id: d.user_id, at: d.at, what: 'Bài test nghe', text: d.level ? `ra Level ${d.level}` : 'đã nộp' });
	for (const e of played) out.push({ user_id: e.user_id, at: e.at, error: true, video_id: e.video_id, what: 'Video không phát được', text: `${e.title ? `“${e.title}”, ` : ''}${PLAY[e.code] ?? e.code}` });
	for (const r of reports) out.push({ user_id: r.user_id, at: r.at, error: true, what: 'Người học báo lỗi', text: `${ISSUE[r.issue] ?? r.issue}${r.comment ? `: “${String(r.comment).slice(0, 200)}”` : ''}` });
	for (const x of out) x.at = new Date(x.at);
	// A session worked on over two days gives lines of both: only the days asked for
	return out.filter((x) => { const d = vnDay(x.at); return d >= from && d <= to; }).sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** What one learner's day came to (`acts` of that day only) */
export function dayStatus(acts: Act[], now = new Date()): DayStatus {
	const work = acts.filter((a) => !a.error);
	const last = work[work.length - 1];
	if (!last) return 'blocked';
	const recent = now.getTime() - last.at.getTime() <= QUIET_MIN * 60_000;
	const session = work.filter((a) => a.session).pop();
	if (session?.session === 'done') return 'done';
	return recent ? 'learning' : session ? 'stopped' : 'other';
}

const rowOf = (a: Act) => ({ at: a.at.toISOString(), what: a.what, text: a.text, error: !!a.error, video_id: a.video_id ?? null });

/** The day of everyone: one row a person, the latest first */
export async function learnersOf(db: Db, day: string, now = new Date()) {
	const week = await activity(db, mondayOf(day), day);
	const byUser = new Map<string, Act[]>();
	for (const a of week) byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), a]);
	const today = [...byUser].map(([id, all]) => ({ id, all, acts: all.filter((a) => vnDay(a.at) === day) })).filter((x) => x.acts.length);
	const users = new Map<string, any>((await db('directus_users as u').leftJoin('learner_profile as p', 'p.user_id', 'u.id').whereIn('u.id', today.map((x) => x.id))
		.select('u.id', 'u.email', 'p.level', db.raw(`nullif(trim(concat_ws(' ', u.first_name, u.last_name)), '') AS name`))).map((u: any) => [u.id, u]));
	const people = today.map(({ id, all, acts }) => {
		const u = users.get(id), work = acts.filter((a) => !a.error), last = work[work.length - 1] ?? acts[acts.length - 1]!;
		return {
			id, name: u?.name || u?.email || 'Không tên', email: u?.email ?? null, level: u?.level ?? null, status: dayStatus(acts, now),
			errors: acts.filter((a) => a.error).length, what: `${last.what}: ${last.text}`, last: last.at.toISOString(),
			days: new Set(all.filter((a) => !a.error).map((a) => vnDay(a.at))).size, log: acts.map(rowOf),
		};
	}).sort((a, b) => (a.last < b.last ? 1 : -1));
	const count = (s: DayStatus) => people.filter((p) => p.status === s).length;
	return { day, people, counts: { learners: people.length - count('blocked'), done: count('done'), learning: count('learning'), stopped: count('stopped'), errors: people.filter((p) => p.errors).length } };
}

/** One learner's 30 days before `day`, the newest day first */
export async function daysBefore(db: Db, userId: string, day: string) {
	const days = new Map<string, Act[]>();
	for (const a of await activity(db, addDays(day, -30), addDays(day, -1), userId)) { const d = vnDay(a.at); days.set(d, [...(days.get(d) ?? []), a]); }
	return [...days].reverse().map(([d, acts]) => ({ day: d, log: acts.map(rowOf) }));
}
