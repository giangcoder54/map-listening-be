/**
 * How fast and how long the learner can listen, raised one step of one dimension at a time
 * (web docs/smart-engine-spec.md 6.2-6.3). The skills (ability.ts) say WHAT to practise, this says under what
 * listening conditions.
 *
 * Each dimension has steps; the learner's opened step is the level's own step plus an offset kept in
 * learner_profile.reach. The planner rarely picks a question over an opened step and favours one at the top of it.
 * After a session: right on the top step often enough opens the next one (one dimension only); two poor sessions
 * running at the top step close it again. Speed is held for a few sessions, as ears adapt to fast speech slowly.
 */
import type { LevelRules } from './ability';

type Db = any;

export const DIMS = ['length', 'speed'] as const;
export type Dim = (typeof DIMS)[number];

/** Upper bound of each step: words a minute, and seconds of audio. The last step has no bound. */
const BOUNDS: Record<Dim, number[]> = { speed: [140, 165, 180], length: [6, 15, 40, 90] };
/** The step a level starts at, level 1 first (web docs/foundation.md 3.2) */
const BASE: Record<Dim, number[]> = { speed: [0, 0, 0, 1, 1, 2, 3, 3, 3], length: [0, 0, 1, 1, 2, 2, 3, 3, 4] };

export type Reach = Record<Dim, { offset: number; at: string | null }>;
export type Heard = { wpm: number | null; seconds: number };

export const reachOf = (raw: any): Reach => {
	const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
	return Object.fromEntries(DIMS.map((d) => [d, { offset: Number(o?.[d]?.offset) || 0, at: o?.[d]?.at ?? null }])) as Reach;
};

/** The step of one question on one dimension; null = not measured */
export function stepOf(dim: Dim, x: Heard): number | null {
	const v = dim === 'speed' ? x.wpm : x.seconds;
	if (v == null) return null;
	const i = BOUNDS[dim].findIndex((max) => Number(v) <= max);
	return i < 0 ? BOUNDS[dim].length : i;
}

export const openedStep = (dim: Dim, level: number, reach: Reach) =>
	Math.min(BOUNDS[dim].length, Math.max(0, BASE[dim][Math.min(9, Math.max(1, level)) - 1]! + reach[dim].offset));

/** How much a question is wanted for its conditions: little when over an opened step, more at the top of one */
export function reachWeight(x: Heard, level: number, reach: Reach, r: LevelRules) {
	let w = 1;
	for (const dim of DIMS) {
		const s = stepOf(dim, x);
		if (s == null) continue;
		const top = openedStep(dim, level, reach);
		if (s > top) w *= r.reach_over_weight;
		else if (s === top && top > 0) w *= r.reach_top_boost;
	}
	return w;
}

/** One finished session's first, unassisted answers */
export type SessionHeard = { finishedAt: string; answers: (Heard & { passage: string; right: boolean })[] };

/** The change the last sessions (newest first) ask for: at most one step of one dimension */
export function nextReach(sessions: SessionHeard[], level: number, reach: Reach, r: LevelRules, now = new Date()): Reach {
	const move = (dim: Dim, by: number): Reach => ({ ...reach, [dim]: { offset: reach[dim].offset + by, at: now.toISOString() } });
	/** sessions since this dimension last moved, each cut down to its answers on the opened step */
	const atTop = (dim: Dim) => {
		const top = openedStep(dim, level, reach);
		return sessions.filter((s) => !reach[dim].at || new Date(s.finishedAt) > new Date(reach[dim].at!))
			.map((s) => s.answers.filter((a) => stepOf(dim, a) === top));
	};
	const share = (list: { right: boolean }[]) => list.filter((a) => a.right).length / list.length;

	// down first: a step that is too hard is closed before anything else opens
	for (const dim of DIMS) {
		const last = atTop(dim).slice(0, 2);
		if (openedStep(dim, level, reach) > 0 && last.length === 2 && last.every((x) => x.length >= 4 && share(x) < r.reach_down)) return move(dim, -1);
	}
	// up: the dimension that has been raised least goes first
	for (const dim of [...DIMS].sort((a, b) => reach[a].offset - reach[b].offset)) {
		if (openedStep(dim, level, reach) >= BOUNDS[dim].length) continue;
		const since = atTop(dim);
		if (dim === 'speed' && since.length < r.reach_hold_speed) continue;
		const all = since.flat().slice(0, r.reach_min_answers * 2);
		if (all.length >= r.reach_min_answers && new Set(all.map((a) => a.passage)).size >= r.reach_min_passages && share(all) >= r.reach_up) return move(dim, 1);
	}
	return reach;
}

/** Read the last sessions and write the learner's new reach, if any */
export async function updateReach(db: Db, userId: string, rules: LevelRules) {
	if (!rules.reach_on) return;
	const profile = await db('learner_profile').where('user_id', userId).first('level', 'reach');
	if (!profile?.level) return;
	const rows = await db('plan_sessions').where({ user_id: userId, status: 'finished' }).orderBy('finished_at', 'desc').limit(12).select('finished_at', 'stages');
	const given = rows.map((s: any) => ({
		finishedAt: new Date(s.finished_at).toISOString(),
		// new words say nothing about the ear; slow play is help; a shortened stretch (hold.ts) is not the passage's length
		answers: (s.stages || []).filter((x: any) => x.key !== 'words' && x.key !== 'review')
			.flatMap((x: any) => Object.entries(x.answers || {}).filter(([id, a]: any) => !a.slow && !x.cut?.[id] && !x.whole?.[id]).map(([id, a]: any) => ({ id, right: !!a.right }))),
	}));
	const ids = [...new Set(given.flatMap((s: any) => s.answers.map((a: any) => a.id)))];
	if (!ids.length) return;
	const items = await db('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id').whereIn('i.id', ids)
		.select('i.id', 'p.id as passage', 'p.wpm', 'p.start_ms', 'p.end_ms');
	const by = new Map<string, any>(items.map((x: any) => [x.id, x]));
	const sessions: SessionHeard[] = given.map((s: any) => ({
		finishedAt: s.finishedAt,
		answers: s.answers.filter((a: any) => by.has(a.id)).map((a: any) => {
			const i = by.get(a.id);
			return { right: a.right, passage: i.passage, wpm: i.wpm, seconds: (i.end_ms - i.start_ms) / 1000 };
		}),
	}));
	const was = reachOf(profile.reach);
	const next = nextReach(sessions, profile.level, was, rules);
	if (next !== was) await db('learner_profile').where('user_id', userId).update({ reach: JSON.stringify(next) });
}
