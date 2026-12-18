/**
 * Diagnostic scoring, pure (no database, no imports): the SAME file runs on the server (lib/diag/diagScore.ts) and in the
 * browser (web repo src/core/diagScore/index.ts, copied by scripts/sync-diag-score.mjs, like ilGrade). The browser uses it to
 * know which question needs a follow-up and when to stop early; the server grades again on submit and never trusts it.
 *
 * Rules are data: thresholds come in as `Rules` (growth_settings.diag_rules), groups and families are codes
 * (diag_groups). Nothing about a language or a screen lives here. docs/diagnostic-plan.md section A.
 */
import { typedRight, typedWhole, sameAsOption } from './diagTyped'


export type Rules = {
	window: number; min_n: number; weak_below: number; strong_from: number; lift_n: number; lift_lessons: number
	level_up_n: number; level_up_lessons: number; level_up_pct: number
	fast_wpm: number; slow_wpm: number; context_gap: number; context_min_n: number
	retest_days: number; early_stop_wrong: number; slow_listens_max: number
}
export const DEFAULT_RULES: Rules = {
	window: 20, min_n: 10, weak_below: 60, strong_from: 80, lift_n: 10, lift_lessons: 3,
	level_up_n: 30, level_up_lessons: 5, level_up_pct: 80, fast_wpm: 180, slow_wpm: 150, context_gap: 15, context_min_n: 8,
	retest_days: 30, early_stop_wrong: 2, slow_listens_max: 4,
}
export const rulesOf = (raw: unknown): Rules => {
	let o: any = raw
	if (typeof o === 'string') { try { o = JSON.parse(o) } catch { o = null } }
	const out: any = { ...DEFAULT_RULES }
	if (o && typeof o === 'object') for (const k of Object.keys(DEFAULT_RULES)) if (typeof o[k] === 'number' && Number.isFinite(o[k])) out[k] = o[k]
	return out as Rules
}

/** One listening place that counts: right or wrong, for a group (and family) */
export type Evidence = {
	group: string; family: string | null; value: 0 | 1
	itemLevel?: number | null; wpm?: number | null; accent?: string | null
}

export type Option = { id: string; is_right: boolean; text?: string; cause_group?: string | null; cause_family?: string | null }
export type Item = {
	id: string; part: string; group: string | null; family: string | null; level: number; weight: number
	wpm?: number | null; accent?: string | null; options: Option[]
	/** 'type': the learner types the phrase (no options shown); 'full': the whole sentence; 'choice': picks one (default) */
	mode?: 'choice' | 'type' | 'full'; target?: string; sentence?: string
	/** Difficulty of the sentence on the learner's 1-9 scale (the lesson's level9); `level` above is only the weight class */
	level9?: number | null
}
export type Question = { id: string; half: 1 | 2; right_index: number }
export type AnswerIn = {
	item_id: string
	/** null = "Không nghe ra" */
	option_id: string | null
	listens?: number
	/** After hearing it slowly: the option picked again (null = none / "still no") */
	slow_option_id?: string | null
	asked_slow?: boolean
	/** Words (or phrases, with a space) the learner said they did not know */
	unknown_words?: string[]
	/** What was typed (mode 'type'), at real speed and after the slow listen */
	typed?: string | null
	slow_typed?: string | null
}
export type PassageIn = { question_id: string; choice: number | null; read_choice?: number | null }

const ANCHOR = 'anchor'
const isMeaningPart = (p: string) => p === 'meaning'

/** The follow-up a wrong answer needs: hear slowly first, then name the words not known */
export const needsFollowUp = (item: Item, optionId: string | null) => {
	const right = item.options.find((o) => o.is_right)
	return !right || optionId !== right.id
}

export type Graded = {
	item_id: string
	right: boolean            // right at the first listen, real speed
	final_right: boolean      // right at the first listen or after hearing it slowly (anchors decide the early stop on this)
	evidence: Evidence[]
	cause: { group: string | null; family: string | null } | null
	/** what it adds to the percent, 0 to 1: a whole sentence counts by its words */
	share: number
}

/** One question: the evidence it gives. Right first → 1. Wrong → what kind of miss (VOCAB, or DECODE with the family of the wrong option picked). */
export function gradeItem(item: Item, a: AnswerIn): Graded {
	const right = item.options.find((o) => o.is_right)
	const typedMode = item.mode === 'type'
	const whole = item.mode === 'full' ? typedWhole(item.sentence || '', item.target || '', a.typed) : null
	const refs = [item.target || '', right?.text || '']
	const first = whole ? whole.right : typedMode ? typedRight(refs, a.typed) : !!right && a.option_id === right.id
	const slowRight = !first && (whole ? typedWhole(item.sentence || '', item.target || '', a.slow_typed).right : typedMode ? typedRight(refs, a.slow_typed) : !!a.slow_option_id && a.slow_option_id === right?.id)
	const group = item.part === 'accent' ? 'DECODE' : item.group
	const ev = (g: string, f: string | null, value: 0 | 1): Evidence => ({ group: g, family: f, value, itemLevel: item.level9 ?? null, wpm: item.wpm ?? null, accent: item.accent ?? null })
	const out: Evidence[] = []
	let cause: Graded['cause'] = null
	if (item.part !== ANCHOR && group) {
		if (first) out.push(ev(group, item.family, 1))
		else {
			const unknown = (a.unknown_words || []).filter((w) => w.trim())
			if (unknown.length) {
				out.push(ev('VOCAB', unknown.some((w) => /\s/.test(w.trim())) ? 'V2' : 'V1', 0))
				cause = { group: 'VOCAB', family: unknown.some((w) => /\s/.test(w.trim())) ? 'V2' : 'V1' }
			} else {
				// the wrong option picked says which rule it fell for; heard right at 0.75 = still a miss at real speed
				const picked = typedMode ? item.options.find((o) => !o.is_right && sameAsOption(a.typed, o.text || '')) : item.options.find((o) => o.id === a.option_id)
				const fam = picked?.cause_family || item.family
				const g = picked?.cause_group === 'ACCENT' ? 'DECODE' : picked?.cause_group || group
				out.push(ev(g, g === 'DECODE' ? fam : picked?.cause_family || item.family, 0))
				cause = { group: g, family: g === 'DECODE' ? fam : picked?.cause_family || item.family }
			}
		}
	}
	return { item_id: item.id, right: first, final_right: first || slowRight, evidence: out, cause, share: whole ? whole.share : first ? 1 : 0 }
}

export type GroupResult = { n: number; right: number; pct: number | null; status: Status; estimate: boolean }
export type Status = 'strong' | 'attention' | 'weak' | 'unknown'

export const statusOf = (pct: number | null, n: number, r: Rules, minN = r.min_n): Status => {
	if (pct == null || n < minN) return 'unknown'
	return pct < r.weak_below ? 'weak' : pct < r.strong_from ? 'attention' : 'strong'
}
const pctOf = (right: number, n: number) => (n ? Math.round((right / n) * 100) : null)

/** The test's own thresholds: a group needs 3 questions to be named at all, and is an estimate under min_n */
export const TEST_MIN_N = 3

export type TestResult = {
	stopped_early: boolean
	level: number
	percent: number
	read_ok: boolean | null
	groups: Record<string, GroupResult>
	primary: { group: string; family: string | null } | null
	secondary: string | null
	track: 'normal' | 'foundation'
	missed: string[]          // item ids the learner got wrong (for the result's one example; never shown to replay)
	evidence: Evidence[]
}

export type Form = { code: string; level_bands: { min: number; level: number }[] }
export type Priorities = Record<string, number>
const FAMILY_ORDER = ['D1', 'D2', 'D3', 'D4', 'D5']

export const levelOfPercent = (bands: { min: number; level: number }[], percent: number) =>
	[...bands].sort((a, b) => b.min - a.min).find((b) => percent >= b.min)?.level ?? 1

/** The wrong-answer count of the anchors that decides an early stop: wrong even after hearing it slowly */
export const anchorWrong = (items: Item[], answers: AnswerIn[]) => {
	const by = new Map(answers.map((a) => [a.item_id, a]))
	return items.filter((i) => i.part === ANCHOR).filter((i) => {
		const a = by.get(i.id)
		return a && !gradeItem(i, a).final_right
	}).length
}

export function gradeTest(form: Form, items: Item[], questions: Question[], answers: AnswerIn[], passage: PassageIn[], priorities: Priorities, r: Rules): TestResult {
	const by = new Map(answers.map((a) => [a.item_id, a]))
	const evidence: Evidence[] = []
	const missed: string[] = []
	let got = 0
	let total = 0
	const stopped = anchorWrong(items, answers) >= r.early_stop_wrong && form.code !== 'N'
	const asked = items.filter((i) => by.has(i.id))
	for (const item of asked) {
		const g = gradeItem(item, by.get(item.id)!)
		total += item.weight
		got += item.weight * g.share
		if (!g.right) missed.push(item.id)
		evidence.push(...g.evidence)
	}
	// The long passage: one point each, MEANING. Read-then-answer-again decides M1 (heard badly) or M2 (cannot parse: not a listening miss)
	let readOk: boolean | null = null
	if (!stopped) {
		for (const p of passage) {
			const q = questions.find((x) => x.id === p.question_id)
			if (!q) continue
			total += 1
			const right = p.choice != null && p.choice === q.right_index
			if (right) { got += 1; evidence.push({ group: 'MEANING', family: 'M1', value: 1 }); continue }
			if (p.read_choice != null) {
				const ok = p.read_choice === q.right_index
				readOk = readOk === false ? false : ok
				evidence.push({ group: 'MEANING', family: ok ? 'M1' : 'M2', value: 0 })
			} else evidence.push({ group: 'MEANING', family: 'M1', value: 0 })
		}
	}
	const percent = total ? Math.round((got / total) * 100) : 0
	const level = stopped ? 1 : levelOfPercent(form.level_bands, percent)

	const groups: Record<string, GroupResult> = {}
	const add = (key: string, value: number) => {
		const g = (groups[key] ||= { n: 0, right: 0, pct: null, status: 'unknown', estimate: true })
		g.n++; g.right += value
	}
	for (const e of evidence) {
		// a sentence-structure miss (M2) is not a listening miss: it stays out of MEANING's percent
		if (e.family === 'M2') { add('M2', e.value); continue }
		add(e.group, e.value)
		if (e.family) add(e.family, e.value)
	}
	for (const g of Object.values(groups)) {
		g.pct = pctOf(g.right, g.n)
		g.status = statusOf(g.pct, g.n, r, TEST_MIN_N)
		g.estimate = g.n < r.min_n
	}

	// Main error: the first weak group in priority order with enough questions; DECODE → its weakest family
	const roots = ['VOCAB', 'DECODE', 'MEANING'].sort((a, b) => (priorities[a] ?? 9) - (priorities[b] ?? 9))
	const weak = roots.filter((k) => groups[k]?.status === 'weak')
	// No weak root but one family clearly weak (3+ places): the fix is still to start there
	if (!weak.length) {
		const fam = FAMILY_ORDER.filter((f) => groups[f]?.status === 'weak').sort((a, b) => (groups[a]!.pct ?? 100) - (groups[b]!.pct ?? 100))[0]
		if (fam) weak.push('DECODE')
	}
	let primary: TestResult['primary'] = null
	if (!stopped && weak.length) {
		const g = weak[0]!
		let family: string | null = null
		if (g === 'DECODE') {
			const fams = FAMILY_ORDER.filter((f) => groups[f] && (groups[f]!.n - groups[f]!.right) > 0 && (groups.DECODE?.status === 'weak' || groups[f]!.status === 'weak'))
			family = fams.sort((a, b) => ((groups[b]!.n - groups[b]!.right) - (groups[a]!.n - groups[a]!.right)) || FAMILY_ORDER.indexOf(a) - FAMILY_ORDER.indexOf(b))[0] ?? null
		} else family = g === 'VOCAB' ? 'V1' : 'M1'
		primary = { group: g, family }
	}
	return { stopped_early: stopped, level, percent, read_ok: readOk, groups, primary, secondary: weak[1] ?? null, track: stopped || level <= 1 ? 'foundation' : 'normal', missed, evidence }
}

// ── The profile: a window of the latest places per group, tiers, contexts, level climbing ───────────────────────

export type GroupState = {
	/** the latest `window` places, 1 right / 0 wrong */
	last: number[]
	n: number
	/** how many different lessons / attempts gave a place since the tier last changed */
	refs: string[]
	tier: Status
}
export type Groups = Record<string, GroupState>
export type Climb = { last: number[]; refs: string[] }

/** What a place is worth against the learner's level (design 9.10): too easy counts only wrong, far above counts only right */
export function counts(e: Evidence, learnerLevel: number | null): boolean {
	if (e.itemLevel == null || learnerLevel == null) return true
	if (e.itemLevel <= learnerLevel - 2) return e.value === 0
	if (e.itemLevel >= learnerLevel + 3) return e.value === 1
	return true
}

const tierRank: Record<Status, number> = { unknown: 0, weak: 1, attention: 2, strong: 3 }

/** Put one writing (all places of one lesson or attempt) into the groups. A tier only goes UP after lift_n places from lift_lessons different lessons */
export function updateGroups(groups: Groups, list: Evidence[], ref: string, r: Rules, learnerLevel: number | null): Groups {
	const next: Groups = JSON.parse(JSON.stringify(groups || {}))
	for (const e of list) {
		if (!counts(e, learnerLevel) || e.family === 'M2') continue
		for (const key of [e.group, e.family].filter(Boolean) as string[]) {
			const s = (next[key] ||= { last: [], n: 0, refs: [], tier: 'unknown' })
			s.last.push(e.value)
			if (s.last.length > r.window) s.last.shift()
			s.n++
			if (!s.refs.includes(ref)) s.refs.push(ref)
		}
	}
	for (const [key, s] of Object.entries(next)) {
		// FAST / ACCENT live in the same json but are conditions, not windows of places
		if (!Array.isArray(s.last)) { delete next[key]; continue }
		const pct = pctOf(s.last.reduce((a, b) => a + b, 0), s.last.length)
		const want = statusOf(pct, s.last.length, r)
		if (tierRank[want] > tierRank[s.tier]) {
			// going up: enough places from enough lessons since the last change (the first reading, from unknown, is free)
			if (s.tier === 'unknown' || (s.last.length >= r.lift_n && s.refs.length >= r.lift_lessons)) { s.tier = want; s.refs = [] }
		} else if (want === 'unknown') { /* keep the tier */ }
		else if (tierRank[want] < tierRank[s.tier]) s.tier = want // a tier shows what the latest places say: only going UP is held back
	}
	return next
}

export const pctOfGroup = (s: GroupState | undefined) => (s ? pctOf(s.last.reduce((a, b) => a + b, 0), s.last.length) : null)

/** FAST and ACCENT: not errors but conditions. The gap between easy and hard situations of the same difficulty, in points */
export type Context = { pct: number | null; base: number | null; gap: number | null; n: number; status: 'weak' | 'ok' | 'unknown' }
export function contexts(rows: { value: number; wpm: number | null; accent: string | null }[], r: Rules): { FAST: Context; ACCENT: Context } {
	const share = (xs: { value: number }[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b.value, 0) / xs.length) * 100) : null)
	const make = (hard: typeof rows, easy: typeof rows): Context => {
		if (hard.length < r.context_min_n || easy.length < r.context_min_n) return { pct: share(hard), base: share(easy), gap: null, n: hard.length, status: 'unknown' }
		const pct = share(hard)!
		const base = share(easy)!
		return { pct, base, gap: base - pct, n: hard.length, status: base - pct >= r.context_gap ? 'weak' : 'ok' }
	}
	return {
		FAST: make(rows.filter((x) => x.wpm != null && x.wpm >= r.fast_wpm), rows.filter((x) => x.wpm != null && x.wpm <= r.slow_wpm)),
		ACCENT: make(rows.filter((x) => x.accent && x.accent !== 'us'), rows.filter((x) => !x.accent || x.accent === 'us')),
	}
}

/** The level goes up one step when the latest level_up_n places above the level, from level_up_lessons lessons, are level_up_pct right */
export function climb(c: Climb | undefined, list: Evidence[], ref: string, level: number | null, r: Rules): { climb: Climb; up: boolean } {
	const next: Climb = { last: [...(c?.last || [])], refs: [...(c?.refs || [])] }
	if (level == null) return { climb: next, up: false }
	for (const e of list) {
		if (e.itemLevel == null || e.itemLevel <= level) continue
		// a place at a harder level counts for the climb, right or wrong (far above: only the right ones, see counts())
		if (!counts(e, level)) continue
		next.last.push(e.value)
		if (next.last.length > r.level_up_n) next.last.shift()
		if (!next.refs.includes(ref)) next.refs.push(ref)
	}
	const rightPct = next.last.length ? (next.last.reduce((a, b) => a + b, 0) / next.last.length) * 100 : 0
	const up = level < 9 && next.last.length >= r.level_up_n && next.refs.length >= r.level_up_lessons && rightPct >= r.level_up_pct
	return up ? { climb: { last: [], refs: [] }, up: true } : { climb: next, up: false }
}
