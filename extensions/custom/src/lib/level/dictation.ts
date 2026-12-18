/**
 * The typing stage (format F1, "Nghe và điền từ"): it starts with gaps and grows into whole sentences, then 2-3
 * sentences in a row (web docs/chep-cau-va-test-nghe-spec.md).
 *
 *   step 0 (levels 1-3)  gaps only          3 (6)    whole sentences only
 *        1 (4)           half and half      4 (7)    whole sentences and one run
 *        2 (5)           one gap in four    5 (8-9)  runs only
 *
 * Learners move one step at most from their level's: up after 85% of the words right in the last typing stage, down
 * under 50%. A lesson without enough sentences for a step gives the step under it.
 *
 * A whole sentence is no new question of the index: it asks several of its traps (learn_items il_trap) at once, as an
 * Intensive lesson does. The stage holds one of them (the lead) and `whole` says what is typed. Each trap counts for its
 * own skill, once; a small word missed outside a trap is shown and moves nothing (LH02, LH04).
 * Only sentences a person approved are typed whole (il_sentences.dictate_alone / dictate_run).
 */
import { diffWords, isRight, tokens, type WordResult } from '../ilGrade';
import { plainTr, subsOfLines } from '../lines';
import type { LevelRules } from './ability';
import { bForChoice, pOf, weightOf } from './fit';
import type { Question } from './levelQuestions';

type Db = any;
type Rules = LevelRules;

export const TOP_STEP = 5;
export const stepOfLevel = (level: number) => (level <= 3 ? 0 : level === 4 ? 1 : level === 5 ? 2 : level === 6 ? 3 : level === 7 ? 4 : 5);

/** What a stage of n holds at a step. A run takes the time of two sentences */
export function mixOf(step: number, n: number): { gaps: number; wholes: number; runs: number } {
	if (step <= 0) return { gaps: n, wholes: 0, runs: 0 };
	if (step >= 5) return { gaps: 0, wholes: 0, runs: Math.max(1, Math.floor(n / 2)) };
	if (step === 4) { const runs = Math.max(1, Math.floor(n / 4)); return { gaps: 0, wholes: n - 2 * runs, runs }; }
	const gaps = step === 1 ? Math.ceil(n / 2) : step === 2 ? Math.max(1, Math.floor(n / 4)) : 0;
	return { gaps, wholes: n - gaps, runs: 0 };
}

/** The step after a typing stage done at `was` with this share of the words right, never more than one from the level's own */
export function nextStep(level: number, was: number | null, share: number | null, r: Pick<Rules, 'dictation_up' | 'dictation_down'>): number {
	const own = stepOfLevel(level);
	if (was == null || share == null) return own;
	const next = share >= r.dictation_up ? was + 1 : share < r.dictation_down ? was - 1 : was;
	return Math.min(TOP_STEP, own + 1, Math.max(0, own - 1, next));
}

/** What the learner got of an answer: the share of the words of a whole sentence, else right or wrong */
export const creditOf = (a: { right: boolean; share?: number }) => a.share ?? (a.right ? 1 : 0);

export async function dictationStep(db: Db, userId: string, level: number, r: Rules): Promise<number> {
	if (!r.dictation_on) return 0;
	const row = await db('plan_sessions').where({ user_id: userId, status: 'finished' })
		.whereRaw(`EXISTS (SELECT 1 FROM jsonb_array_elements(stages) st WHERE st->>'format' = 'F1' AND jsonb_exists(st, 'step'))`)
		.orderBy('finished_at', 'desc').first('stages');
	const stage = (row?.stages || []).find((s: any) => s.format === 'F1' && s.step != null);
	const answers = Object.values(stage?.answers || {}) as { right: boolean; share?: number }[];
	return nextStep(level, stage ? Number(stage.step) : null, answers.length ? answers.reduce((n, a) => n + creditOf(a), 0) / answers.length : null, r);
}

/** What is typed whole, by the question that stands for it: its sentences and the traps it asks */
export type Whole = { sentences: string[]; items: string[] };
export type Place = { id: string; n: number; start: number; end: number; alone: boolean; run: number; items: { id: string; score: number }[] };
export type Chosen = { lead: string; start: number; end: number; whole?: Whole };

/**
 * One lesson's questions for a step, in the order they are said, or null when it has not enough. A sentence is used
 * once, so an answer never gives the next one away. Gaps take the earliest sentences: the stage starts easy.
 */
export function chooseFrom(places: Place[], want: { gaps: number; wholes: number; runs: number }, rand: () => number = Math.random): Chosen[] | null {
	const list = [...places].sort((a, b) => a.n - b.n);
	const byN = new Map(list.map((p) => [p.n, p]));
	const used = new Set<number>();
	const best = (ps: Place[]) => ps.flatMap((p) => p.items).sort((a, b) => b.score - a.score)[0];
	const shuffled = <T>(xs: T[]) => xs.map((x) => ({ x, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.x);
	const out: Chosen[] = [];
	const add = (ps: Place[], whole: boolean) => {
		for (const p of ps) used.add(p.n);
		out.push({ lead: best(ps)!.id, start: ps[0]!.start, end: ps[ps.length - 1]!.end, ...(whole ? { whole: { sentences: ps.map((p) => p.id), items: ps.flatMap((p) => p.items.map((i) => i.id)) } } : {}) });
	};
	for (const p of shuffled(list.filter((x) => x.run >= 2))) {
		if (out.length >= want.runs) break;
		const ps = Array.from({ length: p.run }, (_, k) => byN.get(p.n + k)).filter(Boolean) as Place[];
		if (ps.length === p.run && !ps.some((x) => used.has(x.n)) && best(ps)) add(ps, true);
	}
	if (out.length < want.runs) return null;
	const free = () => list.filter((p) => !used.has(p.n) && p.items.length);
	const wholes = shuffled(free().filter((p) => p.alone));
	// with gaps to fill too, the later sentences are the ones typed whole
	const picked = want.gaps ? wholes.slice(0, want.wholes + 2).sort((a, b) => b.n - a.n).slice(0, want.wholes) : wholes.slice(0, want.wholes);
	if (picked.length < want.wholes) return null;
	for (const p of picked) add([p], true);
	if (want.gaps) {
		const from = want.wholes ? Math.min(...picked.map((p) => p.n)) : Infinity;
		const left = shuffled(free());
		const gaps = [...left.filter((p) => p.n < from), ...left.filter((p) => p.n >= from)].slice(0, want.gaps);
		if (gaps.length < want.gaps) return null;
		for (const p of gaps) add([p], false);
	}
	return out.sort((a, b) => a.start - b.start);
}

type Fit = { on: boolean; theta: (family: string) => number; target: number; p: Record<string, number> };
export type Dictation = { items: string[]; whole: Record<string, Whole>; step: number };

/** Today's typing stage: n places from one video (8: two videos), at the learner's step or the nearest one under it */
export async function pickDictation(db: Db, userId: string, level: number, families: string[], n: number, step: number,
	take: (x: { id: string; family: string; video: string; start: number; end: number }) => boolean, rules: Rules, fit: Fit): Promise<Dictation | null> {
	// LATERAL with LIMIT: each line by its key. Through il_sentences_v the planner reads all of video_lines (a second)
	const rows = (await db.raw(`
		SELECT s.id, s.lesson_id, s.n, coalesce(vl.start_ms, s.start_ms) AS start_ms, coalesce(vl.end_ms, s.end_ms) AS end_ms, s.dictate_alone, s.dictate_run, l.source_video_id AS video,
			i.id AS item, i.family, i.b, i.level, i.uses,
			EXISTS (SELECT 1 FROM user_topic_prefs t WHERE t.user_id = ? AND t.topic = p.topic) AS favourite
		FROM il_sentences s JOIN il_lessons l ON l.id = s.lesson_id
		LEFT JOIN LATERAL (SELECT start_ms, end_ms FROM video_lines WHERE id = s.line_id LIMIT 1) vl ON true
		LEFT JOIN daily_learn_items i ON i.source = 'il_trap' AND i.source_id = s.id AND i.active AND i.state = 'practice'
			AND i.hidden_at IS NULL AND i.family <> 'M2' AND i.level BETWEEN ? AND ?
		LEFT JOIN learn_passages p ON p.id = i.passage_id AND p.pool = 'practice'
		WHERE l.status = 'published' AND (i.id IS NULL OR p.id IS NOT NULL)`,
		[userId, Math.max(1, level - 1), Math.min(9, level + 1)])).rows;
	// Stretches heard lately, read once: asked sentence by sentence in the query above it took over a second
	const lately = new Map<string, { start: number; end: number }[]>();
	for (const x of await db('learn_item_seen as x').join('learn_passages as p', 'p.id', 'x.passage_id').where('x.user_id', userId)
		.whereRaw('x.seen_at > now() - make_interval(days => ?)', [rules.seen_days]).distinct('p.source_video_id as video', 'p.start_ms as start', 'p.end_ms as end')) lately.set(x.video, [...(lately.get(x.video) ?? []), x]);
	const heardOf = (r: any) => !!lately.get(r.video)?.some((x) => x.start < r.end_ms && x.end > r.start_ms);
	const lessons = new Map<string, { video: string; places: Map<string, Place>; favourite: boolean; own: number }>();
	const familyOf = new Map<string, string>();
	for (const r of rows) {
		const l = lessons.get(r.lesson_id) ?? { video: r.video, places: new Map<string, Place>(), favourite: false, own: 0 };
		lessons.set(r.lesson_id, l);
		if (heardOf(r)) continue;
		const place = l.places.get(r.id) ?? { id: r.id, n: r.n, start: r.start_ms, end: r.end_ms, alone: !!r.dictate_alone, run: Number(r.dictate_run) || 0, items: [] };
		l.places.set(r.id, place);
		if (!r.item) continue;
		const own = families.includes(r.family);
		const p = fit.on ? pOf(fit.theta(r.family), bForChoice(r, rules)) : null;
		if (p != null) fit.p[r.item] = Math.round(p * 100) / 100;
		familyOf.set(r.item, r.family);
		place.items.push({ id: r.item, score: (own ? 1 : 0) + (p != null ? weightOf(p, fit.target, false, rules) : 0) + Math.random() * 0.2 });
		l.favourite ||= r.favourite;
		if (own) l.own++;
	}
	// A lesson on a favourite topic, then one that works on the level's own skills, is likelier; the rest is chance
	const order = [...lessons.values()].map((l) => ({ l, k: Math.random() * (l.favourite ? rules.fit_topic_boost : 1) * (l.own ? 1.5 : 1) })).sort((a, b) => b.k - a.k).map((x) => x.l);
	for (let s = Math.min(TOP_STEP, Math.max(0, step)); s >= 0; s--) {
		const out: Dictation = { items: [], whole: {}, step: s };
		for (const part of n >= 8 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n]) {
			for (const l of order) {
				const got = chooseFrom([...l.places.values()], mixOf(s, part));
				// the bag refuses a stretch this week already used: then another lesson
				if (!got || got.some((c) => out.items.includes(c.lead))) continue;
				const took = got.filter((c) => take({ id: c.lead, family: familyOf.get(c.lead)!, video: l.video, start: c.start, end: c.end }));
				if (took.length < got.length && took.length < 2) continue;
				for (const c of took) { out.items.push(c.lead); if (c.whole) out.whole[c.lead] = c.whole; }
				break;
			}
		}
		if (out.items.length >= 2) return out;
	}
	return null;
}

// ── The question on screen ──────────────────────────────────────────────

/** A trap inside what is typed: the words `from` to `to` of it, worked out once, when the session is issued */
export type Spot = { id: string; from: number; to: number };
export type WholeEntry = { question: Question; spots: Spot[]; proof: { start: number; end: number; text: string; tr: string | null; line_id?: string }[] };

/** Where a phrase stands in a list of words, from a given word on; -1 = not there */
export function findWords(all: string[], phrase: string[], from = 0): number {
	for (let i = from; phrase.length && i + phrase.length <= all.length; i++) if (phrase.every((w, k) => all[i + k] === w)) return i;
	return -1;
}

/** The questions of a stage's whole sentences, by lead id: the text to type, the sentence before it (to get into the talk), the traps */
export async function wholeQuestions(db: Db, whole: Record<string, Whole>, questions: Map<string, Question>, lang: string): Promise<Map<string, WholeEntry>> {
	const out = new Map<string, WholeEntry>();
	const ids = [...new Set(Object.values(whole).flatMap((w) => w.sentences))];
	if (!ids.length) return out;
	const asked = await db('il_sentences_v').whereIn('id', ids).select('id', 'lesson_id', 'n', 'text', 'start_ms', 'end_ms', 'line_id');
	const near = await db('il_sentences_v').whereIn('lesson_id', [...new Set(asked.map((s: any) => s.lesson_id))]).select('lesson_id', 'n', 'text', 'start_ms', 'end_ms', 'line_id');
	const subs = await subsOfLines(db, near.map((s: any) => s.line_id).filter(Boolean), lang);
	const trOf = (s: any) => { const t = s.line_id ? subs.get(s.line_id)?.text : null; return t ? plainTr(t) : null; };
	const keys = new Map<string, any>((await db('learn_items').whereIn('id', Object.values(whole).flatMap((w) => w.items)).select('id', 'source_id', 'source_key')).map((i: any) => [i.id, i]));
	for (const [lead, w] of Object.entries(whole)) {
		const base = questions.get(lead);
		const said = w.sentences.map((id) => asked.find((s: any) => s.id === id));
		if (!base || said.some((s) => !s)) continue;
		const text = said.map((s) => String(s.text).trim()).join(' ');
		const starts = new Map<string, number>();
		let at = 0;
		for (const s of said) { starts.set(s.id, at); at += tokens(s.text).length; }
		const all = tokens(text);
		const spots = w.items.flatMap((id) => {
			const i = keys.get(id);
			const phrase = tokens(i?.source_key ?? '');
			const from = i && starts.has(i.source_id) ? findWords(all, phrase, starts.get(i.source_id)) : -1;
			return from < 0 ? [] : [{ id, from, to: from + phrase.length }];
		});
		const first = said[0];
		const before = near.find((s: any) => s.lesson_id === first.lesson_id && s.n === first.n - 1);
		// only a sentence said right before it, and not a long one
		const lead_in = before && first.start_ms - before.end_ms < 1500 && before.end_ms - before.start_ms <= 8000 && before.start_ms < first.start_ms
			? { start: before.start_ms, text: String(before.text), tr: trOf(before) } : null;
		out.set(lead, {
			question: { ...base, start: first.start_ms, end: said[said.length - 1].end_ms, prompt: '', options: [], answer_id: '', explain: null, line: text,
				typed: { before: '', after: '', answer: text, whole: said.length > 1 ? 'run' : 'sentence' }, ...(lead_in ? { lead_in } : {}) },
			spots, proof: said.map((s) => ({ start: s.start_ms, end: s.end_ms, text: String(s.text), tr: trOf(s), ...(s.line_id ? { line_id: s.line_id } : {}) })),
		});
	}
	return out;
}

/** A name is shown, never graded (ilGrade.ts) */
const heard = (w: WordResult | undefined) => !!w && (!!w.name || w.status === 'ok' || w.status === 'typo');

/** A whole sentence graded: right from 85% of its words, the share of them, and each trap heard or not */
export function gradeWhole(answer: string, typed: string, spots: Spot[]): { right: boolean; share: number; spots: { id: string; right: boolean }[] } {
	const d = diffWords(answer, typed);
	return {
		right: isRight(d), share: d.total ? Math.round((d.right / d.total) * 100) / 100 : 0,
		spots: spots.map((s) => ({ id: s.id, right: d.words.slice(s.from, s.to).every(heard) })),
	};
}
