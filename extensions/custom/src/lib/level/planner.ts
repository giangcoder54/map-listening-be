/**
 * The week and the session, written by rules, no AI (web repo docs/system-design.md 4 and 5.1).
 *
 *   planWeek()     focus = the weakest skill of the learner's level, 3 others to keep warm, the weakest skill
 *                  outside the level, the main format of each of the 4 sessions
 *   focusOf()      the focus of ONE session: the learner's weakest skill that day (web docs/level-week-model.md 2)
 *   planSession()  one session a day, Monday to Friday (web docs/level-week-model.md 2). Unfinished past 0h it is
 *                  'missed' and can be bought back within its week; Friday is the weekly review (nothing new)
 *                  the stages: words, focus, mix, main (no review stage: web docs/archive/one-daily-path-plan.md). Items come from learn_items:
 *                  practice pool only, the passage not heard for seen_days, never two overlapping
 *                  passages of one video in a week. Each question picked to fit the learner's θ of its skill
 *                  (lib/level/fit.ts; fit_on = 0: favourite topics first, 80% own level / 20% one up).
 *                  The mix stage opens with yesterday's misses, each as another question (lib/level/fixes.ts).
 *                  web docs/adaptive-practice-spec.md
 */
import { dueWords, pickWords } from './levelWords';
import { vnDay } from '../days';
import { bOfLevel, familiesOfLevel, loadLevelRules, skillsOf, type LevelRules } from './ability';
import { bForChoice, pOf, sampleKey, targetOf, weightOf } from './fit';
import { pickFixes } from './fixes';
import { causeRules, soundFromCauses } from './causes';
import { reachOf, reachWeight, type Reach } from './reach';
import { dictationStep, pickDictation, type Whole } from './dictation';
import { HOLD_ITEMS, HOLD_STEPS, holdStep, needsHold, pickHold, type Cut } from './hold';

type Db = any;

/** Monday of the Vietnam week, 'YYYY-MM-DD' */
export function weekStartOf(date = new Date()) {
	const d = new Date(`${vnDay(date)}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** 0 Monday … 6 Sunday */
const dayIndex = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
/** What a day of the week brings: a session Monday to Thursday, the weekly review on Friday, none on the weekend */
export const dayKind = (day: string): 'session' | 'review' | null => (dayIndex(day) < 4 ? 'session' : dayIndex(day) === 4 ? 'review' : null);

/** Paid for with Kim cương: the flag sits on a stage */
export const isPaid = (session: any): boolean => (typeof session.stages === 'string' ? JSON.parse(session.stages) : session.stages || []).some((s: Stage) => s.extra);

/** Past 0h an unpaid session is missed; a new week drops whatever the old one left open. A paid one stays open */
export async function sweepSessions(db: Db, userId: string) {
	const open = () => db('plan_sessions').where('user_id', userId).whereIn('status', ['active', 'missed']);
	await open().where('day', '<', weekStartOf()).update({ status: 'dropped' });
	await db('plan_sessions').where({ user_id: userId, status: 'active' }).where('day', '<', vnDay())
		.whereRaw(`NOT EXISTS (SELECT 1 FROM jsonb_array_elements(stages) st WHERE st->>'extra' = 'true')`).update({ status: 'missed' });
}

/** Main format of sessions 1-4: clip quiz, dictation, topic video, form / change of mind / map */
const MAIN = [['F2', 'F3'], ['F1'], ['F4'], ['F5', 'F10']];
/** F1 has its own choice (lib/level/dictation.ts) */
const MAIN_SOURCE: Record<string, string[]> = { F2: ['clip', 'test_question'], F3: ['clip'], F4: ['el_question'], F5: ['el_question'] };

export { PLAYABLE } from './playable';
import { PLAYABLE } from './playable';

const stockOf = (db: Db, level: number, column: 'family' | 'format') =>
	db('daily_learn_items as i').where({ 'i.active': true, 'i.state': 'practice' }).whereBetween('i.level', [level - 1, level + 1]).whereRaw(PLAYABLE).distinct(`i.${column}`);

/** Items a stage holds, by the minutes a day */
export const SIZES: Record<number, { words: number; focus: number; mix: number; main: number }> = {
	20: { words: 5, focus: 16, mix: 6, main: 4 },
	25: { words: 5, focus: 20, mix: 8, main: 5 },
	30: { words: 5, focus: 24, mix: 10, main: 8 },
};

/** Questions about meaning sit on long audio: half as many fill the same minutes */
const isLong = (family: string) => family.startsWith('M') && family !== 'M4';

async function priorities(db: Db): Promise<Map<string, number>> {
	return new Map((await db('diag_groups').whereNotNull('parent').select('code', 'priority')).map((g: any) => [g.code, g.priority]));
}

/** Last week had a test, this learner studied that week and handed nothing in: no new lessons until a test */
async function isLocked(db: Db, userId: string, weekStart: string, rules: LevelRules) {
	if (!rules.lock_skipped_test) return false;
	const last = await db('test_windows').where('week_start', '<', weekStart).where('closes_at', '<', db.fn.now()).orderBy('week_start', 'desc').first();
	if (!last) return false;
	if (!(await db('plan_weeks').where({ user_id: userId, week_start: last.week_start }).first('id'))) return false;
	return !(await db('test_attempts').where('user_id', userId).where('submitted_at', '>=', last.opens_at).first('id'));
}

/** The learner's week, written once; null until the entry test gave a level */
export async function planWeek(db: Db, userId: string, opts: { force?: boolean } = {}): Promise<any | null> {
	const profile = await db('learner_profile').where('user_id', userId).first('level');
	if (!profile?.level) return null;
	const level: number = profile.level;
	const weekStart = weekStartOf();
	const old = await db('plan_weeks').where({ user_id: userId, week_start: weekStart }).first();
	if (old && !opts.force) return old;

	const rules = await loadLevelRules(db);
	const prio = await priorities(db);
	const families = await familiesOfLevel(db, level);
	// a skill with nothing to practise near this level cannot be the focus
	const stocked = new Set((await stockOf(db, level, 'family')).map((x: any) => x.family));
	const skills = (await skillsOf(db, userId, level, families, rules))
		.sort((a, b) => a.percent - b.percent || (prio.get(a.family) ?? 99) - (prio.get(b.family) ?? 99));
	const usable = skills.filter((s) => stocked.has(s.family));
	const ordered = usable.length ? usable : skills;
	if (!ordered.length) return null;

	const outside = (await db('learner_skill').where('user_id', userId).whereNotIn('family', families).where('n', '>=', rules.min_n).select('family'))
		.map((x: any) => x.family).filter((f: string) => stocked.has(f));
	const own = (await skillsOf(db, userId, level, outside, rules)).filter((s) => s.status === 'weak').sort((a, b) => a.percent - b.percent)[0];

	const have = new Set((await stockOf(db, level, 'format')).map((x: any) => x.format));
	const formats = MAIN.map((choices) => choices.find((f) => have.has(f))).filter(Boolean) as string[];

	// Misses found only with the subtitle, again and again: the ear lost the words, so a sound skill is the focus
	// even when the percents say the gist is weakest (lib/level/causes.ts)
	const sounds = ordered.filter((s) => s.family.startsWith('D')).map((s) => s.family);
	const need = causeRules(rules).week;
	const focus = (await soundFromCauses(db, userId, sounds, need.windowDays, need)) ?? ordered[0]!.family;
	const row = {
		user_id: userId, week_start: weekStart, level, focus,
		review_families: ordered.filter((s) => s.family !== focus).slice(0, 3).map((s) => s.family), own_family: own?.family ?? null,
		formats, locked: await isLocked(db, userId, weekStart, rules),
	};
	const [saved] = await db('plan_weeks').insert(row).onConflict(['user_id', 'week_start']).merge().returning('*');
	return saved;
}

/**
 * What today's session works on: the weakest skill of the level as it is now, so the plan follows the learner from
 * one session to the next. When that is a meaning skill but the misses say the words were not heard, the sound skill
 * behind them. `others`: the rest, weakest first, for the mix.
 */
export async function focusOf(db: Db, userId: string, level: number, rules: LevelRules, week: { focus: string; own_family?: string | null }): Promise<{ focus: string; others: string[] }> {
	const prio = await priorities(db);
	const stocked = new Set((await stockOf(db, level, 'family')).map((x: any) => x.family));
	const ranked = (await skillsOf(db, userId, level, await familiesOfLevel(db, level), rules)).filter((s) => stocked.has(s.family))
		.sort((a, b) => a.percent - b.percent || (prio.get(a.family) ?? 99) - (prio.get(b.family) ?? 99)).map((s) => s.family);
	let focus = ranked[0] ?? week.focus;
	if (focus.startsWith('M')) {
		const need = causeRules(rules).week;
		focus = (await soundFromCauses(db, userId, ranked.filter((f) => f.startsWith('D')), need.windowDays, need)) ?? focus;
	}
	const others = [...new Set([...ranked, ...(week.own_family ? [week.own_family] : [])])].filter((f) => f !== focus);
	return { focus, others: others.slice(0, 4) };
}

type Picked = { id: string; family: string; video: string; start: number; end: number; wpm?: number | null; typed?: boolean; b?: number; level?: number; uses?: number; favourite?: boolean };
/** How questions are fitted to the learner: θ of each skill, today's target, and the p of each question picked (kept on the stage) */
type Fit = { on: boolean; theta: (family: string) => number; target: number; p: Record<string, number>; level: number; reach: Reach };
type PickOpts = { families: string[]; n: number; levels: [number, number]; formats?: string[]; sources?: string[]; perPassage?: number; random?: boolean };

/** A bag of what this week already uses, so one stretch of one video is never heard twice */
class Taken {
	private ranges = new Map<string, { start: number; end: number; count: number }[]>();
	private ids = new Set<string>();
	/** true = added. The same stretch may hold up to `perPassage` items (questions of one video); a different overlapping one never */
	add(x: Picked, perPassage = 1) {
		if (this.ids.has(x.id)) return false;
		const list = this.ranges.get(x.video) ?? [];
		const same = list.find((r) => r.start === x.start && r.end === x.end);
		if (same) {
			if (same.count >= perPassage) return false;
			same.count++;
		} else {
			if (list.some((r) => r.start < x.end && r.end > x.start)) return false;
			list.push({ start: x.start, end: x.end, count: 1 });
			this.ranges.set(x.video, list);
		}
		this.ids.add(x.id);
		return true;
	}
}

async function candidates(db: Db, userId: string, o: PickOpts, rules: LevelRules, limit: number): Promise<Picked[]> {
	const res = await db.raw(`
		SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end", p.wpm, i.source = 'il_trap' AS typed,
			i.b, i.level, i.uses, EXISTS (SELECT 1 FROM user_topic_prefs t WHERE t.user_id = ? AND t.topic = p.topic) AS favourite
		FROM daily_learn_items i JOIN learn_passages p ON p.id = i.passage_id
		WHERE i.active AND i.state = 'practice' AND p.pool = 'practice'
			AND i.family = ANY(?) AND i.level BETWEEN ? AND ?
			AND ${PLAYABLE}
			AND (?::text[] IS NULL OR i.format = ANY(?::text[]))
			AND (?::text[] IS NULL OR i.source = ANY(?::text[]))
			AND NOT EXISTS (
				SELECT 1 FROM learn_item_seen s JOIN learn_passages sp ON sp.id = s.passage_id
				WHERE s.user_id = ? AND s.seen_at > now() - make_interval(days => ?)
					AND sp.source_video_id = p.source_video_id AND sp.start_ms < p.end_ms AND sp.end_ms > p.start_ms)
		ORDER BY ${o.random ? '' : 'favourite DESC, '}random()
		LIMIT ?`,
		[userId, o.families, o.levels[0], o.levels[1], o.formats ?? null, o.formats ?? null, o.sources ?? null, o.sources ?? null, userId, rules.seen_days, limit]);
	return res.rows;
}

const round2 = (x: number) => Math.round(x * 100) / 100;
/** Weighted random order of candidates by how well each fits (fit.ts): the closer to today's target, the earlier */
const byFit = (list: Picked[], fit: Fit, rules: LevelRules) => list
	.map((c) => { const p = pOf(fit.theta(c.family), bForChoice(c as any, rules)); const heard = rules.reach_on ? reachWeight({ wpm: c.wpm ?? null, seconds: (c.end - c.start) / 1000 }, fit.level, fit.reach, rules) : 1; return { c, p, key: sampleKey(weightOf(p, fit.target, !!c.favourite, rules) * heard) }; })
	.sort((a, b) => a.key - b.key);
/** The skills that share a parent with these (same D / M / V), for when these run short */
const sistersOf = async (db: Db, families: string[]) => (await db('diag_groups').whereIn('parent', db('diag_groups').whereIn('code', families).select('parent'))
	.whereNotIn('code', [...families, 'M2']).select('code')).map((x: any) => x.code);

/**
 * Up to n items that fit (fit.ts): from fit_down levels under to fit_up over the learner's, drawn by how close each
 * one's chance of a right answer is to today's target, with the learner's θ of that skill. Typing at most about half
 * the stage unless there is nothing else; sister skills when these run short.
 */
async function pickFitted(db: Db, userId: string, level: number, families: string[], n: number, taken: Taken, rules: LevelRules, perPassage: number, fit: Fit): Promise<string[]> {
	const out: string[] = [];
	const clamp = (x: number) => Math.min(9, Math.max(1, x));
	const levels: [number, number] = [clamp(level - rules.fit_down), clamp(level + rules.fit_up)];
	let typing = Math.ceil(n / 2);
	const fill = async (fams: string[], capTyping: boolean) => {
		if (out.length >= n || !fams.length) return;
		const list = await candidates(db, userId, { families: fams, n, levels, random: true }, rules, Math.max(40, (n - out.length) * 16));
		for (const { c, p } of byFit(list, fit, rules)) {
			if (out.length >= n) break;
			if (capTyping && c.typed && typing <= 0) continue;
			if (taken.add(c, perPassage)) { out.push(c.id); fit.p[c.id] = round2(p); if (c.typed) typing--; }
		}
	};
	await fill(families, true);
	await fill(families, false);
	if (out.length < n) await fill(await sistersOf(db, families), false);
	return out;
}

/** Up to n items: own level first with a share one level up, then wider levels, then sister skills (same D / M / V).
 *  With fit on (the default), pickFitted instead. */
async function pick(db: Db, userId: string, level: number, families: string[], n: number, stretch: number, taken: Taken, rules: LevelRules, perPassage = 1, fit?: Fit): Promise<string[]> {
	if (fit?.on) return pickFitted(db, userId, level, families, n, taken, rules, perPassage, fit);
	const out: string[] = [];
	const clamp = (x: number) => Math.min(9, Math.max(1, x));
	// Typing is slower than picking: about half of a stage at most, unless there is nothing else
	let typing = Math.ceil(n / 2);
	const fill = async (fams: string[], levels: [number, number], want: number) => {
		if (want <= 0 || !fams.length) return;
		let left = Math.min(want, n - out.length);
		for (const c of await candidates(db, userId, { families: fams, n: want, levels }, rules, want * 16)) {
			if (left <= 0) break;
			if (c.typed && typing <= 0) continue;
			if (taken.add(c, perPassage)) { out.push(c.id); left--; if (c.typed) typing--; }
		}
	};
	const up = Math.round(n * stretch);
	if (level < 9) await fill(families, [level + 1, level + 1], up);
	await fill(families, [level, level], n - out.length);
	await fill(families, [clamp(level - 1), clamp(level + (stretch > 0 ? 1 : 0))], n - out.length);
	await fill(families, [clamp(level - 2), clamp(level + 2)], n - out.length);
	typing = n;
	await fill(families, [clamp(level - 1), clamp(level + 1)], n - out.length);
	if (out.length < n) await fill(await sistersOf(db, families), [clamp(level - 1), clamp(level + 1)], n - out.length);
	return out;
}

/** One lesson of today's format: several questions / sentences of ONE video (clips: separate ones) */
async function pickMain(db: Db, userId: string, level: number, families: string[], format: string, n: number, taken: Taken, rules: LevelRules, fit?: Fit): Promise<string[]> {
	const levels: [number, number] = [Math.max(1, level - 1), Math.min(9, level + 1)];
	const o: PickOpts = { families, n, levels, formats: [format], sources: MAIN_SOURCE[format] };
	let list = await candidates(db, userId, o, rules, 400);
	// today's format may have nothing for the level's own skills: any skill of that format
	if (!list.length) list = await candidates(db, userId, { ...o, families: (await db('diag_groups').whereNotNull('parent').whereNot('code', 'M2').select('code')).map((x: any) => x.code) }, rules, 400);
	const pOfC = new Map<string, number>(fit?.on ? byFit(list, fit, rules).map((x) => [x.c.id, x.p]) : []);
	const keep = (ids: string[]) => { for (const id of ids) if (pOfC.has(id)) fit!.p[id] = round2(pOfC.get(id)!); return ids; };
	// separate clips: the ones that fit best (in their weighted random order)
	if (format === 'F2' || format === 'F3') return keep((fit?.on ? byFit(list, fit, rules).map((x) => x.c) : list).filter((c) => taken.add(c)).slice(0, n).map((c) => c.id));
	const byVideo = new Map<string, Picked[]>();
	for (const c of list) byVideo.set(c.video, [...(byVideo.get(c.video) ?? []), c]);
	// a video with enough questions first; among those, the one whose questions fit best on average (a favourite topic
	// may be further off by fit_topic_boost)
	const miss = (g: Picked[]) => (pOfC.size ? g.reduce((s, c) => s + Math.abs((pOfC.get(c.id) ?? fit!.target) - fit!.target), 0) / g.length / (g[0]!.favourite ? rules.fit_topic_boost : 1) : 0);
	const best = [...byVideo.values()].sort((a, b) => Math.min(b.length, n) - Math.min(a.length, n) || miss(a) - miss(b));
	for (const group of best) {
		const got = group.sort((a, b) => a.start - b.start).filter((c) => taken.add(c, n)).slice(0, n);
		if (got.length) return keep(got.map((c) => c.id));
	}
	return [];
}

/** Keep the learner at 70-85% right: two sessions under 60% → no harder items, two over 90% → more of them */
/** The right share of the learner's last two finished sessions (null: a session with nothing counted) */
async function lastShares(db: Db, userId: string): Promise<(number | null)[]> {
	const last = await db('plan_sessions').where({ user_id: userId, status: 'finished' }).orderBy('finished_at', 'desc').limit(2).select('stages');
	return last.map((s: any) => {
		// typing whole sentences is harder than the rest: it must not make the other stages easier
		const stages = (s.stages || []).filter((x: any) => x.total > 0 && !x.whole);
		const total = stages.reduce((a: number, x: any) => a + x.total, 0);
		return total ? stages.reduce((a: number, x: any) => a + (x.right || 0), 0) / total : null;
	});
}

/** fit_on = 0 only: the share of items one level up (with fit on, targetOf moves the aim instead) */
async function stretchShare(db: Db, userId: string, rules: LevelRules) {
	const share = await lastShares(db, userId);
	if (share.length < 2) return rules.stretch_share;
	if (share.every((x: number | null) => x != null && x < 0.6)) return 0;
	if (share.every((x: number | null) => x != null && x > 0.9)) return 0.4;
	return rules.stretch_share;
}

export type Stage = {
	/** 'review' is only in sessions planned before 2026-12-13 (a missed place heard again); no new session has it */
	key: 'review' | 'words' | 'focus' | 'mix' | 'main'; family?: string; format?: string; items: string[]
	/** words: how many words were given in place of ones the learner knew */
	swaps?: number
	/** questions the learner reported and skipped (lib/level/levelSession.ts skipQuestion) */
	skipped?: string[]
	/** by item id */
	/** found: a meaning question missed at first, the replay step the learner then got it at (1 the answer's sentence,
	 *  2 with its English, 3 shown the answer). It says where the miss was; the first pick alone counts for the skill */
	answers?: Record<string, { option: string; right: boolean; listens: number; /** when it was answered (since 2026-12-23) */ at?: string; slow?: boolean; found?: 1 | 2 | 3; /** a whole sentence: the share of its words right */ share?: number }>
	done_at?: string; right?: number; total?: number
	/** a session bought with Kim cương: over the daily number, and it pays nothing back */
	extra?: boolean
	/** the Friday review */
	weekly?: boolean
	/** Yesterday's misses in this stage (lib/level/fixes.ts): stand-in id -> the missed question's id */
	fix?: Record<string, string>
	/** The chance of a right answer each question was picked with (fit.ts), to check the aim against the answers */
	p?: Record<string, number>
	/** "I forget the last sentence" practice (lib/level/hold.ts): the stretch played of these items, and its step */
	cut?: Record<string, Cut>
	hold?: number
	/** The typing stage (lib/level/dictation.ts): its step, and which questions are whole sentences or runs */
	step?: number
	whole?: Record<string, Whole>
};
export type SessionPlan =
	| { state: 'needs_test' }
	| { state: 'locked'; week: any }
	| { state: 'done_today'; week: any }
	/** the weekend: no session */
	| { state: 'rest'; week: any }
	/** the day asked for cannot be bought */
	| { state: 'closed'; week: any }
	| { state: 'ready'; week: any; session: any; resumed: boolean };

/**
 * The Friday review: the focus skill again with questions already asked (this week's and the missed ones first), and
 * the week's misses as other questions. Nothing else is new. null: too little to review (a new learner).
 */
async function reviewStages(db: Db, userId: string, week: any, focus: string, size: { focus: number }, rules: LevelRules, taken: Taken, fit: Fit): Promise<Stage[] | null> {
	const again = (await db.raw(`
		SELECT i.id FROM learn_item_seen s JOIN daily_learn_items i ON i.id = s.item_id JOIN learn_passages p ON p.id = i.passage_id
		WHERE s.user_id = ? AND i.active AND i.state = 'practice' AND p.pool = 'practice' AND i.family = ? AND ${PLAYABLE}
		ORDER BY (s.seen_at >= ?::date) DESC, (coalesce(s.owed, 0) > 0) DESC, random()
		LIMIT ?`, [userId, focus, week.week_start, size.focus])).rows.map((x: any) => x.id as string);
	const fixes = await pickFixes(db, userId, size.focus, (c) => taken.add(c), rules, fit);
	if (again.length + fixes.items.length < 6) return null;
	const stages: Stage[] = [];
	if (again.length) stages.push({ key: 'focus', family: focus, items: again });
	if (fixes.items.length) stages.push({ key: 'mix', items: fixes.items, fix: fixes.of });
	if ((await dueWords(db, userId)) > 0) stages.unshift({ key: 'words', items: [] });
	stages[0]!.weekly = true;
	return stages;
}

/**
 * What "Start" opens: the unfinished session, or the one of today. `extra`: one more today. `buy`: the session of an
 * earlier day of this week (the caller takes the Kim cương).
 */
export async function planSession(db: Db, userId: string, opts: { extra?: boolean; buy?: string } = {}): Promise<SessionPlan> {
	const week = await planWeek(db, userId);
	if (!week) return { state: 'needs_test' };
	const run = async (trx: Db): Promise<SessionPlan> => {
		// two taps on "Start" write one session
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`plan:${userId}`]);
		const rules = await loadLevelRules(trx);
		await sweepSessions(trx, userId);
		const now = vnDay();
		const day = opts.buy ?? now;
		const active = await trx('plan_sessions').where({ user_id: userId, status: 'active' }).first();
		if (active && !opts.buy) return { state: 'ready', week, session: active, resumed: true };
		if (week.locked && !week.unlocked_at) return { state: 'locked', week };
		const ofDay = (await trx('plan_sessions').where({ user_id: userId }).whereRaw('day = ?::date', [day]).whereNot('status', 'dropped').orderBy('date_created')) as any[];
		const kind = dayKind(day);
		if (opts.buy) {
			if (!kind || day < weekStartOf() || day >= now || ofDay.some((x) => x.status === 'finished')) return { state: 'closed', week };
		} else {
			if (!opts.extra && ofDay.some((x) => x.status === 'finished' && !isPaid(x))) return { state: 'done_today', week };
			if (!kind) return { state: 'rest', week };
		}
		// buying another day parks the session being worked on; it comes back on its own day
		if (active) {
			if (ofDay.some((x) => x.id === active.id)) return { state: 'ready', week, session: active, resumed: true };
			await trx('plan_sessions').where('id', active.id).update({ status: 'missed' });
		}
		const parked = ofDay.find((x) => x.status === 'missed');
		if (parked) {
			await trx('plan_sessions').where('id', parked.id).update({ status: 'active', last_at: trx.fn.now() });
			return { state: 'ready', week, session: { ...parked, status: 'active' }, resumed: true };
		}

		const profile = await trx('learner_profile').where('user_id', userId).first('minutes', 'reach');
		const minutes = SIZES[profile?.minutes] ? profile.minutes : 20;
		const size = SIZES[minutes]!;
		const level: number = week.level;
		const stretch = await stretchShare(trx, userId, rules);
		// Fitting the questions to the learner (fit.ts): θ of every skill this session may ask, today's aim
		const families = await familiesOfLevel(trx, level);
		const { focus: weakest, others } = await focusOf(trx, userId, level, rules, week);
		const asked = [...new Set([weakest, ...others, ...families])];
		const thetaBy = new Map((await skillsOf(trx, userId, level, asked, rules)).map((s) => [s.family, s.theta]));
		const fit: Fit = { on: !!rules.fit_on, theta: (f) => thetaBy.get(f) ?? bOfLevel(level), target: targetOf(await lastShares(trx, userId), rules), p: {}, level, reach: reachOf(profile?.reach) };
		const n = Number((await trx('plan_sessions').where('week_id', week.id).whereNot('status', 'dropped').count('* as n').first())?.n) + 1;

		const taken = new Taken();
		const used = await trx.raw(`
			SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end"
			FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(st->'items', '[]'::jsonb)) x
			JOIN learn_items i ON i.id = x::uuid JOIN learn_passages p ON p.id = i.passage_id
			WHERE s.week_id = ? AND s.status <> 'dropped'`, [week.id]);
		for (const u of used.rows) taken.add(u, 99);

		const save = async (stages: Stage[]): Promise<SessionPlan> => {
			// The aim each question was picked with, on its stage (database/tools/adaptive_review.sql checks it against the answers)
			for (const s of stages) {
				const p = Object.fromEntries(s.items.filter((id) => fit.p[id] != null).map((id) => [id, fit.p[id]!]));
				if (Object.keys(p).length) s.p = p;
			}
			const [session] = await trx('plan_sessions').insert({ week_id: week.id, user_id: userId, n, minutes, day, stages: JSON.stringify(stages) }).returning('*');
			return { state: 'ready', week, session, resumed: false };
		};
		if (kind === 'review' && !opts.extra) {
			const review = await reviewStages(trx, userId, week, weakest, size, rules, taken, fit);
			if (review) return save(review);
		}

		const stages: Stage[] = [];

		const focusSize = isLong(weakest) ? Math.ceil(size.focus / 2) : size.focus;
		// At least a quarter of the focus stage is minimal pairs, first, when the skill has them: they train the ear for one contrast
		const pairs: string[] = [];
		const pairLevels: [number, number] = [Math.max(1, level - 1), Math.min(9, level + 1)];
		const pairList = await candidates(trx, userId, { families: [weakest], n: focusSize, levels: pairLevels, formats: ['F8'], random: fit.on }, rules, 60);
		for (const { c, p } of fit.on ? byFit(pairList, fit, rules) : pairList.map((c) => ({ c, p: null }))) {
			if (pairs.length >= Math.round(focusSize / 4)) break;
			if (taken.add(c)) { pairs.push(c.id); if (p != null) fit.p[c.id] = round2(p); }
		}
		const focus = [...pairs, ...(await pick(trx, userId, level, [weakest], focusSize - pairs.length, stretch, taken, rules, isLong(weakest) ? 4 : 1, fit))];
		if (focus.length) stages.push({ key: 'focus', family: weakest, items: focus });

		// A sound skill this week's misses point at (2 on any day will do here): first in the mix, so it gets a few questions
		const sounds = [...new Set([...others, ...(await familiesOfLevel(trx, level))])].filter((f) => f.startsWith('D'));
		const mixNeed = causeRules(rules).mix;
		const heard = await soundFromCauses(trx, userId, sounds, mixNeed.windowDays, mixNeed);
		if (heard && heard !== weakest) others.splice(0, others.length, heard, ...others.filter((f) => f !== heard));
		// Yesterday's misses first (lib/level/fixes.ts), each as another question of its spot, in place of usual mix questions
		const fixMax = Number((rules as any)[`fix_max_${minutes}`]) || rules.fix_max_20;
		const fixes = await pickFixes(trx, userId, Math.min(fixMax, size.mix), (c) => taken.add(c), rules, fit);
		const mix: string[] = [...fixes.items];
		// Answers lost in long audio: short stretches that grow (lib/level/hold.ts), at most half of the mix
		let hold: { items: string[]; cut: Record<string, Cut> } = { items: [], cut: {} };
		let step = 0;
		if (await needsHold(trx, userId, rules)) {
			step = await holdStep(trx, userId);
			hold = await pickHold(trx, userId, level, Math.min(HOLD_ITEMS, size.mix - mix.length), HOLD_STEPS[step]!, (c) => taken.add(c), rules.seen_days);
			mix.push(...hold.items);
		}
		for (let i = 0; i < others.length; i++) {
			const want = Math.ceil((size.mix - mix.length) / (others.length - i));
			mix.push(...(await pick(trx, userId, level, [others[i]!], want, stretch, taken, rules, isLong(others[i]!) ? 2 : 1, fit)));
		}
		if (mix.length) stages.push({ key: 'mix', items: mix, ...(fixes.items.length ? { fix: fixes.of } : {}), ...(hold.items.length ? { cut: hold.cut, hold: step } : {}) });

		// Today's format first; when it has nothing for this level, the next ones, so the stage is not just dropped
		const formats: string[] = week.formats || [];
		// each weekday has its own format; one more session takes the next in line
		const turn = formats.length ? (opts.extra ? n - 1 : dayIndex(day)) % formats.length : 0;
		for (const format of new Set([...formats.slice(turn), ...formats.slice(0, turn), ...MAIN.flat()])) {
			if (format === 'F1') {
				const typing = await pickDictation(trx, userId, level, families, size.main, await dictationStep(trx, userId, level, rules), (c) => taken.add(c), rules, fit);
				if (!typing) continue;
				// the chance was worked out for the gap, not for the whole sentence
				for (const id of Object.keys(typing.whole)) delete fit.p[id];
				stages.push({ key: 'main', format, items: typing.items, step: typing.step, ...(Object.keys(typing.whole).length ? { whole: typing.whole } : {}) });
				break;
			}
			const main = await pickMain(trx, userId, level, families, format, size.main, taken, rules, fit);
			if (main.length) { stages.push({ key: 'main', format, items: main }); break; }
		}

		// New words go before the listening, picked last so they can be ones said in today's videos
		const videos = (await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id')
			.whereIn('i.id', stages.flatMap((s) => s.items)).distinct('p.source_video_id')).map((x: any) => x.source_video_id);
		const words = await pickWords(trx, userId, level, videos, size.words);
		// No new word left to teach, but old ones are due: the stage still comes, to review them (no items of its own)
		if (words.length || (await dueWords(trx, userId)) > 0) stages.unshift({ key: 'words', items: words });

		return save(stages);
	};
	return typeof db.commit === 'function' ? run(db) : db.transaction(run);
}
