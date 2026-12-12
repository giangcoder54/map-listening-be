/**
 * The week and the session, written by rules, no AI (web repo docs/system-design.md 4 and 5.1).
 *
 *   planWeek()     focus = the weakest skill of the learner's level, 3 others to keep warm, the weakest skill
 *                  outside the level, the main format of each of the 4 sessions
 *   planSession()  the stages: review, words, focus, mix, main. Items come from learn_items:
 *                  practice pool only, the passage not heard for seen_days, never two overlapping
 *                  passages of one video in a week, favourite topics first, 80% own level / 20% one up
 */
import { pickWords } from './levelWords';
import { vnDay } from '../days';
import { familiesOfLevel, loadLevelRules, skillsOf, type LevelRules } from './ability';

type Db = any;

/** Monday of the Vietnam week, 'YYYY-MM-DD' */
export function weekStartOf(date = new Date()) {
	const d = new Date(`${vnDay(date)}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
}

/** Main format of sessions 1-4: clip quiz, dictation, topic video, form / change of mind / map */
const MAIN = [['F2', 'F3'], ['F1'], ['F4'], ['F5', 'F10']];
const MAIN_SOURCE: Record<string, string[]> = { F1: ['il_trap'], F2: ['clip'], F3: ['clip'], F4: ['el_question'], F5: ['el_question'] };

/**
 * What the session page can ask: a question with choices, or the missing words of an Intensive sentence typed
 * (il_trap). A clip only when it has wrong choices written. An Extensive question only when it belongs to one
 * part of the video: the ones about the whole video would mean sitting through 4-8 minutes. `i` = learn_items.
 */
export const PLAYABLE = `(i.source IN ('il_gist', 'il_trap', 'test_question')
	OR (i.source = 'el_question' AND EXISTS (SELECT 1 FROM el_questions pq WHERE pq.id = i.source_id AND pq.segment_id IS NOT NULL))
	OR (i.source = 'clip' AND EXISTS (
	SELECT 1 FROM listening_clips pc WHERE pc.id = i.source_id AND pc.challenge_mode IS DISTINCT FROM 'sentence' AND CASE WHEN jsonb_typeof(pc.choices) = 'array' THEN jsonb_array_length(pc.choices) > 0 ELSE false END)))`;

const stockOf = (db: Db, level: number, column: 'family' | 'format') =>
	db('learn_items as i').where({ 'i.active': true, 'i.state': 'practice' }).whereBetween('i.level', [level - 1, level + 1]).whereRaw(PLAYABLE).distinct(`i.${column}`);

/** Items a stage holds, by the minutes a day */
export const SIZES: Record<number, { review: number; words: number; focus: number; mix: number; main: number }> = {
	20: { review: 8, words: 5, focus: 16, mix: 6, main: 4 },
	25: { review: 10, words: 5, focus: 20, mix: 8, main: 5 },
	30: { review: 10, words: 5, focus: 24, mix: 10, main: 8 },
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

	const row = {
		user_id: userId, week_start: weekStart, level, focus: ordered[0]!.family,
		review_families: ordered.slice(1, 4).map((s) => s.family), own_family: own?.family ?? null,
		formats, locked: await isLocked(db, userId, weekStart, rules),
	};
	const [saved] = await db('plan_weeks').insert(row).onConflict(['user_id', 'week_start']).merge().returning('*');
	return saved;
}

type Picked = { id: string; family: string; video: string; start: number; end: number; typed?: boolean };
type PickOpts = { families: string[]; n: number; levels: [number, number]; formats?: string[]; sources?: string[]; perPassage?: number };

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
		SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end", i.source = 'il_trap' AS typed
		FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
		WHERE i.active AND i.state = 'practice' AND p.pool = 'practice'
			AND i.family = ANY(?) AND i.level BETWEEN ? AND ?
			AND ${PLAYABLE}
			AND (?::text[] IS NULL OR i.format = ANY(?::text[]))
			AND (?::text[] IS NULL OR i.source = ANY(?::text[]))
			AND NOT EXISTS (
				SELECT 1 FROM learn_item_seen s JOIN learn_passages sp ON sp.id = s.passage_id
				WHERE s.user_id = ? AND s.seen_at > now() - make_interval(days => ?)
					AND sp.source_video_id = p.source_video_id AND sp.start_ms < p.end_ms AND sp.end_ms > p.start_ms)
		ORDER BY EXISTS (SELECT 1 FROM user_topic_prefs t WHERE t.user_id = ? AND t.topic = p.topic) DESC, random()
		LIMIT ?`,
		[o.families, o.levels[0], o.levels[1], o.formats ?? null, o.formats ?? null, o.sources ?? null, o.sources ?? null, userId, rules.seen_days, userId, limit]);
	return res.rows;
}

type Missed = Picked & { family: string; skill_id: string | null; format: string; level: number };

/**
 * Review: places missed on an earlier day, the longest waiting first. Each is heard on ANOTHER clip of the same
 * skill, one never met (same rule, then same format, then nearest level), so the learner trains the ear and not
 * the memory of one question. With no such clip, the missed one comes back itself.
 * (The FSRS cards of review_cards keep their own page until the session can show words and dictation.)
 */
async function pickReview(db: Db, userId: string, n: number, taken: Taken, rules: LevelRules) {
	const missed: Missed[] = await db('learn_item_seen as m').join('learn_items as i', 'i.id', 'm.item_id').join('learn_passages as p', 'p.id', 'i.passage_id')
		.where({ 'm.user_id': userId, 'm.in_test': false, 'i.active': true, 'i.state': 'practice' }).where('m.owed', '>', 0)
		.whereRaw(`(m.owed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < ?`, [vnDay()])
		.whereRaw(PLAYABLE).orderBy('m.owed_at').limit(n)
		.select('i.id', 'i.family', 'i.skill_id', 'i.format', 'i.level', 'p.source_video_id as video', 'p.start_ms as start', 'p.end_ms as end');
	const items: string[] = [];
	const of: Record<string, string> = {};
	for (const m of missed) {
		const twins = await db.raw(`
			SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end"
			FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
			WHERE i.active AND i.state = 'practice' AND p.pool = 'practice'
				AND i.family = ? AND i.level BETWEEN ? AND ?
				AND ${PLAYABLE}
				AND NOT EXISTS (SELECT 1 FROM learn_item_seen x WHERE x.user_id = ? AND x.item_id = i.id)
				AND NOT EXISTS (
					SELECT 1 FROM learn_item_seen s JOIN learn_passages sp ON sp.id = s.passage_id
					WHERE s.user_id = ? AND s.seen_at > now() - make_interval(days => ?)
						AND sp.source_video_id = p.source_video_id AND sp.start_ms < p.end_ms AND sp.end_ms > p.start_ms)
			ORDER BY (i.skill_id IS NOT DISTINCT FROM ?::uuid) DESC, (i.format = ?) DESC, abs(i.level - ?), random()
			LIMIT 30`,
			[m.family, m.level - 1, m.level + 1, userId, userId, rules.seen_days, m.skill_id, m.format, m.level]);
		const twin = (twins.rows as Picked[]).find((c) => taken.add(c));
		if (twin) { items.push(twin.id); of[twin.id] = m.id; }
		else if (taken.add(m, 99)) items.push(m.id);
	}
	return { items, of };
}

/** Up to n items: own level first with a share one level up, then wider levels, then sister skills (same D / M / V) */
async function pick(db: Db, userId: string, level: number, families: string[], n: number, stretch: number, taken: Taken, rules: LevelRules, perPassage = 1): Promise<string[]> {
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
	if (out.length < n) {
		const sisters = (await db('diag_groups').whereIn('parent', db('diag_groups').whereIn('code', families).select('parent')).whereNotIn('code', [...families, 'M2']).select('code')).map((x: any) => x.code);
		await fill(sisters, [clamp(level - 1), clamp(level + 1)], n - out.length);
	}
	return out;
}

/** One lesson of today's format: several questions / sentences of ONE video (clips: separate ones) */
async function pickMain(db: Db, userId: string, level: number, families: string[], format: string, n: number, taken: Taken, rules: LevelRules): Promise<string[]> {
	const levels: [number, number] = [Math.max(1, level - 1), Math.min(9, level + 1)];
	const o: PickOpts = { families, n, levels, formats: [format], sources: MAIN_SOURCE[format] };
	let list = await candidates(db, userId, o, rules, 400);
	// today's format may have nothing for the level's own skills: any skill of that format
	if (!list.length) list = await candidates(db, userId, { ...o, families: (await db('diag_groups').whereNotNull('parent').whereNot('code', 'M2').select('code')).map((x: any) => x.code) }, rules, 400);
	if (format === 'F2' || format === 'F3') return list.filter((c) => taken.add(c)).slice(0, n).map((c) => c.id);
	const byVideo = new Map<string, Picked[]>();
	for (const c of list) byVideo.set(c.video, [...(byVideo.get(c.video) ?? []), c]);
	const best = [...byVideo.values()].sort((a, b) => Math.min(b.length, n) - Math.min(a.length, n));
	for (const group of best) {
		const got = group.sort((a, b) => a.start - b.start).filter((c) => taken.add(c, n)).slice(0, n);
		if (got.length) return got.map((c) => c.id);
	}
	return [];
}

/** Keep the learner at 70-85% right: two sessions under 60% → no harder items, two over 90% → more of them */
async function stretchShare(db: Db, userId: string, rules: LevelRules) {
	const last = await db('plan_sessions').where({ user_id: userId, status: 'finished' }).orderBy('finished_at', 'desc').limit(2).select('stages');
	if (last.length < 2) return rules.stretch_share;
	const share = last.map((s: any) => {
		const stages = (s.stages || []).filter((x: any) => x.total > 0);
		const total = stages.reduce((a: number, x: any) => a + x.total, 0);
		return total ? stages.reduce((a: number, x: any) => a + (x.right || 0), 0) / total : null;
	});
	if (share.every((x: number | null) => x != null && x < 0.6)) return 0;
	if (share.every((x: number | null) => x != null && x > 0.9)) return 0.4;
	return rules.stretch_share;
}

export type Stage = {
	key: 'review' | 'words' | 'focus' | 'mix' | 'main'; family?: string; format?: string; items: string[]
	/** review only: the missed item a shown one stands in for, by shown item id */
	of?: Record<string, string>
	/** by item id */
	answers?: Record<string, { option: string; right: boolean; listens: number }>
	done_at?: string; right?: number; total?: number
	/** a session bought with Kim cương: over the daily number, and it pays nothing back */
	extra?: boolean
};
export type SessionPlan =
	| { state: 'needs_test' }
	| { state: 'locked'; week: any }
	| { state: 'done_today'; week: any }
	| { state: 'ready'; week: any; session: any; resumed: boolean };

/** What "Start" opens: the unfinished session, or a new one */
export async function planSession(db: Db, userId: string, opts: { extra?: boolean } = {}): Promise<SessionPlan> {
	const week = await planWeek(db, userId);
	if (!week) return { state: 'needs_test' };
	const run = async (trx: Db): Promise<SessionPlan> => {
		// two taps on "Start" write one session
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`plan:${userId}`]);
		const rules = await loadLevelRules(trx);
		const active = await trx('plan_sessions').where({ user_id: userId, status: 'active' }).first();
		if (active) {
			if (Date.now() - new Date(active.last_at).getTime() < rules.stale_days * 86_400_000) return { state: 'ready', week, session: active, resumed: true };
			await trx('plan_sessions').where('id', active.id).update({ status: 'dropped' });
		}
		if (week.locked && !week.unlocked_at) return { state: 'locked', week };
		const today = await trx('plan_sessions').where({ user_id: userId, status: 'finished' })
			.whereRaw(`(finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?`, [vnDay()]).count('* as n').first();
		if (!opts.extra && Number(today?.n) >= rules.sessions_per_day) return { state: 'done_today', week };

		const profile = await trx('learner_profile').where('user_id', userId).first('minutes');
		const minutes = SIZES[profile?.minutes] ? profile.minutes : 20;
		const size = SIZES[minutes]!;
		const level: number = week.level;
		const stretch = await stretchShare(trx, userId, rules);
		const n = Number((await trx('plan_sessions').where('week_id', week.id).whereNot('status', 'dropped').count('* as n').first())?.n) + 1;

		const taken = new Taken();
		const used = await trx.raw(`
			SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end"
			FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(st->'items', '[]'::jsonb)) x
			JOIN learn_items i ON i.id = x::uuid JOIN learn_passages p ON p.id = i.passage_id
			WHERE s.week_id = ? AND s.status <> 'dropped'`, [week.id]);
		for (const u of used.rows) taken.add(u, 99);

		const stages: Stage[] = [];
		const review = await pickReview(trx, userId, size.review, taken, rules);
		if (review.items.length) stages.push({ key: 'review', items: review.items, of: review.of });

		const focusSize = isLong(week.focus) ? Math.ceil(size.focus / 2) : size.focus;
		// At least a quarter of the focus stage is minimal pairs, first, when the skill has them: they train the ear for one contrast
		const pairs: string[] = [];
		const pairLevels: [number, number] = [Math.max(1, level - 1), Math.min(9, level + 1)];
		for (const c of await candidates(trx, userId, { families: [week.focus], n: focusSize, levels: pairLevels, formats: ['F8'] }, rules, 60)) {
			if (pairs.length >= Math.round(focusSize / 4)) break;
			if (taken.add(c)) pairs.push(c.id);
		}
		const focus = [...pairs, ...(await pick(trx, userId, level, [week.focus], focusSize - pairs.length, stretch, taken, rules, isLong(week.focus) ? 4 : 1))];
		if (focus.length) stages.push({ key: 'focus', family: week.focus, items: focus });

		const others: string[] = [...(week.review_families || []), ...(week.own_family ? [week.own_family] : [])];
		const mix: string[] = [];
		for (let i = 0; i < others.length; i++) {
			const want = Math.ceil((size.mix - mix.length) / (others.length - i));
			mix.push(...(await pick(trx, userId, level, [others[i]!], want, stretch, taken, rules, isLong(others[i]!) ? 2 : 1)));
		}
		if (mix.length) stages.push({ key: 'mix', items: mix });

		// Today's format first; when it has nothing for this level, the next ones, so the stage is not just dropped
		const formats: string[] = week.formats || [];
		const turn = formats.length ? (n - 1) % formats.length : 0;
		const families = await familiesOfLevel(trx, level);
		for (const format of new Set([...formats.slice(turn), ...formats.slice(0, turn), ...MAIN.flat()])) {
			const main = await pickMain(trx, userId, level, families, format, size.main, taken, rules);
			if (main.length) { stages.push({ key: 'main', format, items: main }); break; }
		}

		// New words go before the listening, picked last so they can be ones said in today's videos
		const videos = (await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id')
			.whereIn('i.id', stages.flatMap((s) => s.items)).distinct('p.source_video_id')).map((x: any) => x.source_video_id);
		const words = await pickWords(trx, userId, level, videos, size.words);
		if (words.length) stages.splice(stages[0]?.key === 'review' ? 1 : 0, 0, { key: 'words', items: words });

		const [session] = await trx('plan_sessions').insert({ week_id: week.id, user_id: userId, n, minutes, stages: JSON.stringify(stages) }).returning('*');
		return { state: 'ready', week, session, resumed: false };
	};
	return typeof db.commit === 'function' ? run(db) : db.transaction(run);
}
