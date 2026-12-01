/**
 * Checking a typed sentence word by word, with nothing but the text: tokens, sameWord, diffWords, hintOf.
 * The web app runs a copy of this file to check Intensive tries in the browser (no request per check):
 * D:/MapListeningProject/scripts/sync-il-grade.mjs copies it, with wordRank.ts, to src/core/ilGrade/.
 * Keep it free of imports other than ./wordRank, and run that script after changing it.
 */
import { WORD_LIST } from './wordRank';

/** A sentence counts as heard when this share of its words is right */
export const RIGHT_RATIO = 0.85;


/** Lower case, curly quotes straight, punctuation off, words split on spaces and hyphens */
export function tokens(s: string): string[] {
	return String(s || '')
		.toLowerCase()
		.replace(/[‘’ʼ`]/g, "'")
		.replace(/[^a-z0-9'\s-]/g, ' ')
		.replace(/(^|\s)'+|'+(\s|$)/g, ' ')
		.split(/[\s-]+/)
		.filter(Boolean);
}

/** The form words are compared in: apostrophes dropped, so "didnt" = "didn't" */
export const bare = (w: string) => w.replace(/'/g, '');

const RANK = new Map<string, number>(WORD_LIST.split(' ').map((w, i) => [w, i + 1]));
/** Position of a word in the library (1 = most said), or Infinity */
export const rankOf = (w: string) => RANK.get(bare(w.toLowerCase())) ?? Infinity;
export const isWord = (w: string) => RANK.has(bare(w.toLowerCase())) || /^\d+$/.test(w);

/** Small words said weak and fast in connected speech */
export const FUNCTION_WORDS = new Set((
	'a an the and but or so if as at by for from in into of on to with up out about than then that this these those ' +
	'i me my you your he him his she her it its we us our they them their there here ' +
	'am is are was were be been being do does did have has had will would shall should can could may might must ' +
	'not no just very too also some any all what who when where how why which im youre hes shes were theyre ive youve weve ' +
	'theyve ill youll well theyll id youd hed wed theyd dont doesnt didnt cant couldnt wont wouldnt isnt arent wasnt werent ' +
	'hasnt havent hadnt shouldnt lets thats whats theres heres gonna wanna gotta'
).split(' '));

/** Words said the same way: typing one for the other is spelling, not listening */
const HOMOPHONES = [
	'their there theyre', 'to too two', 'your youre', 'its its', 'hear here', 'know no', 'knew new', 'write right rite',
	'weather whether', 'buy by bye', 'for four fore', 'one won', 'see sea', 'wear where ware', 'whose whos', 'weak week',
	'meet meat', 'piece peace', 'plain plane', 'break brake', 'flower flour', 'hour our', 'son sun', 'wait weight',
	'which witch', 'would wood', 'allowed aloud', 'mail male', 'pair pear', 'sale sail', 'tail tale', 'threw through',
	'brake break', 'principal principle', 'stationary stationery', 'complement compliment', 'cell sell', 'cent scent sent',
	'dear deer', 'die dye', 'fair fare', 'flew flu', 'grown groan', 'heal heel', 'hole whole', 'made maid', 'not knot',
	'pause paws', 'road rode', 'role roll', 'seen scene', 'some sum', 'steal steel', 'wail whale', 'way weigh', 'wine whine',
	'ate eight', 'be bee', 'blew blue', 'nose knows', 'passed past', 'rain reign', 'red read', 'tide tied', 'toe tow',
].map((g) => g.split(' '));
const sameSound = (a: string, b: string) => HOMOPHONES.some((g) => g.includes(a) && g.includes(b));

/** Two right ways to write one word (burnt / burned, colour / color): either is the word, not a slip */
const VARIANTS = [
	'burnt burned', 'learnt learned', 'dreamt dreamed', 'spelt spelled', 'spilt spilled', 'smelt smelled', 'leapt leaped', 'knelt kneeled',
	'spoilt spoiled', 'dwelt dwelled', 'ok okay', 'grey gray', 'towards toward', 'afterwards afterward', 'whilst while', 'amongst among',
	'travelled traveled', 'travelling traveling', 'cancelled canceled', 'labelled labeled', 'programme program', 'theatre theater', 'centre center',
	'metre meter', 'litre liter', 'fibre fiber', 'catalogue catalog', 'dialogue dialog', 'analogue analog', 'cheque check', 'tyre tire', 'mum mom',
].map((g) => g.split(' '));
/** British / American spellings: colour / color, realise / realize, analyse / analyze */
const variantOf = (a: string, b: string) => VARIANTS.some((g) => g.includes(a) && g.includes(b))
	|| [['our', 'or'], ['ise', 'ize'], ['ised', 'ized'], ['ising', 'izing'], ['isation', 'ization'], ['yse', 'yze'], ['ours', 'ors']]
		.some(([x, y]) => a.length > x!.length + 2 && ((a.endsWith(x!) && b === a.slice(0, -x!.length) + y) || (b.endsWith(x!) && a === b.slice(0, -x!.length) + y)));

/** Informal spellings a learner may type for what they heard */
const INFORMAL: Record<string, string[]> = {
	gonna: ['going', 'to'], wanna: ['want', 'to'], gotta: ['got', 'to'], kinda: ['kind', 'of'], sorta: ['sort', 'of'],
	lemme: ['let', 'me'], gimme: ['give', 'me'], dunno: ['dont', 'know'], outta: ['out', 'of'], cause: ['because'], cuz: ['because'],
};

/** Endings a word can lose or gain while the rest is heard: can / can't, walk / walked, protein / proteins */
const ENDINGS = ['s', 'es', 'ed', 'd', 't', 'nt', 'n', 'll', 're', 've', 'm', 'ing', 'er', 'ly'];
export const endingOff = (a: string, b: string) => {
	const [long, short] = a.length > b.length ? [a, b] : [b, a];
	return short.length >= 2 && long.startsWith(short) && ENDINGS.includes(long.slice(short.length));
};

export function lev(a: string, b: string): number {
	if (a === b) return 0;
	const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		let diag = prev[0]!;
		prev[0] = i;
		for (let j = 1; j <= b.length; j++) {
			const up = prev[j]!;
			prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
			diag = up;
		}
	}
	return prev[b.length]!;
}

/** Same word, or heard and written wrong (see the header); null = a miss */
export function sameWord(ref: string, typed: string): 'ok' | 'typo' | null {
	const a = bare(ref);
	const b = bare(typed);
	if (a === b || variantOf(a, b)) return 'ok';
	if (sameSound(a, b)) return 'typo';
	// A missing or extra ending (or another real word) is a listening miss, not a slip: "sens" for "sense" is only spelling
	if ((a.startsWith(b) || b.startsWith(a)) && (endingOff(a, b) || isWord(b))) return null;
	// Another real word was heard (than / then, live / leave): a miss
	if (isWord(b) && isWord(a)) return null;
	const d = lev(a, b);
	// Two letters swapped: "teh", "freind"
	if (a.length >= 3 && a.length === b.length && d <= 2 && [...a].sort().join('') === [...b].sort().join('')) return 'typo';
	// A slip that does not change the sound: a letter dropped or added (comunity, sens), a vowel letter for another.
	// A consonant letter for another (resize / reside) is another sound: a miss, not a slip.
	if (a.length >= 4 && d <= (a.length >= 8 ? 2 : 1) && soundKept(a, b)) return 'typo';
	return null;
}

const VOWEL_LETTERS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);
/** Keys next to each other on a QWERTY keyboard: a finger slip (phome for phone), not a mishearing */
const KEY_POS = new Map<string, [number, number]>(['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].flatMap((row, r) => [...row].map((c, i) => [c, [r, i + [0, 0.25, 0.75][r]!] as [number, number]])));
const nextKey = (a: string, b: string) => {
	const p = KEY_POS.get(a);
	const q = KEY_POS.get(b);
	return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1.1;
};
/** True when every difference between the two spellings is a letter added or dropped, a vowel letter in place of a vowel letter, or a neighbouring key */
export function soundKept(a: string, b: string): boolean {
	const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
	for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
	let i = a.length;
	let j = b.length;
	while (i > 0 && j > 0) {
		if (a[i - 1] === b[j - 1] && d[i]![j] === d[i - 1]![j - 1]) { i--; j--; }
		else if (d[i]![j] === d[i - 1]![j - 1]! + 1) {
			if (!(VOWEL_LETTERS.has(a[i - 1]!) && VOWEL_LETTERS.has(b[j - 1]!)) && !nextKey(a[i - 1]!, b[j - 1]!)) return false;
			i--; j--;
		} else if (d[i]![j] === d[i - 1]![j]! + 1) i--;
		else j--;
	}
	return true;
}

export type WordResult = { w: string; status: 'ok' | 'typo' | 'wrong' | 'missing'; typed?: string; /** a proper name: shown, never graded */ name?: boolean };
/** What the learner typed, word by word, judged without giving the sentence away: `gap` = words missing just before it */
export type TypedMark = { status: 'ok' | 'typo' | 'wrong' | 'extra'; gap: number };

/** Typed words, with informal spellings opened up ("gonna" -> going to) unless the sentence itself has them; `from` = index in what was typed */
function typedTokens(typed: string, R: string[]) {
	const out: { w: string; from: number }[] = [];
	const T = tokens(typed);
	for (let from = 0; from < T.length; from++) {
		const w = T[from]!;
		// The written sentence says "kinda" and the learner typed "kind of": the same thing heard, one word
		const shut = Object.entries(INFORMAL).find(([k, e]) => R.includes(k) && !R.includes(w) && e.length > 1 && e.every((x, n) => bare(T[from + n] || '') === x));
		if (shut) { out.push({ w: shut[0], from }); from += shut[1].length - 1; continue; }
		const open = INFORMAL[bare(w)];
		if (open && !R.includes(w)) open.forEach((x) => out.push({ w: x, from }));
		else out.push({ w, from });
	}
	return out;
}

/**
 * Proper names (Neil, London): a capital letter in the middle of a sentence. Not graded: nobody can know a spelling by ear,
 * so they are shown in the answer and never counted, marked or sent to the learner's misses. One flag per word of tokens(reference).
 */
export function nameFlags(reference: string): boolean[] {
	const out: boolean[] = [];
	let start = true;
	for (const raw of String(reference || '').split(/\s+/).filter(Boolean)) {
		const n = tokens(raw).length;
		if (!n) continue;
		const core = raw.replace(/^[^A-Za-z0-9]+/, '');
		const pronounI = /^I(['’]|$)/.test(core.replace(/[^A-Za-z0-9'’].*$/, ''));
		const name = !start && /^[A-Z]/.test(core) && !pronounI;
		for (let k = 0; k < n; k++) out.push(name);
		start = /[.?!…:]["'”’)]*$/.test(raw) && !/^(Mr|Mrs|Ms|Dr|St|Prof|Jr|Sr)\.$/.test(raw);
	}
	return out;
}

/** Word by word: the reference sentence against what was typed (an edit-distance alignment) */
export function diffWords(reference: string, typed: string): { words: WordResult[]; right: number; total: number; marks: TypedMark[]; tailGap: number } {
	const R = tokens(reference);
	const names = nameFlags(reference);
	const isName = (i: number) => names.length === R.length && !!names[i];
	const TT = typedTokens(typed, R);
	const T = TT.map((x) => x.w);
	// Costs: a word left out or added 2; a word typed for a close one (that / that's, kinda / kind) 2; for a very different
	// one 3. So "that's sound kind of" against "does that sound kinda" lines "sound" up with "sound" instead of pairing
	// every word with its neighbour.
	const cost = (i: number, j: number) => {
		if (sameWord(R[i]!, T[j]!)) return 0;
		const a = bare(R[i]!);
		const b = bare(T[j]!);
		return endingOff(a, b) || lev(a, b) / Math.max(a.length, b.length, 1) <= 0.5 ? 2 : 3;
	};
	const GAP = 2;
	const d: number[][] = Array.from({ length: R.length + 1 }, () => new Array(T.length + 1).fill(0));
	for (let i = 0; i <= R.length; i++) d[i]![0] = i * GAP;
	for (let j = 0; j <= T.length; j++) d[0]![j] = j * GAP;
	for (let i = 1; i <= R.length; i++) {
		for (let j = 1; j <= T.length; j++) {
			d[i]![j] = Math.min(d[i - 1]![j]! + GAP, d[i]![j - 1]! + GAP, d[i - 1]![j - 1]! + cost(i - 1, j - 1));
		}
	}
	const words: WordResult[] = [];
	const tStatus: TypedMark['status'][] = T.map(() => 'extra');
	const gapBefore = new Array(T.length + 1).fill(0);
	let i = R.length;
	let j = T.length;
	while (i > 0) {
		if (j > 0 && d[i]![j] === d[i - 1]![j - 1]! + cost(i - 1, j - 1)) {
			const s = isName(i - 1) ? 'ok' : sameWord(R[i - 1]!, T[j - 1]!);
			words.push(s === 'ok' ? { w: R[i - 1]!, status: s, ...(isName(i - 1) ? { name: true } : {}) } : { w: R[i - 1]!, status: s || 'wrong', typed: T[j - 1]! });
			tStatus[j - 1] = s || 'wrong';
			i--; j--;
		} else if (d[i]![j] === d[i - 1]![j]! + GAP) {
			if (isName(i - 1)) words.push({ w: R[i - 1]!, status: 'ok', name: true });
			else { words.push({ w: R[i - 1]!, status: 'missing' }); gapBefore[j]++; }
			i--;
		} else {
			j--; // an extra typed word: not counted against the learner
		}
	}
	words.reverse();
	// Back to the words as typed (an opened-up "gonna" is one word for the learner): the worst of its parts
	const worst = ['ok', 'typo', 'extra', 'wrong'] as const;
	const n = tokens(typed).length;
	const marks: TypedMark[] = Array.from({ length: n }, () => ({ status: 'ok' as TypedMark['status'], gap: 0 }));
	TT.forEach((x, k) => {
		const m = marks[x.from]!;
		if (worst.indexOf(tStatus[k]!) > worst.indexOf(m.status as any)) m.status = tStatus[k]!;
		m.gap += gapBefore[k];
	});
	const tailGap = n ? gapBefore[T.length] : R.length;
	const graded = words.filter((x) => !x.name);
	const right = graded.filter((x) => x.status === 'ok' || x.status === 'typo').length;
	return { words, right, total: graded.length, marks, tailGap };
}

export const isRight = (r: { right: number; total: number }) => r.total > 0 && r.right / r.total >= RIGHT_RATIO;

/**
 * The hint after a wrong check: the sentence as stars only, one star per letter, punctuation kept ("**** *** ****?").
 * No word is shown, so a fix at 0.75x is a real listen, not a copy. null when nothing is missed.
 */
export function hintOf(reference: string, words: WordResult[]): string[] | null {
	if (!words.some((x) => x.status === 'wrong' || x.status === 'missing')) return null;
	// A word the learner already got right is shown; the rest is stars, one per letter (nothing new is revealed)
	let seen = 0;
	return String(reference || '').split(/\s+/).filter(Boolean).map((w) => {
		const n = tokens(w).length;
		const part = words.slice(seen, seen + n);
		seen += n;
		const right = n > 0 && part.every((x) => x.status === 'ok' || x.status === 'typo');
		return right ? w : w.replace(/[A-Za-z0-9]/g, '*');
	});
}
