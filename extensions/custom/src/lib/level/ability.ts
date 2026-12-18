/**
 * How well a learner hears each skill, as an ability θ (Elo / Rasch; web repo docs/system-design.md 3.2-3.3).
 *
 *   P(right) = 1 / (1 + e^-(θ - b))      b = the item's difficulty
 *   θ ← θ + K × (result - P)             K = k0 / (1 + k_decay × n), × k_test in a test
 *   b ← b - k × (result - P)            k shrinks with the item's answers (fit.ts nextB, worked out nightly in itemStats.ts); b_step when fit_item_on = 0
 *   shown to the learner: P(right) on an item of the NEXT level
 *
 * recordAnswers() is the one door every source writes through. Only a NEW place counts: first time this
 * learner meets the item, no slow play, no hint, no answer seen. Meeting it again only updates "heard on".
 * Numbers are data: growth_settings.level_rules.
 */
import { markMiss, settleFix } from './fixes';

type Db = any;

export type LevelRules = {
	k0: number; k_decay: number; k_test: number; b_step: number
	min_n: number; weak_below: number; strong_from: number
	forget_after_days: number; forget_per_week: number; forget_max: number
	bar_full_at: number; bar_cap: number
	seen_days: number; stretch_share: number; 
	gems_stage: number; gems_session: number; gems_test: number; gems_level_up: number
	/** Share (%) of a stage / session / test answered right for its Kim cương to be paid: answering at random pays nothing */
	gems_min_pct: number
	/** extra_price: one more session today; buy_price: a missed session of this week; retake_price: last week's test */
	extra_price: number; buy_price: number; retake_price: number; pass_total: number; pass_skill: number
	/** 1: a skipped weekly test means no new lessons the week after. Off until the pages can offer the bought test */
	lock_skipped_test: number
	/** Trial questions in a weekly test (0-2, do not score): at most this many, and 1 = the time is raised by ceil(T x K / N) seconds for K trials among N scored ones */
	trials_max: number; trial_time_on: number
	/** Weight of a first independent answer in self-practice (Kho, Intensive, Extensive) against the daily session's 1 (trial: 0.5) */
	practice_weight: number
	/** A weekly-test question can come back to the same learner after this many days (they no longer remember it) */
	test_reuse_days: number
	/** Miss causes (lib/level/causes.ts): the week's focus turns to a sound skill after cause_min "did not hear the
	 *  words" misses on cause_days days within cause_window_days; the mix puts it first after cause_mix_min in cause_mix_days */
	cause_min: number; cause_days: number; cause_window_days: number; cause_mix_min: number; cause_mix_days: number
	/** Yesterday's misses (lib/level/fixes.ts): on/off, tries, days kept, at most this many a session of 20 / 25 / 30 minutes */
	fix_on: number; fix_tries: number; fix_expire_days: number; fix_max_20: number; fix_max_25: number; fix_max_30: number
	/** Questions that fit (lib/level/fit.ts): on/off (off = the old 80% own level / 20% one up), the chance of a right
	 *  answer aimed at (easier after two hard sessions, harder after two easy ones), how sharp the aim is, a favourite
	 *  topic's weight, and how many levels under / over the learner's a question may be */
	fit_on: number; fit_target: number; fit_target_easy: number; fit_target_hard: number; fit_width: number; fit_topic_boost: number
	fit_down: number; fit_up: number
	/** Each question's own difficulty: on/off (off = b_step), first step, answers that halve it, answers before it is
	 *  trusted for picking, how far from its level's it may go */
	fit_item_on: number; fit_item_k0: number; fit_item_half: number; fit_item_trust: number; fit_item_cap: number
	/** Speed and length of audio (lib/level/reach.ts): on/off, the right share that opens / closes a step, the answers and
	 *  passages needed, sessions a speed step is held, and the weight of a question over / at the top of an opened step */
	reach_on: number; reach_up: number; reach_down: number; reach_min_answers: number; reach_min_passages: number
	reach_hold_speed: number; reach_over_weight: number; reach_top_boost: number
	/** Whole sentences in the typing stage (lib/level/dictation.ts): on/off (off = gaps only), and the share of the words
	 *  right that moves it a step up / down */
	dictation_on: number; dictation_up: number; dictation_down: number
};
export const DEFAULT_LEVEL_RULES: LevelRules = {
	k0: 0.4, k_decay: 0.05, k_test: 1.5, b_step: 0.02,
	min_n: 8, weak_below: 60, strong_from: 80,
	forget_after_days: 21, forget_per_week: 0.1, forget_max: 0.5,
	bar_full_at: 80, bar_cap: 95,
	seen_days: 30, stretch_share: 0.2, 
	gems_stage: 2, gems_session: 4, gems_test: 30, gems_level_up: 100, gems_min_pct: 50,
	extra_price: 40, buy_price: 40, retake_price: 60, pass_total: 80, pass_skill: 70,
	lock_skipped_test: 0, test_reuse_days: 70, trials_max: 2, trial_time_on: 1, practice_weight: 0.5,
	cause_min: 3, cause_days: 2, cause_window_days: 14, cause_mix_min: 2, cause_mix_days: 7,
	fix_on: 1, fix_tries: 3, fix_expire_days: 14, fix_max_20: 3, fix_max_25: 4, fix_max_30: 5,
	fit_on: 1, fit_target: 0.72, fit_target_easy: 0.8, fit_target_hard: 0.62, fit_width: 0.12, fit_topic_boost: 2, fit_down: 2, fit_up: 1,
	fit_item_on: 1, fit_item_k0: 0.3, fit_item_half: 10, fit_item_trust: 10, fit_item_cap: 1,
	reach_on: 1, reach_up: 0.8, reach_down: 0.6, reach_min_answers: 20, reach_min_passages: 4,
	reach_hold_speed: 3, reach_over_weight: 0.05, reach_top_boost: 1.5,
	dictation_on: 1, dictation_up: 0.85, dictation_down: 0.5,
};
export const levelRulesOf = (raw: unknown): LevelRules => {
	let o: any = raw;
	if (typeof o === 'string') { try { o = JSON.parse(o); } catch { o = null; } }
	const out: any = { ...DEFAULT_LEVEL_RULES };
	if (o && typeof o === 'object') for (const k of Object.keys(out)) if (typeof o[k] === 'number' && Number.isFinite(o[k])) out[k] = o[k];
	return out;
};
export const loadLevelRules = async (db: Db): Promise<LevelRules> => levelRulesOf((await db('growth_settings').first('level_rules'))?.level_rules);

// ── Pure ────────────────────────────────────────────────────────────────

/** Level 1 → -2, level 5 → 0, level 9 → +2 */
export const bOfLevel = (level: number) => (level - 5) * 0.5;
export const chance = (theta: number, b: number) => 1 / (1 + Math.exp(-(theta - b)));
export const kOf = (n: number, test: boolean, r: LevelRules) => (r.k0 / (1 + r.k_decay * n)) * (test ? r.k_test : 1);

/** θ as it is today: a skill left alone for weeks slips a little */
export function fadedTheta(theta: number, lastAt: Date | string | null | undefined, r: LevelRules, now = new Date()) {
	if (!lastAt) return theta;
	const days = (now.getTime() - new Date(lastAt).getTime()) / 86_400_000;
	if (days <= r.forget_after_days) return theta;
	return theta - Math.min(r.forget_max, ((days - r.forget_after_days) / 7) * r.forget_per_week);
}

export function step(theta: number, n: number, b: number, right: boolean, test: boolean, r: LevelRules, weight = 1) {
	const surprise = (right ? 1 : 0) - chance(theta, b);
	return { theta: theta + kOf(n, test, r) * weight * surprise, b: b - r.b_step * surprise };
}

/** The percent a learner reads: the chance of getting an item of the next level right */
export const skillPercent = (theta: number, level: number) => Math.round(chance(theta, bOfLevel(level + 1)) * 100);

export type SkillState = { family: string; theta: number; n: number; percent: number; status: 'unknown' | 'weak' | 'attention' | 'strong' };
export const statusOfSkill = (percent: number, n: number, r: LevelRules): SkillState['status'] =>
	n < r.min_n ? 'unknown' : percent < r.weak_below ? 'weak' : percent < r.strong_from ? 'attention' : 'strong';

/** Towards the next level: the mean of the level's skills, each full at bar_full_at percent; under bar_cap until a test is passed */
export function barOf(percents: number[], r: LevelRules) {
	if (!percents.length) return 0;
	const mean = percents.reduce((s, p) => s + Math.min(1, p / r.bar_full_at), 0) / percents.length;
	return Math.min(r.bar_cap, Math.round(mean * 100));
}

// ── Database ────────────────────────────────────────────────────────────

/** Every skill of the learner as it is today, for the families asked (a family never practised starts at the level's own difficulty) */
export async function skillsOf(db: Db, userId: string, level: number, families: string[], r?: LevelRules): Promise<SkillState[]> {
	const rules = r ?? (await loadLevelRules(db));
	const rows = families.length ? await db('learner_skill').where('user_id', userId).whereIn('family', families) : [];
	const by = new Map<string, any>(rows.map((x: any) => [x.family, x]));
	return families.map((family) => {
		const row = by.get(family);
		const theta = row ? fadedTheta(Number(row.theta), row.last_at, rules) : bOfLevel(level);
		const n = Number(row?.n) || 0;
		const percent = skillPercent(theta, level);
		return { family, theta, n, percent, status: statusOfSkill(percent, n, rules) };
	});
}

export const familiesOfLevel = async (db: Db, level: number): Promise<string[]> =>
	(await db('level_skills').where('level', level).orderBy('sort').select('family')).map((x: any) => x.family);

export async function updateBar(db: Db, userId: string, rules?: LevelRules): Promise<number | null> {
	const p = await db('learner_profile').where('user_id', userId).first('level');
	if (!p?.level) return null;
	const r = rules ?? (await loadLevelRules(db));
	const skills = await skillsOf(db, userId, p.level, await familiesOfLevel(db, p.level), r);
	const bar = barOf(skills.map((s) => s.percent), r);
	await db('learner_profile').where('user_id', userId).update({ bar, updated_at: db.fn.now() });
	return bar;
}

export type Answer = {
	/** A place of the shared index (learn_items): its family and difficulty are read from there */
	item?: { source: 'el_question' | 'il_gist' | 'il_trap' | 'clip' | 'test_question'; sourceId: string; key?: string }
	/** For a place that is not in the index (the entry test) */
	family?: string | null
	level?: number | null
	right: boolean
	/** Slow play, a hint, a second try, a review: heard, but not counted */
	assisted?: boolean
	/** A stand-in for yesterday's miss (lib/level/fixes.ts): the missed question's id. Its own miss is not a new one to fix */
	fixes?: string
};

/** The one writing of results into the learner's skills. Returns how many places counted. */
/** A skill's percent before and after one call of recordAnswers (only the ones that changed), for "Nối âm 62% → 65%" */
export type SkillMove = { family: string; before: number; after: number };

export async function recordAnswers(db: Db, userId: string, answers: Answer[], opts: { test?: boolean; practice?: boolean } = {}): Promise<{ counted: number; seen: number; moves: SkillMove[] }> {
	if (!userId || !answers.length) return { counted: 0, seen: 0, moves: [] };
	const run = async (trx: Db) => {
		// one writer per learner, so two lessons finishing together do not lose a place
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`ability:${userId}`]);
		const rules = await loadLevelRules(trx);
		let counted = 0;
		let seen = 0;
		/** each family's theta before the first answer of this call, and after the last */
		const thetas = new Map<string, { from: number; to: number }>();
		for (const a of answers) {
			let item: any = null;
			if (a.item) {
				item = await trx('learn_items').where({ source: a.item.source, source_id: a.item.sourceId, source_key: a.item.key ?? '' }).first('id', 'passage_id', 'family', 'b', 'state', 'level', 'uses');
				if (!item) continue; // not indexed yet (just written), or a skill with no family
			}
			let fresh = true;
			if (item) {
				// Met is not counted: only the first independent answer counts (under this learner's lock), and whichever
				// source it comes from sets the weight once. A later answer from another source adds nothing, no top-up.
				const counted = !!(await trx('learn_item_seen').where({ user_id: userId, item_id: item.id }).first('counted_at'))?.counted_at;
				fresh = !counted && !a.assisted;
				await trx.raw(`
					INSERT INTO learn_item_seen (user_id, item_id, passage_id, last_right, in_test, counted_at) VALUES (?, ?, ?, ?, ?, CASE WHEN ? THEN now() END)
					ON CONFLICT (user_id, item_id) DO UPDATE SET seen_at = now(), times = learn_item_seen.times + 1,
						last_right = EXCLUDED.last_right, in_test = learn_item_seen.in_test OR EXCLUDED.in_test,
						counted_at = COALESCE(learn_item_seen.counted_at, EXCLUDED.counted_at)`, [userId, item.id, item.passage_id, a.right, !!opts.test, fresh]);
				seen++;
			}
			const family: string | null = item?.family ?? a.family ?? null;
			if (!fresh || a.assisted || !family || family === 'M2') continue;
			const row = await trx('learner_skill').where({ user_id: userId, family }).first();
			// a skill met for the first time starts at the learner's own level
			const own = (await trx('learner_profile').where('user_id', userId).first('level'))?.level ?? a.level ?? 5;
			const theta = row ? fadedTheta(Number(row.theta), row.last_at, rules) : bOfLevel(own);
			const n = Number(row?.n) || 0;
			const b = item ? Number(item.b) : bOfLevel(a.level ?? own);
			const next = step(theta, n, b, a.right, !!opts.test, rules, opts.practice ? rules.practice_weight : 1);
			thetas.set(family, { from: thetas.get(family)?.from ?? theta, to: next.theta });
			await trx.raw(`
				INSERT INTO learner_skill (user_id, family, theta, n) VALUES (?, ?, ?, 1)
				ON CONFLICT (user_id, family) DO UPDATE SET theta = EXCLUDED.theta, n = learner_skill.n + 1, last_at = now()`, [userId, family, next.theta]);
			if (item) {
				// The question's own numbers (uses, correct, difficulty) are shared by every learner: only noted here,
				// worked out once a night (itemStats.ts), so learners handing in together never wait on each other
				await trx('learn_answer_log').insert({ item_id: item.id, theta, is_right: a.right });
				// yesterday's misses: a first miss is one to fix; a stand-in settles the miss it stands in for
				if (a.fixes) await settleFix(trx, userId, a.fixes, a.right);
				else if (!a.right) await markMiss(trx, userId, item.id, family, rules);
			}
			counted++;
		}
		if (counted) {
			await trx.raw('INSERT INTO learner_profile (user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING', [userId]);
			await updateBar(trx, userId, rules);
		}
		// Percents are read against the learner's own level (a learner with no level yet: none to show)
		const level = Number((await trx('learner_profile').where('user_id', userId).first('level'))?.level) || 0;
		const moves = level ? [...thetas.entries()].map(([family, t]) => ({ family, before: skillPercent(t.from, level), after: skillPercent(t.to, level) })).filter((m) => m.before !== m.after) : [];
		return { counted, seen, moves };
	};
	return typeof db.commit === 'function' ? run(db) : db.transaction(run);
}
