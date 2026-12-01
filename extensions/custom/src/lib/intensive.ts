/**
 * Intensive Listening (database/migrations/2026-11-19_intensive_listening.sql).
 *
 * A short passage heard sentence by sentence and typed back. Each sentence is checked word by word
 * (diffWords), every missed word gets one label (labelMisses) so the learner is told WHY, not just
 * what, and a missed sentence becomes a Review card (heard, then typed again).
 *
 * A typed word is first sorted into "heard" or "missed":
 *   ok          the word
 *   typo        heard it, wrote it wrong: 1 letter off (2 from 8 letters), letters swapped, or a word that
 *               sounds the same (their / there). Counted as heard, shown as spelling. Never when the typed
 *               word is itself another real word (than / then): that one was heard as a different word.
 *   wrong / missing  a miss, labelled below
 *
 * Labels of a miss, in the order they are decided:
 *   vocab       the learner does not know the word (said so, or the word is rare and they did not say otherwise)
 *   speed       fixed when heard again at 0.75x, before the hint showed it
 *   linking / confusable / imagine
 *               the word sits in a trap the lesson author marked
 *   linking     the letters are right but split in the wrong places ("an ice" for "a nice"), or the word break
 *               came out wrong where a final consonant meets the next vowel ("term out" for "turns out")
 *   (shared chunks, il_chunks: "sort of" → "sorta" are traps in every passage, see withChunks)
 *   overload    a long sentence (12+ words) right at the start, the tail lost
 *   ending      the word without (or with an extra) ending: can / can't, walk / walked, protein / proteins
 *   weak        a small function word lost (do, you, to, of, the, have...): said weak and fast
 *   spelling    typed something that is not a word, close to the right one: heard, could not spell it
 *   confusable  typed another real word that looks/sounds close (thirteen / thirty)
 *   sound       anything else: heard, known, not recognised
 * "Real word" and "rare word" come from the library's own subtitles (wordRank.ts, il_wordrank.py).
 */
import { Rating } from 'ts-fsrs';
import { cardColumns, schedule } from './review';
import { FUNCTION_WORDS, RIGHT_RATIO, bare, endingOff, isWord, lev, rankOf, soundKept, tokens, type WordResult } from './ilGrade';
export * from './ilGrade';

export const IL = {
	/** Sentences longer than this many words can show "overload" */
	longSentence: 12,
	/** A label is only named as the learner's main one after this many misses over this many lessons */
	mainMisses: 5,
	mainLessons: 3,
	/** A sentence counts as heard when this share of its words is right */
	rightRatio: RIGHT_RATIO,
	reviewSession: 10,
	xpAgain: 5,
	/** A word ranked past this in the library is ticked "I don't know it" until the learner says otherwise */
	rareRank: 4000,
};

export const LABELS = ['vocab', 'speed', 'linking', 'confusable', 'imagine', 'ending', 'weak', 'overload', 'spelling', 'sound'] as const;
export type Label = (typeof LABELS)[number];
/** Labels that are not a listening miss: no Review card for them alone */
export const NOT_LISTENING: Label[] = ['vocab', 'spelling'];
export type TrapKind = 'linking' | 'confusable' | 'imagine';
export type Trap = { text: string; kind: TrapKind; real?: string; note?: string; /** the Connected Speech skill (slug) that teaches it, when the author names one */ skill?: string };

/**
 * A passage's own traps plus the shared chunks (il_chunks, edited in the admin): a chunk the author already marked
 * in the passage is not added twice, and one that is not in the sentence simply never matches (trapSpans).
 */
export function withChunks(traps: Trap[], chunks: Trap[]): Trap[] {
	const own = new Set(traps.map((t) => tokens(t.text).join(' ')));
	return [...traps, ...chunks.filter((c) => !own.has(tokens(c.text).join(' ')))];
}

/** Index range [from, to) each trap covers among the sentence's words */
function trapSpans(sentence: string, traps: Trap[]) {
	const R = tokens(sentence).map(bare);
	return traps.flatMap((t) => {
		const P = tokens(t.text).map(bare);
		if (!P.length) return [];
		for (let i = 0; i + P.length <= R.length; i++) {
			if (P.every((p, k) => R[i + k] === p)) return [{ from: i, to: i + P.length, trap: t }];
		}
		return [];
	});
}

/** Sentence words whose letters were heard but split in the wrong places: "a nice" typed "an ice", "into" typed "in to" */
function splitAt(R: string[], T: string[]): Set<number> {
	const out = new Set<number>();
	const r = R.map(bare);
	const t = T.map(bare);
	for (let i = 0; i < r.length; i++) {
		for (let a = 1; a <= 3 && i + a <= r.length; a++) {
			const joined = r.slice(i, i + a).join('');
			if (joined.length < 3) continue;
			for (let j = 0; j < t.length; j++) {
				for (let b = 1; b <= 3 && j + b <= t.length; b++) {
					if (a === 1 && b === 1) continue;
					if (t.slice(j, j + b).join('') === joined && t.slice(j, j + b).join(' ') !== r.slice(i, i + a).join(' ')) {
						for (let k = i; k < i + a; k++) out.add(k);
					}
				}
			}
		}
	}
	return out;
}

const VOWEL_START = /^(?:[aeio]|u(?!s|ni|ti))/;
/** A final consonant (a silent final e does not count: "make", "like") */
const CONS_END = /[^aeiouy]$|[^aeiou]e$/;
/**
 * Word junctions where a final consonant links to the vowel that starts the next word and what the learner typed
 * breaks exactly there: "turns out" typed "term out", "sort of" typed "soil up". Maps the sentence index to the
 * skill that teaches it (flap-t for a /t/ or /d/ after a vowel or r, else linking-words).
 */
function linkedAt(words: WordResult[]): Map<number, string> {
	const out = new Map<number, string>();
	const lost = (x?: WordResult) => !!x && (x.status === 'missing' || x.status === 'wrong');
	for (let i = 0; i + 1 < words.length; i++) {
		const a = bare(words[i]!.w.toLowerCase());
		const b = bare(words[i + 1]!.w.toLowerCase());
		if (!CONS_END.test(a) || !VOWEL_START.test(b) || (FUNCTION_WORDS.has(a) && FUNCTION_WORDS.has(b))) continue;
		const ta = words[i]!.typed ? bare(words[i]!.typed!.toLowerCase()) : '';
		const tb = words[i + 1]!.typed ? bare(words[i + 1]!.typed!.toLowerCase()) : '';
		// The break sits at the junction: the first word lost its last letter, or the second its first
		// Only a word that was typed (differently) counts: a word left out says nothing about the junction, and a word
		// that is the right one with an ending off (can't / can) is the "ending" label
		const sameStem = (x: string, y: string) => x.startsWith(y) || y.startsWith(x);
		const endBroke = lost(words[i]) && !!ta && !sameStem(a, ta) && ta.slice(-1) !== a.slice(-1);
		const startBroke = lost(words[i + 1]) && !!tb && !sameStem(b, tb) && tb[0] !== b[0];
		if (!endBroke && !startBroke) continue;
		const skill = /[aeiour][td]e?$/.test(a) ? 'flap-t' : 'linking-words';
		if (lost(words[i])) out.set(i, skill);
		if (lost(words[i + 1])) out.set(i + 1, skill);
	}
	return out;
}

export type Miss = { word: string; label: Label; /** a word typed right that the learner marked as a guess: its index in the sentence */ guessAt?: number; real?: string; note?: string; typed?: string; skill?: string };

/**
 * The Connected Speech skill (slug in listening_skills) that teaches a kind of miss, or null when none does:
 * the author's own `skill` on the trap first, else by the kind of miss.
 */
export function skillFor(label: Label, word: string, typed: string, trap?: Trap): string | null {
	if (trap?.skill) return trap.skill;
	if (label === 'weak') return 'weak-forms';
	if (label === 'linking') return /dʒ|tʃ/.test(trap?.real || '') || /(did|do|would|could|should|got|get|bet|let|but|that|what|not|hit|put|meet) you/i.test(trap?.text || '') ? 'yod-coalescence' : 'linking-words';
	if (label === 'ending') {
		const a = bare(word);
		const b = bare(typed);
		const tail = (a.length > b.length ? a.slice(b.length) : b.slice(a.length));
		if (tail === 's' || tail === 'es') return 's-endings';
		if (tail === 'd' || tail === 'ed') return 'ed-endings';
		if (tail === 't' || tail === 'nt') return 'stop-t';
		return 'final-consonants';
	}
	return null;
}

/** Content words missed that the learner most likely does not know yet (rare in the library), to tick "I don't know it" */
export function likelyUnknown(words: WordResult[]): string[] {
	return [...new Set(words
		.filter((x) => (x.status === 'wrong' || x.status === 'missing') && !FUNCTION_WORDS.has(bare(x.w)) && rankOf(x.w) > IL.rareRank)
		// A REAL word typed close to it (resize for reside): another word was heard, so ask "misheard or misspelt?" instead.
		// A non-word typed close to a rare word (frount for frown) is the sound written down by a learner who does not know the word
		.filter((x) => !(x.typed && isWord(bare(x.typed)) && lev(bare(x.w), bare(x.typed)) / Math.max(x.w.length, 1) <= 0.5))
		// Only the ending differs (housemate for housemates): the word is known, its end was lost, whether or not the list has it
		.filter((x) => !(x.typed && endingOff(bare(x.w), bare(x.typed))))
		.map((x) => x.w))];
}

/**
 * One label for every missed word. `unknown`: words the learner does not know. `slow`: the word results of the
 * retry at 0.75x, when there is one (a word right there is "speed"). `typed`: what was typed, to find split words.
 */
export type Heard = 'spelling' | 'misheard';
/** Typed like any word, but never a listening miss */
const ARTICLES = new Set(['a', 'an', 'the']);
export function labelMisses(sentence: string, traps: Trap[], words: WordResult[], unknown: string[] = [], slow?: WordResult[] | null, typed = '', hinted: number[] = [], heard: Record<string, Heard> = {}): Miss[] {
	const known = new Set(unknown.map((u) => bare(u.toLowerCase())));
	const spans = trapSpans(sentence, traps);
	const split = typed ? splitAt(tokens(sentence), tokens(typed)) : new Set<number>();
	const linked = linkedAt(words);
	const n = words.length;
	const lostAt = words.map((x) => x.status === 'missing' || x.status === 'wrong');
	// Long sentence, the start right, the tail lost
	const cut = Math.ceil(n * 0.6);
	const overload = n >= IL.longSentence && lostAt.slice(0, cut).every((x) => !x) && lostAt.slice(cut).filter(Boolean).length >= 2;

	const out: Miss[] = [];
	words.forEach((x, idx) => {
		if (!lostAt[idx]) return;
		// a / an / the still have to be typed, but a lost article says nothing about the learner's ear
		if (ARTICLES.has(x.w.toLowerCase())) return;
		const trap = spans.find((s) => idx >= s.from && idx < s.to)?.trap;
		const w = bare(x.w);
		const t = x.typed ? bare(x.typed) : '';
		let label: Label;
		if (known.has(w)) label = 'vocab';
		// Fixed at 0.75x before the hint gave it away: heard once slower
		else if (slow && !hinted.includes(idx) && (slow[idx]?.status === 'ok' || slow[idx]?.status === 'typo')) label = 'speed';
		else if (trap) label = trap.kind;
		else if (split.has(idx) || linked.has(idx)) label = 'linking';
		else if (overload && idx >= cut) label = 'overload';
		else if (t && endingOff(w, t)) label = 'ending';
		else if (FUNCTION_WORDS.has(w)) label = 'weak';
		else if (t && !isWord(t) && t[0] === w[0] && soundKept(w, t) && lev(w, t) / Math.max(w.length, 1) <= 0.45) label = 'spelling';
		else if (t && lev(w, t) / Math.max(w.length, 1) <= 0.5) label = 'confusable';
		else label = 'sound';
		// The learner's own answer to "misheard or misspelt?" (asked only where letters cannot tell: see toConfirm)
		// The learner's own mark wins: "heard it, only misspelt" is spelling whatever the letters say; "heard another
		// word" turns a close non-word into sound and an unrecognised real word into confusable
		const h = heard[w];
		if (h === 'spelling' && t && label !== 'vocab') label = 'spelling';
		else if (h === 'misheard' && t && label === 'spelling') label = isWord(t) ? 'confusable' : 'sound';
		else if (h === 'misheard' && t && label === 'sound' && isWord(t)) label = 'confusable';
		const skill = (label === 'linking' && !trap && linked.get(idx)) || skillFor(label, x.w, x.typed || '', trap);
		out.push({ word: x.w, label, typed: x.typed, ...(skill ? { skill } : {}), ...(trap && label === trap.kind ? { real: trap.real, note: trap.note } : {}) });
	});
	return out;
}

/**
 * Misses where letters alone cannot say whether the learner misheard or only misspelt: the typed word is close to the
 * right one (labelled spelling or confusable, before the learner's answer). The learner is asked; `guess` is preselected.
 */
export function toConfirm(misses: Miss[]): { word: string; typed: string; guess: Heard }[] {
	const seen = new Set<string>();
	return misses.filter((m) => m.typed && (m.label === 'spelling' || m.label === 'confusable') && !seen.has(m.word) && seen.add(m.word))
		.map((m) => ({ word: m.word, typed: m.typed!, guess: m.label === 'spelling' ? 'spelling' : 'misheard' }));
}

/** The label that names a sentence: the most frequent listening one among its misses (vocab / spelling only when that is all) */
export function sentenceLabel(misses: Miss[]): Label | null {
	if (!misses.length) return null;
	const count = new Map<Label, number>();
	for (const m of misses) count.set(m.label, (count.get(m.label) || 0) + 1);
	const sorted = [...count.entries()].sort((a, b) => b[1] - a[1]);
	const listening = sorted.filter(([l]) => !NOT_LISTENING.includes(l));
	return (listening[0] || sorted[0])![0];
}

/** Grade of a Review card (same scale as lib/review.ts gradeOf): wrong Again, slow or 3+ listens Hard, 2nd listen Good, 1st Easy */
export function reviewGrade(correct: boolean, listens: number, slow: boolean) {
	if (!correct) return Rating.Again;
	if (slow || listens >= 3) return Rating.Hard;
	if (listens === 2) return Rating.Good;
	return Rating.Easy;
}

export { schedule, cardColumns };

/** A learner's first-round misses of the last 30 days by label, the most frequent first */
export async function labelCounts(database: any, userId: string): Promise<{ label: string; misses: number; lessons: number }[]> {
	// Go by go through the index (OFFSET 0 keeps it that way): joined flat, a long history read the whole results
	// table. A result is written while its go is open, so an older closed go has none of the 30 days.
	const { rows } = await database.raw(`
		SELECT l->>'label' AS label, count(*)::int AS misses, count(DISTINCT a.lesson_id)::int AS lessons
		FROM il_attempts a
		CROSS JOIN LATERAL (SELECT r.labels FROM il_results r
			WHERE r.attempt_id = a.id AND r.round = 1 AND r.date_created > now() - interval '30 days' OFFSET 0) r,
			jsonb_array_elements(r.labels) l
		WHERE a.user_id = ? AND (a.finished_at IS NULL OR a.finished_at > now() - interval '30 days')
		GROUP BY 1 ORDER BY 2 DESC`, [userId]);
	return rows;
}
