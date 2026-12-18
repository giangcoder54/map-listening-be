/**
 * The learner's listening profile: every feature writes what it saw as evidence (profile_evidence, append only)
 * and applyEvidence() folds it into learner_profile in the SAME transaction (docs/diagnostic-plan.md, design 6.x).
 * Pure rules live in diagScore.ts; this file is only the database around them.
 *
 *   one writing per (source, ref): a lesson finished twice, a request sent twice, writes once
 *   one row lock per learner (learner_profile FOR UPDATE), so two lessons finishing together do not lose a place
 */
import { DEFAULT_RULES, climb, contexts, rulesOf, updateGroups, pctOfGroup, type Evidence, type Groups, type Rules } from './diag/diagScore';
import type { Answer } from './level/ability';
import { ilVersionOf } from './ilAttemptContent';

type Db = any;

export const loadRules = async (db: Db): Promise<Rules> => rulesOf((await db('growth_settings').first('diag_rules'))?.diag_rules ?? DEFAULT_RULES);

/** The writing, inside the caller's transaction (pass trx) or alone (pass database) */
export async function applyEvidence(db: Db, userId: string, source: string, ref: string, list: Evidence[], opts: { setLevel?: number | null; firstForm?: string | null } = {}) {
	if (!userId || (!list.length && opts.setLevel == null)) return { written: false, levelUp: false };
	const run = async (trx: Db) => {
		await trx.raw(`INSERT INTO learner_profile (user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING`, [userId]);
		const p = await trx('learner_profile').where('user_id', userId).forUpdate().first();
		if (await trx('profile_evidence').where({ source, ref_id: ref, user_id: userId }).first()) return { written: false, levelUp: false };
		const rules = await loadRules(trx);
		let level: number | null = opts.setLevel ?? p.level ?? null;
		if (list.length) {
			await trx.batchInsert('profile_evidence', list.map((e) => ({
				user_id: userId, source, ref_id: ref, group_code: e.group, family_code: e.family, value: e.value,
				learner_level: level, item_level: e.itemLevel ?? null, wpm: e.wpm ?? null, accent: e.accent ?? null,
			})), 200);
		}
		const groups = updateGroups((p.groups || {}) as Groups, list, ref, rules, opts.setLevel != null ? null : level);
		const cl = opts.setLevel != null ? { climb: { last: [], refs: [] }, up: false } : climb(p.climb, list, ref, level, rules);
		// Practice never moves the level: only the weekly test does (lib/level/levelTest.ts)
		const levelUp = false;
		// contexts from the latest places that carry a speed or an accent
		const recent = await trx('profile_evidence').where('user_id', userId).where((b: any) => b.whereNotNull('wpm').orWhereNotNull('accent'))
			.orderBy('id', 'desc').limit(200).select('value', 'wpm', 'accent');
		const ctx = contexts(recent, rules);
		const merged: any = { ...groups, FAST: ctx.FAST, ACCENT: ctx.ACCENT };
		// main and second error: weakest root first, in the order VOCAB → DECODE → MEANING
		const prio: Record<string, number> = {};
		for (const g of await trx('diag_groups').whereNull('parent').select('code', 'priority')) prio[g.code] = g.priority;
		// VOCAB is only ever the test's verdict (kept until the next test): practice sees the words not known, never the known
		// ones, so its percent from lessons would fall to 0 whatever the learner knows
		const weak = ['DECODE', 'MEANING'].filter((k) => (groups[k]?.tier ?? 'unknown') === 'weak').sort((a, b) => (prio[a] ?? 9) - (prio[b] ?? 9));
		if (p.primary_group === 'VOCAB') weak.unshift('VOCAB');
		let family: string | null = null;
		if (!weak.length && ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'].some((f) => groups[f]?.tier === 'weak')) weak.push('DECODE');
		if (weak[0] === 'DECODE') {
			const fams = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'].filter((f) => groups[f] && groups[f]!.tier === 'weak');
			family = fams.sort((a, b) => (pctOfGroup(groups[a]) ?? 100) - (pctOfGroup(groups[b]) ?? 100))[0] ?? null;
		} else if (weak[0] === 'VOCAB') family = 'V1';
		await trx('learner_profile').where('user_id', userId).update({
			level, level_at: level !== p.level ? trx.fn.now() : p.level_at, groups: JSON.stringify(merged), climb: JSON.stringify(cl.climb),
			primary_group: weak[0] ?? null, primary_family: family, secondary_group: weak[1] ?? null,
			first_form: p.first_form ?? opts.firstForm ?? null, updated_at: trx.fn.now(),
		});
		return { written: true, levelUp };
	};
	// A caller that is already in a transaction passes it (it has .commit); otherwise open one
	return typeof db.commit === 'function' ? run(db) : db.transaction(run);
}

type Miss = { word: string; label: string; skill?: any; real?: string };
type Trap = { text: string; kind: string; skill?: string };

/**
 * Intensive: one finished passage → places. A missed word with a counted label (diag_label_map) is a miss for that label's
 * group; a trap the learner heard right is a place right for its skill's family. Sentences hear-able only: vocab misses
 * count as VOCAB, spelling / overload / imagine are not listening misses and stay out.
 */
export async function intensiveEvidence(db: Db, attemptId: string, lessonId: string): Promise<Evidence[]> {
	// An attempt with a pinned version is credited by the passage it was given (traps, speed, accent), not by the live one;
	// a sentence edited or removed since changes nothing. Older attempts have no version and read the live rows
	const pinned = await ilVersionOf(db, attemptId);
	const lesson = pinned?.lesson ?? await db('il_lessons').where('id', lessonId).first('accent', 'level9', 'level');
	const map = new Map<string, any>((await db('diag_label_map').select()).map((m: any) => [m.label, m]));
	const skillFam = new Map<string, any>((await db('listening_skills').whereNotNull('diag_group').select('slug', 'diag_group', 'diag_family')).map((s: any) => [s.slug, s]));
	const results = await db('il_results as r').leftJoin('il_sentences as s', 's.id', 'r.sentence_id')
		.where({ 'r.attempt_id': attemptId, 'r.round': 1 }).select('r.sentence_id', 's.traps', 's.wpm', 's.accent', 'r.labels');
	const given = new Map((pinned?.sentences ?? []).map((s) => [s.id, s]));
	const rows = results.map((r: any) => {
		const p = given.get(r.sentence_id);
		return p ? { ...r, traps: p.traps, wpm: p.wpm !== undefined ? p.wpm : r.wpm, accent: p.accent !== undefined ? p.accent : r.accent } : r;
	}).filter((r: any) => r.traps);
	const level = lesson?.level9 ?? null;
	const out: Evidence[] = [];
	const base = (g: string, f: string | null, value: 0 | 1, wpm: number | null, accent: string | null): Evidence => ({ group: g, family: f, value, itemLevel: level, wpm, accent });
	for (const r of rows) {
		const misses: Miss[] = r.labels || [];
		const accent = r.accent || lesson?.accent || null;
		const wpm = r.wpm ?? null;
		const lost = new Set(misses.map((m) => String(m.word).toLowerCase()));
		for (const m of misses) {
			const rule = map.get(m.label);
			if (!rule || !rule.counted || !rule.group_code) continue;
			const slug = typeof m.skill === 'string' ? m.skill : m.skill?.slug;
			const fam = (slug && skillFam.get(slug)?.diag_family) || rule.family_code;
			out.push(base(rule.group_code, rule.group_code === 'DECODE' ? fam : rule.family_code, 0, wpm, accent));
		}
		for (const t of (r.traps || []) as Trap[]) {
			const s = t.skill ? skillFam.get(t.skill) : null;
			if (!s?.diag_family || s.diag_group !== 'DECODE') continue;
			const words = String(t.text).toLowerCase().split(/\W+/).filter(Boolean);
			if (!words.some((w) => lost.has(w))) out.push(base('DECODE', s.diag_family, 1, wpm, accent));
		}
	}
	return out;
}

/**
 * Intensive for the level system (lib/level/ability.ts): the gist question, and each trap of the first round as a place of
 * the shared index. A trap is heard when none of its words was missed; a trap with a word the learner did not know
 * says nothing about the ear and is left out.
 */
export async function intensiveAnswers(db: Db, attemptId: string, lessonId: string): Promise<Answer[]> {
	const attempt = await db('il_attempts').where('id', attemptId).first('gist_right');
	const map = new Map<string, any>((await db('diag_label_map').select()).map((m: any) => [m.label, m]));
	const pinned = await ilVersionOf(db, attemptId);
	const given = new Map((pinned?.sentences ?? []).map((s) => [s.id, s]));
	const rows = (await db('il_results as r').leftJoin('il_sentences as s', 's.id', 'r.sentence_id')
		.where({ 'r.attempt_id': attemptId, 'r.round': 1 }).select('r.sentence_id', 's.traps', 'r.labels'))
		.map((r: any) => (given.has(r.sentence_id) ? { ...r, traps: given.get(r.sentence_id)!.traps } : r)).filter((r: any) => r.traps);
	const out: Answer[] = [];
	if (attempt?.gist_right != null) out.push({ item: { source: 'il_gist', sourceId: lessonId }, right: !!attempt.gist_right });
	for (const r of rows) {
		const missed = new Set<string>();
		const unknown = new Set<string>();
		for (const m of (r.labels || []) as Miss[]) {
			const rule = map.get(m.label);
			if (!rule?.counted) continue;
			(rule.group_code === 'VOCAB' ? unknown : missed).add(String(m.word).toLowerCase());
		}
		for (const t of (r.traps || []) as Trap[]) {
			const key = String(t.text || '').trim().toLowerCase();
			const words = key.split(/\W+/).filter(Boolean);
			if (!words.length || words.some((w) => unknown.has(w))) continue;
			out.push({ item: { source: 'il_trap', sourceId: r.sentence_id, key }, right: !words.some((w) => missed.has(w)) });
		}
	}
	return out;
}
