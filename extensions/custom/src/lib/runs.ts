/**
 * A run: one sitting of a lesson (database/migrations/2026-11-02_rule_flow.sql, listening_runs).
 *
 * The team only writes content: a lesson (one form of a rule) and its pool of clips, each with
 * a role. The server builds the lesson from it, a different one on every go:
 *
 *   pre        2   core + pool, listened to at most 3 times, right or wrong it goes on
 *   (the explanation screen comes here, between pre and voice: the page shows it)
 *   voice      1-2 the core phrase said by other people
 *   practice   2-8 the steps the team wrote (listening_lessons.practice: pool and trap clips, as
 *                  many of each as the team wants, each a choice, a word bank or a gap), in their
 *                  order or shuffled for each learner (practice_shuffle); none written: 3 pool +
 *                  1 trap drawn, formats from easy to hard (choice, bank, gap)
 *   challenge  1   fast or long clip
 *   retry          a practice item missed is asked once more, at the very end
 *
 * Every item is answered once. The result is stored in the item itself (items jsonb), so a
 * guest's run works the same and the summary needs no query.
 * Pure functions here; the routes (v1/runRoutes.ts) read and write the rows.
 */
import { normalizeAnswer } from '../v1/engagementRoutes';
import { MIXED, acceptOf, reviewOfValue, type LessonRow } from './lessons';
import { mistakesOf, type Mistake } from './mistakes';

export const RUN = { pre: 2, voice: 2, practice: 4, challenge: 1, maxListens: 3 };
/** Skip-ahead of one lesson: a few new phrases, 2 listens, no slow play nor "I can't hear it" */
export const LESSON_TEST = { size: 4, maxListens: 2 };
/** Listens per item by run mode */
export const MAX_LISTENS: Record<string, number> = { learn: RUN.maxListens, review: RUN.maxListens, lesson_test: LESSON_TEST.maxListens, skill_test: LESSON_TEST.maxListens };
/**
 * Tries (hearts) at a typed item; tests and picked answers (choice, word bank) get one. So does
 * the first listen before the explanation ('pre'): a guess, the answer shown at once, no heart lost.
 */
export const TRIES = 3;
export function triesFor(mode: string, format: Format, phase?: string) {
	if (phase === 'pre') return 1;
	return (mode === 'learn' || mode === 'review' || mode === 'bank') && (format === 'type' || format === 'gap') ? TRIES : 1;
}

/** 'post' (a final check of 2 new phrases) is no longer drawn: only older runs have it */
export type Phase = 'pre' | 'voice' | 'practice' | 'retry' | 'challenge' | 'post' | 'test' | 'review';
/** bank: the words of the part with the rule, mixed with wrong ones, put back in order */
export type Format = 'type' | 'gap' | 'choice' | 'tap' | 'bank';
export const FORMATS: Format[] = ['type', 'gap', 'choice', 'tap', 'bank'];
/** time_ms: from the item shown to its last answer (older runs have none) */
/** mistake: what a wrong answer says about what was heard (lib/mistakes.ts); trap: the clip is a trap */
export type ItemResult = { correct: boolean; answer: string; listens: number; slow: boolean; hint: boolean; time_ms?: number | null; mistake?: Mistake | null; trap?: boolean };
/**
 * lesson_id: the form the clip belongs to (tests of a rule and reviews mix forms)
 * wrong: the wrong choices or extra tiles of a step the team wrote (else the clip's own)
 */
/** tries: wrong answers given so far at a typed item, before its last one (result) */
export type BankRunSnapshot = {
	row: Record<string, any>;
	lesson: LessonRow;
	answer_mode: 'per_clip' | 'one_answer';
	revision: number | null;
};
export type RunItem = { clip_id: string; phase: Phase; format: Format; lesson_id?: string; wrong?: string[]; tries?: number; result?: ItemResult | null; bank_snapshot?: BankRunSnapshot };

/**
 * A step of the practice the team wrote (listening_lessons.practice). prompt: the question the
 * learner reads instead of the format's own ("Phân biệt tell them và tell him"), optional
 */
/** why: the line shown when a wrong choice is picked, by that wrong answer (optional) */
export type PracticeStep = { clip_id: string; format: 'choice' | 'bank' | 'gap'; wrong: string[]; prompt?: string; why?: Record<string, string> };
export const PROMPT_MAX = 120;
export const WHY_MAX = 200;
/**
 * steps: drawn when none is written; min / max: what the team may write; traps: recommended.
 * wrong: least wrong answers a step needs, by format (a choice needs 2+ options in all)
 */
export const PRACTICE = { steps: 4, min: 2, max: 8, traps: 1, wrong: { choice: 1, bank: 2 }, formats: ['choice', 'bank', 'gap'] as const };

/** The steps of listening_lessons.practice, whatever the column holds */
export function practiceOf(value: unknown): PracticeStep[] {
	const list = typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return null; } })() : value;
	if (!Array.isArray(list)) return [];
	return list
		.filter((s: any) => s && typeof s.clip_id === 'string' && (PRACTICE.formats as readonly string[]).includes(s.format))
		.map((s: any) => ({
			clip_id: s.clip_id,
			format: s.format,
			wrong: Array.isArray(s.wrong) ? s.wrong.map((w: unknown) => String(w ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean) : [],
			...(promptOf(s.prompt) ? { prompt: promptOf(s.prompt) } : {}),
			...(whyOf(s.why) ? { why: whyOf(s.why)! } : {}),
		}))
		.slice(0, PRACTICE.max);
}

/** A step's lines for its wrong answers: one line each, cut to WHY_MAX; null when none */
export function whyOf(value: unknown): Record<string, string> | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
	const out: Record<string, string> = {};
	for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
		const key = String(k).replace(/\s+/g, ' ').trim();
		const line = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, WHY_MAX) : '';
		if (key && line) out[key] = line;
	}
	return Object.keys(out).length ? out : null;
}

/** A step's question, one line, cut to PROMPT_MAX ('' = none) */
export function promptOf(value: unknown): string {
	return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, PROMPT_MAX) : '';
}

/** What drawing needs to know of a clip */
export type PoolClip = {
	id: string;
	role: 'core' | 'voice' | 'pool' | 'challenge' | 'trap';
	answer: string;
	focus: string | null;
	difficulty: number | null;
	/** answer_format set by the team: that format whenever the clip supports it */
	forced: string | null;
	/** The clip has wrong choices of its own (nothing is borrowed from other clips) */
	hasChoices: boolean;
	/** Those wrong choices */
	wrong?: string[];
	/** Other spellings also right when typed (listening_clips.accept_also), e.g. "needa" */
	accept?: string[];
};

export { acceptOf };

const words = (s: string) => normalizeAnswer(s).split(' ').filter(Boolean);

/** The focus is part of the answer: a gap or a word to tap makes sense */
export const focusFits = (c: Pick<PoolClip, 'answer' | 'focus'>) => {
	if (!c.focus) return false;
	const f = normalizeAnswer(c.focus);
	return !!f && normalizeAnswer(c.answer).includes(f) && f !== normalizeAnswer(c.answer);
};

/** What a choice, a word bank, a gap or a tap asks for: the part with the rule, else the phrase */
export const targetOf = (c: Pick<PoolClip, 'answer' | 'focus'>) => (focusFits(c) ? c.focus!.replace(/\s+/g, ' ').trim() : c.answer);

export function supports(c: PoolClip, format: Format) {
	if (format === 'type') return true;
	if (format === 'choice' || format === 'bank') return c.hasChoices;
	return focusFits(c);
}

/** A random source that gives the same draws for the same seed (resuming must not reshuffle) */
function seeded(seed: string) {
	let h = 2166136261;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		return ((h ^= h >>> 16) >>> 0) / 4294967296;
	};
}

/** The choices of a choice item: what it asks for and the wrong ones, in a fixed order per clip */
export function choicesFor(c: PoolClip, wrong: string[]): string[] | null {
	const target = targetOf(c);
	const seen = new Set([normalizeAnswer(target)]);
	const out: string[] = [];
	for (const w of wrong) {
		const k = normalizeAnswer(w);
		if (!k || seen.has(k)) continue;
		seen.add(k);
		out.push(w.replace(/\s+/g, ' ').trim());
		if (out.length >= 5) break;
	}
	return out.length ? shuffle([target, ...out], seeded(`${c.id}:choices`)) : null;
}

/**
 * The tiles of a word bank: the words of what it asks for, and wrong words (the ones of the
 * wrong choices that are not in the answer), mixed in a fixed order per clip.
 */
export function tilesFor(c: PoolClip, wrong: string[]): string[] {
	const right = targetOf(c).split(/\s+/).filter(Boolean);
	const seen = new Set(right.map(normalizeAnswer));
	const extra: string[] = [];
	for (const w of wrong.flatMap((x) => x.split(/\s+/))) {
		const k = normalizeAnswer(w);
		if (!k || seen.has(k)) continue;
		seen.add(k);
		extra.push(w);
		if (extra.length >= 5) break;
	}
	return shuffle([...right, ...extra], seeded(`${c.id}:tiles`));
}

/**
 * The format of an item. Typing items (pre, voice, retry, tests, reviews) type the whole phrase, or only
 * the part with the rule when the clip is a long sentence. Practice walks from the easiest
 * format to typing; `n` is the item's place in practice.
 */
export function formatFor(c: PoolClip, phase: Phase, n = 0): Format {
	if (c.forced && (FORMATS as string[]).includes(c.forced) && supports(c, c.forced as Format)) return c.forced as Format;
	const long = focusFits(c) && words(c.answer).length > words(c.focus!).length + 2;
	if (phase === 'challenge') return focusFits(c) ? 'gap' : 'type';
	if (phase !== 'practice') return long ? 'gap' : 'type';
	const ladder: Format[] = ['choice', 'bank', 'gap'];
	// The n-th item starts at the n-th step of the ladder, climbs, then comes back down
	const start = Math.min(ladder.length - 1, n);
	for (let i = start; i < ladder.length; i++) if (supports(c, ladder[i]!)) return ladder[i]!;
	for (let i = start - 1; i >= 0; i--) if (supports(c, ladder[i]!)) return ladder[i]!;
	return 'type';
}

/**
 * The format a written step is asked in: its own, unless the clip lost what it needs. A gap
 * whose [bracketed] answer is the whole of what is asked is typed in the subtitle line.
 */
function stepFormat(c: PoolClip, step: PracticeStep, n: number): Format {
	if (step.format === 'gap') return focusFits(c) ? 'gap' : 'type';
	if (step.wrong.length || c.hasChoices) return step.format;
	return formatFor(c, 'practice', n);
}

function shuffle<T>(list: T[], rand: () => number): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[out[i], out[j]] = [out[j]!, out[i]!];
	}
	return out;
}

/**
 * The items of a "learn" run. `met`: clips this learner answered before (drawn last).
 * `script`: the practice the team wrote; its clips are kept out of pre. Without one, practice
 * is drawn; it may reuse pre clips when the pool has nothing left.
 */
export function drawLesson(pool: PoolClip[], met: Set<string> = new Set(), rand: () => number = Math.random, script: PracticeStep[] = [], opts: { shuffle?: boolean } = {}): RunItem[] {
	const fresh = (role: PoolClip['role']) =>
		shuffle(pool.filter((c) => c.role === role), rand).sort((a, b) => Number(met.has(a.id)) - Number(met.has(b.id)));
	const used = new Set<string>();
	const take = (list: PoolClip[], n: number, ok: (c: PoolClip) => boolean = () => true) => {
		const out: PoolClip[] = [];
		for (const c of list) {
			if (out.length >= n) break;
			if (used.has(c.id) || !ok(c)) continue;
			used.add(c.id);
			out.push(c);
		}
		return out;
	};

	const byId = new Map(pool.map((c) => [c.id, c]));
	const steps = script.filter((s) => byId.has(s.clip_id) && byId.get(s.clip_id)!.role !== 'core');
	for (const s of steps) used.add(s.clip_id);

	const core = pool.find((c) => c.role === 'core') || null;
	if (core) used.add(core.id);
	const pooled = fresh('pool');
	const pre = [...(core ? [core] : []), ...take(pooled, RUN.pre - (core ? 1 : 0))];
	const voice = take(fresh('voice'), RUN.voice);
	const challenge = take(fresh('challenge'), RUN.challenge);

	const item = (c: PoolClip, phase: Phase, n = 0): RunItem => ({ clip_id: c.id, phase, format: formatFor(c, phase, n), result: null });
	let practiceItems: RunItem[];
	if (steps.length) {
		practiceItems = steps.map((s, n) => {
			const c = byId.get(s.clip_id)!;
			return { clip_id: c.id, phase: 'practice', format: stepFormat(c, s, n), ...(s.wrong.length ? { wrong: s.wrong } : {}), result: null } as RunItem;
		});
		// A new order for each learner, so a trap is not always in the same place
		if (opts.shuffle) practiceItems = shuffle(practiceItems, rand);
	} else {
		let practice = take(pooled, RUN.practice - 1);
		if (practice.length < 2) practice = [...practice, ...shuffle(pre.filter((c) => !practice.includes(c)), rand)].slice(0, RUN.practice - 1);
		practice.sort((a, b) => (a.difficulty ?? 2) - (b.difficulty ?? 2));
		const trap = take(fresh('trap'), 1);
		if (trap.length) practice.splice(Math.ceil(practice.length / 2), 0, trap[0]!);
		practiceItems = practice.map((c, n) => item(c, 'practice', n));
	}

	return [
		...pre.map((c) => item(c, 'pre')),
		...voice.map((c) => item(c, 'voice')),
		...practiceItems,
		...challenge.map((c) => item(c, 'challenge')),
	];
}

/**
 * A lesson run still in progress fits the lesson as it is now: drawn with today's sizes, and
 * its practice is the one written (same clips, same wrong answers), or a drawn one when none
 * is written. Else the learner starts again on the lesson as the team left it.
 */
export function fitsLesson(items: RunItem[], script: PracticeStep[], has: (clipId: string) => boolean, shuffled = false): boolean {
	if (!items.every((it) => has(it.clip_id))) return false;
	const count = (phase: Phase) => items.filter((it) => it.phase === phase).length;
	if (count('pre') > RUN.pre || count('post') > 0 || count('practice') > PRACTICE.max) return false;
	const key = (clipId: string, wrong?: string[]) => `${clipId}:${(wrong || []).join('|')}`;
	const practice = items.filter((it) => it.phase === 'practice').map((it) => key(it.clip_id, it.wrong));
	const steps = script.filter((s) => has(s.clip_id)).map((s) => key(s.clip_id, s.wrong));
	if (!steps.length) return items.every((it) => !it.wrong);
	// Shuffled: the same steps, in any order
	if (shuffled) return [...practice].sort().join(',') === [...steps].sort().join(',');
	return practice.join(',') === steps.join(',');
}

/** Clips not met first, in random order */
const freshFirst = (list: PoolClip[], met: Set<string>, rand: () => number) =>
	shuffle(list, rand).sort((a, b) => Number(met.has(a.id)) - Number(met.has(b.id)));

/** Difficulty wanted for the n-th test item: easy and medium mostly, a hard one in five */
const DIFFICULTY_CYCLE = [1, 2, 2, 1, 3];

/**
 * A skip-ahead or final test, drawn for each learner and each try from the pool and trap
 * clips of the given forms (one form: a lesson's skip-ahead; every form of a rule: the
 * rule's test). The rules every draw keeps:
 *   - the forms take turns, so each one is asked about (as evenly as `size` allows)
 *   - `traps` traps when the forms have them (a lesson's trap_draw, 1 by default; 0 = none)
 *   - difficulties mixed (DIFFICULTY_CYCLE), clips the learner has not met first
 * Items are typed (the whole phrase, or the part with the rule for a long sentence).
 */
export function drawTest(
	forms: { lessonId: string; clips: PoolClip[] }[],
	size: number,
	met: Set<string> = new Set(),
	rand: () => number = Math.random,
	traps = 1,
): RunItem[] {
	const queues = shuffle(forms, rand)
		.map((f) => ({ lessonId: f.lessonId, left: freshFirst(f.clips.filter((c) => c.role === 'pool' || (c.role === 'trap' && traps > 0)), met, rand) }))
		.filter((q) => q.left.length);
	const picked: { lessonId: string; clip: PoolClip }[] = [];
	// Not met comes first, then the difficulty wanted among those
	const takeFrom = (q: (typeof queues)[number], want: number) => {
		const fresh = q.left.filter((c) => !met.has(c.id)).length || q.left.length;
		const i = Math.max(0, q.left.slice(0, fresh).findIndex((c) => (c.difficulty ?? 2) === want));
		return q.left.splice(i, 1)[0]!;
	};
	let turn = 0;
	while (picked.length < size && queues.some((q) => q.left.length)) {
		const q = queues[turn % queues.length]!;
		turn++;
		if (!q.left.length) continue;
		picked.push({ lessonId: q.lessonId, clip: takeFrom(q, DIFFICULTY_CYCLE[picked.length % DIFFICULTY_CYCLE.length]!) });
	}
	// Traps that did not come up in turn replace pool picks, of the same form first, so the forms stay even
	const wanted = Math.min(traps, picked.length);
	while (picked.filter((p) => p.clip.role === 'trap').length < wanted) {
		const q = queues.find((x) => x.left.some((c) => c.role === 'trap'));
		if (!q) break;
		const pools = picked.map((p, i) => ({ p, i })).filter((x) => x.p.clip.role !== 'trap');
		if (!pools.length) break;
		const trap = q.left.splice(q.left.findIndex((c) => c.role === 'trap'), 1)[0]!;
		const same = pools.filter((x) => x.p.lessonId === q.lessonId);
		const from = same.length ? same : pools;
		picked[from[from.length - 1]!.i] = { lessonId: q.lessonId, clip: trap };
	}
	return shuffle(picked, rand).map((p) => ({ clip_id: p.clip.id, lesson_id: p.lessonId, phase: 'test', format: formatFor(p.clip, 'test'), result: null }));
}

/**
 * A review: one new clip for each form due (in the order given, most overdue first), at most
 * `limit`. Clips the learner has met come last, so a review is a phrase not heard before
 * whenever the pool still has one.
 */
export function drawReview(
	due: { lessonId: string; clips: PoolClip[] }[],
	limit: number,
	met: Set<string> = new Set(),
	rand: () => number = Math.random,
): RunItem[] {
	const out: RunItem[] = [];
	for (const form of due) {
		if (out.length >= limit) break;
		const clip = freshFirst(form.clips.filter((c) => c.role === 'pool' || c.role === 'trap' || c.role === 'core'), met, rand)[0];
		if (clip) out.push({ clip_id: clip.id, lesson_id: form.lessonId, phase: 'review', format: formatFor(clip, 'review'), result: null });
	}
	return out;
}

/**
 * A review lesson on the path (kind 'mixed', listening_lessons.review_of): no first test and
 * no explanation in between (its recap shows first), only practice, then a challenge.
 * `script`: the steps the team set (listening_lessons.practice: clips of the lessons reviewed
 * or its own trap, each with a format and wrong answers), played in that order. Without one:
 *   - MIXED.items pool clips of the lessons reviewed, the forms taking turns (never two of one
 *     form in a row while another has clips left), clips not in those lessons' practice
 *     (`practiced`) first, then clips the learner has not met, asked
 *     as MIXED.formats (mostly choices and word banks, the wrong answers made by mixUps)
 *   - its own trap (else one of the lessons reviewed) in the second half, as a choice
 * Then its own challenge (else one of the lessons reviewed) at the end.
 * A missed item comes back at the end, as in any lesson (withRetry).
 */
export { MIXED, reviewOfValue };

type Form = { lessonId: string; clips: PoolClip[] };
type Picked = { lessonId: string | null; clip: PoolClip };

/** The format asked for, when the clip allows it; else the nearest on the practice ladder */
function mixedFormat(c: PoolClip, want: Format, n: number): Format {
	if (c.forced && (FORMATS as string[]).includes(c.forced) && supports(c, c.forced as Format)) return c.forced as Format;
	if (want === 'gap') return focusFits(c) ? 'gap' : 'type';
	return supports(c, want) ? want : formatFor(c, 'practice', n);
}

/** Where a clip of a review lesson comes from: one of the lessons reviewed, or its own (null) */
function findClip(forms: Form[], own: PoolClip[], id: string): Picked | null {
	const mine = own.find((c) => c.id === id);
	if (mine) return { lessonId: null, clip: mine };
	for (const f of forms) {
		const c = f.clips.find((x) => x.id === id);
		if (c) return { lessonId: f.lessonId, clip: c };
	}
	return null;
}

export function drawMixed(
	forms: Form[],
	own: PoolClip[],
	met: Set<string> = new Set(),
	rand: () => number = Math.random,
	script: PracticeStep[] = [],
	practiced: Set<string> = new Set(),
): RunItem[] {
	// Own clips carry no lesson_id: the run's lesson is theirs
	const item = (p: Picked, format: Format, phase: Phase = 'practice', wrong?: string[]): RunItem => ({
		clip_id: p.clip.id, ...(p.lessonId ? { lesson_id: p.lessonId } : {}), phase, format, ...(wrong?.length ? { wrong } : {}), result: null,
	});
	const fromForms = (role: PoolClip['role']) => forms.flatMap((f) => f.clips.filter((c) => c.role === role).map((clip) => ({ lessonId: f.lessonId as string | null, clip })));
	const one = (role: PoolClip['role'], skip: Set<string> = new Set()) => {
		const mine = freshFirst(own.filter((c) => c.role === role && !skip.has(c.id)), met, rand).map((clip) => ({ lessonId: null as string | null, clip }));
		const theirs = shuffle(fromForms(role).filter((p) => !skip.has(p.clip.id)), rand).sort((a, b) => Number(practiced.has(a.clip.id)) - Number(practiced.has(b.clip.id)));
		return mine[0] || theirs[0] || null;
	};

	let items: RunItem[] = [];
	const steps = script.map((s) => ({ s, p: findClip(forms, own, s.clip_id) })).filter((x): x is { s: PracticeStep; p: Picked } => !!x.p);
	if (steps.length) {
		items = steps.map(({ s, p }, n) => item(p, stepFormat(p.clip, s, n), 'practice', s.wrong));
	} else {
		const queues = shuffle(forms, rand)
			// Clips not in the lesson's practice first (heard there already), then those not met
			.map((f) => ({ lessonId: f.lessonId, left: freshFirst(f.clips.filter((c) => c.role === 'pool'), met, rand).sort((a, b) => Number(practiced.has(a.id)) - Number(practiced.has(b.id))) }))
			.filter((q) => q.left.length);
		const picked: Picked[] = [];
		let turn = 0;
		while (picked.length < MIXED.items && queues.some((q) => q.left.length)) {
			const q = queues[turn % queues.length]!;
			turn++;
			if (q.left.length) picked.push({ lessonId: q.lessonId, clip: q.left.shift()! });
		}
		items = picked.map((p, n) => item(p, mixedFormat(p.clip, MIXED.formats[n] ?? 'gap', n)));
		const trap = one('trap');
		if (trap && items.length) items.splice(Math.min(items.length, Math.ceil(items.length * 0.6)), 0, item(trap, mixedFormat(trap.clip, 'choice', 0)));
	}
	const challenge = one('challenge', new Set(items.map((it) => it.clip_id)));
	if (challenge) items.push(item(challenge, formatFor(challenge.clip, 'challenge'), 'challenge'));
	return items;
}

/**
 * A review run left halfway is taken up again while every clip is still there, it was drawn
 * for review, and its practice is the one the team set (same clips, same wrong answers), or a
 * drawn one when none is set.
 */
export function fitsMixed(items: RunItem[], has: (clipId: string, lessonId?: string) => boolean, script: PracticeStep[] = []): boolean {
	if (!items.length || !items.every((it) => (it.phase === 'practice' || it.phase === 'retry' || it.phase === 'challenge') && has(it.clip_id, it.lesson_id))) return false;
	const key = (clipId: string, wrong?: string[]) => `${clipId}:${(wrong || []).join('|')}`;
	const practice = items.filter((it) => it.phase === 'practice').map((it) => key(it.clip_id, it.wrong));
	const steps = script.map((s) => key(s.clip_id, s.wrong));
	if (!steps.length) return items.every((it) => !it.wrong);
	return practice.join(',') === steps.join(',');
}

/** Passed a skip-ahead or final test: at least `ratio` of the items right */
export const passed = (items: RunItem[], ratio: number) => {
	const done = items.filter((it) => it.result);
	return done.length > 0 && done.filter((it) => it.result!.correct).length / done.length >= ratio - 1e-9;
};

/** The forms missed most in a test, worst first: where to send a learner who failed */
export function weakestForms(items: RunItem[]) {
	const miss = new Map<string, number>();
	for (const it of items) if (it.lesson_id && it.result && !it.result.correct) miss.set(it.lesson_id, (miss.get(it.lesson_id) || 0) + 1);
	return [...miss.entries()].sort((a, b) => b[1] - a[1]).map(([lessonId, missed]) => ({ lessonId, missed }));
}

/**
 * Right or wrong, by format: the phrase, or only the part with the rule (gap, tap, choice, bank).
 * A typed answer (type, gap) is also right when it is one of the clip's other spellings.
 */
export function isRight(c: PoolClip, format: Format, given: string) {
	const g = normalizeAnswer(given);
	if (!g) return false;
	if (g === normalizeAnswer(format === 'type' ? c.answer : targetOf(c))) return true;
	return (format === 'type' || format === 'gap') && (c.accept || []).some((a) => normalizeAnswer(a) === g);
}

/**
 * A practice item missed comes back once, typed (`format`: the gap of a long sentence, else the
 * whole phrase), at the end of the lesson (after the challenge), in the order they were missed.
 * Returns the new list (unchanged when it already came back).
 */
export function withRetry(items: RunItem[], position: number, format: Format = 'type'): RunItem[] {
	const missed = items[position];
	if (!missed || missed.phase !== 'practice') return items;
	if (items.some((it) => it.phase === 'retry' && it.clip_id === missed.clip_id)) return items;
	// lesson_id: a review lesson's items come from the lessons it reviews
	return [...items, { clip_id: missed.clip_id, ...(missed.lesson_id ? { lesson_id: missed.lesson_id } : {}), phase: 'retry', format, result: null }];
}

/** The end of a run: what the summary shows and what the rewards depend on */
export function summaryOf(items: RunItem[]) {
	const answered = items.filter((it) => it.result);
	// After the explanation: other voices, practice (a retry means a miss there) and the challenge
	const taught = items.filter((it) => it.phase === 'voice' || it.phase === 'practice' || it.phase === 'challenge');
	return {
		total: answered.length,
		right: answered.filter((it) => it.result!.correct).length,
		/** Time spent answering, summed over the items */
		answer_ms: answered.reduce((n, it) => n + (Number(it.result!.time_ms) || 0), 0),
		/** Every item after the explanation right at once, no answer looked at */
		perfect: taught.length > 0 && taught.every((it) => it.result?.correct && !it.result.hint),
		/** An answer looked at ("I can't hear it") */
		hinted: answered.some((it) => it.result!.hint),
		/** Traps answered, and how many right */
		traps: { total: answered.filter((it) => it.result!.trap).length, right: answered.filter((it) => it.result!.trap && it.result!.correct).length },
		/** What the wrong answers were, by kind, most first (lib/mistakes.ts) */
		mistakes: mistakesOf(answered),
		finished: items.length > 0 && items.every((it) => it.result),
	};
}

// ── What the page may know before an answer (web repo docs/xu-v2-tasks.md T1.0) ──────────────
// Until an item is answered the page gets the words to type or pick masked: each word becomes
// MASK, so the blank keeps its size (how many words) but not its letters. The answer route sends
// the clip in full once the item is answered. Without this, the answer could be read in the
// browser's network tab, and with Ngôi sao (stars) a right answer wins Kim cương.

export const MASK = '•••';
/** One MASK per word */
export const maskWords = (s: string) => s.split(/\s+/).filter(Boolean).map(() => MASK).join(' ');
/** A word as compared: lower case, no punctuation or brackets (it's = it's, "Hello," = hello) */
const bare = (w: string) => w.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9']+/g, '');
/** A word with its letters masked, its brackets and punctuation kept ("[want" -> "[•••") */
const maskToken = (t: string) => {
	const m = /^([^A-Za-z0-9'’]*)(.*?)([^A-Za-z0-9'’]*)$/.exec(t);
	return m && m[2] ? `${m[1]}${MASK}${m[3]}` : t;
};

type Tok = { text: number; at: number; word: string; inBracket: boolean };
/** The words of several texts in order, each knowing its text, its place and whether it sits in [brackets] */
function tokensOf(texts: string[]): Tok[] {
	const out: Tok[] = [];
	let open = false;
	texts.forEach((t, ti) => {
		t.split(/(\s+)/).forEach((piece, at) => {
			if (!piece.trim()) return;
			const starts = piece.includes('[');
			const inBracket = open || starts;
			if (starts) open = true;
			if (piece.includes(']')) open = false;
			out.push({ text: ti, at, word: piece, inBracket });
		});
	});
	return out;
}

/**
 * Mask the words of `target` where they are said in `texts` (one text, or subtitle lines). The
 * occurrence in [brackets] wins, else the n-th one (`nth`, as found in the transcript), else
 * the first. Returns the texts (unchanged when the words are not found) and whether it masked.
 */
export function maskIn(texts: string[], target: string, nth = 0): { texts: string[]; masked: boolean; nth: number } {
	const want = target.split(/\s+/).map(bare).filter(Boolean);
	if (!want.length) return { texts, masked: false, nth: 0 };
	const toks = tokensOf(texts).filter((t) => bare(t.word));
	const hits: number[] = [];
	for (let i = 0; i + want.length <= toks.length; i++) {
		if (want.every((w, k) => bare(toks[i + k]!.word) === w)) hits.push(i);
	}
	if (!hits.length) return { texts, masked: false, nth: 0 };
	const inside = hits.findIndex((i) => toks[i]!.inBracket);
	const pick = inside >= 0 ? inside : Math.min(nth, hits.length - 1);
	const start = hits[pick]!;
	const pieces = texts.map((t) => t.split(/(\s+)/));
	for (let k = 0; k < want.length; k++) {
		const t = toks[start + k]!;
		pieces[t.text]![t.at] = maskToken(pieces[t.text]![t.at]!);
	}
	return { texts: pieces.map((p) => p.join('')), masked: true, nth: pick };
}

type Shown = { answer?: string | null; focus?: string | null; transcript?: string | null; cues?: { start: number; text: string }[] | null; lines?: { start: number; text: string }[] | null };

/**
 * The clip of an item not answered yet, as the page may see it. `format`: the item's format
 * ('type' asks the whole answer; gap, choice and bank ask its part with the rule, targetOf).
 * The transcript gets its [blank] here (the page's clozeOf would put it around the answer).
 * Subtitle lines and the video's lines that cannot be masked are left out (null): the page
 * then times the masked transcript itself.
 */
export function maskForAsk<T extends Shown>(clip: T, format: string): T {
	const answer = String(clip.answer || '');
	const focus = String(clip.focus || '').trim() || null;
	const target = format === 'type' || !focusFits({ answer, focus }) ? answer : focus!;
	if (!target.trim()) return { ...clip, answer: answer ? maskWords(answer) : answer, focus: focus ? maskWords(focus) : focus, transcript: null, cues: null, lines: null };
	const masked = maskIn([answer], target);
	const answerOut = masked.masked ? masked.texts[0]! : maskWords(answer);
	const focusOut = focus ? (target === focus ? maskWords(focus) : maskWords(focus)) : null;

	// The transcript, with the answer in [brackets] as the page shows it
	let transcript = String(clip.transcript || '');
	let nth = 0;
	if (transcript && !transcript.includes('[') && answer) {
		const esc = answer.replace(/[.*+?^${}()|[\]\x5c]/g, '\x5c$&').replace(/\s+/g, '\x5cs+');
		transcript = transcript.replace(new RegExp(`(${esc})`, 'i'), '[$1]');
	}
	let transcriptOut: string | null = null;
	if (transcript.includes('[')) {
		const m = maskIn([transcript], target);
		if (m.masked) { transcriptOut = m.texts[0]!; nth = m.nth; }
	}
	const linesOf = (list: { start: number; text: string }[] | null | undefined) => {
		if (!list?.length) return list ?? null;
		if (!transcriptOut) return null;
		const m = maskIn(list.map((c) => String(c.text || '')), target, nth);
		return m.masked ? list.map((c, i) => ({ ...c, text: m.texts[i]! })) : null;
	};
	return { ...clip, answer: answerOut, focus: focusOut, transcript: transcriptOut, cues: linesOf(clip.cues), lines: linesOf(clip.lines) };
}
