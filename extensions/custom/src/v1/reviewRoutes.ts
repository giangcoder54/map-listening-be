/**
 * The daily review, one session for every kind of card (spec: "Intensive: ôn tập theo loại lỗi").
 *
 *   GET  /daily-review                    ?size=25&kinds=word  the learner's day (kinds: only these, e.g. the words a Level session reviews): cards due (words, sound patterns, pairs, spelling, sentences),
 *                                         each as one exercise; `prompt` = the popup is due (once a day), `compact` = three "later"s in a row
 *   GET  /daily-review/status             {total, minutes, prompt, compact, skips} without building a session: what the popup asks on every page load
 *   POST /daily-review/answer             { kind, id, choice?, token?, typed?, heard?, heard_token?, gotit?, listens?, slow?, ms? } -> right or not, what to learn from it
 *   POST /daily-review/suspend            { kind, id }   "known, don't ask again": the card leaves review, nothing is deleted
 *   POST /daily-review/prompted           { action: 'shown' | 'later' | 'started' }   the popup was shown / answered
 *   (the popup itself reads its question from GET /me/engagement `review`, no request of its own)
 *   POST /daily-review/spots              { attempt_id, op: add|remove|state, only?: [i], items: [{ kind, text, other?, sentence_n, real?, note?, skill?, wrong? }] }
 *                                         the missed spots of an Intensive result, one card each: -> { states: [in|out|kept|none] }, aligned with items
 *                                         (kept = already saved from another passage, never removed here)
 *
 * An exercise is easy first and harder as the learner gets it right (right_streak):
 *   0  hear it, choose among 2-3        1  hear it in another voice, choose        2+  hear it, type the word or phrase
 * Pairs are always a choice of two, spelling is always typed, a sentence is "got it / not yet". A review of any card is a
 * row of review_log. The answer is never sent: a choice is checked against `token`, a typed answer on the server.
 */
import { coverOf } from '../lib/burnedSubs';
import { declareKnownSense } from '../lib/senseReview';
import { createHash } from 'node:crypto';
import { wordKey } from '../lib/dict';
import { diffWords, FUNCTION_WORDS, isRight, rankOf, reviewGrade, sameWord, schedule, cardColumns, tokens } from '../lib/intensive';
import { UUID_RE, answerOf } from '../lib/lessons';
import { QUESTION_ISSUES, type IssueDelivery } from '../lib/issueDelivery';
import { targetOf } from '../lib/runs';
import { mixUps } from '../lib/mixups';
import { masteryOf } from '../lib/review';
import { readClips, wrongOf } from './lessonRoutes';
import { heardIn, keepWord, meaningChoices, newWordsLeft, pickWords, wordQuestions } from '../lib/level/levelWords';
import { otherPlace, wordRecall } from '../lib/wordRecall';
import { recordRecall } from '../lib/senseListening';
import { cleanIpa, meaningFor, meaningPool, shorten } from '../lib/meanings';
import { withSense } from '../lib/savedWords';
import { recordPractice, vnDay } from '../lib/gems/xp';
import { CAP, KINDS, SECONDS, reviewPrompt, type Kind } from '../lib/reviewDue';

const clean = (v: unknown, max = 600) => String(v ?? '').slice(0, max);
/** Every card's schedule is a row of review_cards (user, kind, ref_id); what the card is about is in its own table */
const CONTENT: Partial<Record<Kind, string>> = { word: 'user_words', pattern: 'il_cards', pair: 'il_cards', spell: 'il_cards' };
/** A split structure's gap as it is saved (lib/dict.ts), and the most characters said between its two parts */
const GAP = ' ... ';
const GAP_MAX = 80;
/** The database pattern of a phrase: a split structure = its parts in order within one line */
const phraseRe = (f: string) => f.split(GAP).map(regexSafe).join(`\\M.{0,${GAP_MAX}}?\\m`);
const regexSafe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]").replace(/ /g, '\\s+');
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
const lev = (a: string, b: string) => {
	const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
	for (let j = 1; j <= b.length; j++) d[0]![j] = j;
	for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
	return d[a.length]![b.length]!;
};

export function registerReviewRoutes(router: any, context: any) {
	const { database, logger } = context;
	const secret = String(process.env.SECRET || process.env.KEY || 'guidelingo-review');
	const tag = (id: string, w: string) => createHash('sha1').update(`${secret}|${id}|${w.toLowerCase()}`).digest('hex').slice(0, 12);
	const wrap = (what: string, handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			return await handler(req, res);
		} catch (error: any) {
			logger?.error?.(`[daily-review] ${what} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	// The subtitle-line index (migration 2026-11-27) follows every write to source_videos by trigger; this once-a-start call only fills it
	// the first time (or repairs it) and takes milliseconds when there is nothing to do.
	setTimeout(() => void database.raw('SELECT refresh_transcript_lines()').catch((e: unknown) => logger?.warn?.(`[daily-review] transcript_lines refresh failed: ${String(e)}`)), 5000).unref?.();
	const userOf = (req: any) => (req.accountability?.user as string | undefined) || null;

	/** Lines of the published, hand-made transcripts where a phrase is said, kept for an hour: one scan of every transcript costs about a
	 *  second, so a session asks for all its phrases at once (`warm`) and the exercises then pick from memory. */
	type Line = { video_id: string; start: number; end: number; text: string };
	const lineCache = new Map<string, { at: number; lines: Line[] }>();
	const LINE_TTL = 60 * 60 * 1000;
	const groupKey = (forms: string[]) => forms.map((f) => f.toLowerCase()).sort().join('|');
	/** The word of a phrase the index can look up: its longest run of letters (the lines found are then checked against the whole phrase) */
	const lookup = (forms: string[]) => [...new Set(forms.map((f) => (f.toLowerCase().match(/[a-z]+/g) || []).sort((x, y) => y.length - x.length)[0]).filter(Boolean))].join(' | ');
	const scan = async (groups: string[][]) => {
		const todo = groups.filter((g) => { const hit = lineCache.get(groupKey(g)); return !hit || Date.now() - hit.at > LINE_TTL; });
		await Promise.all(todo.map(async (g) => {
			const q = lookup(g);
			let lines: Line[] = [];
			let at = Date.now();
			try {
				if (q) {
					const re = `\\m(${g.map(phraseRe).join('|')})\\M`;
					const { rows } = await database.raw(`
						SELECT video_id, start_ms AS start, end_ms AS "end", text FROM transcript_lines
						WHERE tsv @@ to_tsquery('simple', ?) AND text ~* ? AND end_ms - start_ms BETWEEN 1200 AND 8000
						ORDER BY random() LIMIT 40`, [q, re]);
					lines = rows as Line[];
				}
			} catch (e) {
				logger?.warn?.(`[daily-review] line lookup failed: ${String(e)}`);
				at = Date.now() - LINE_TTL + 60_000; // try again in a minute
			}
			lineCache.set(groupKey(g), { at, lines });
		}));
		if (lineCache.size > 2000) for (const k of [...lineCache.keys()].slice(0, 500)) lineCache.delete(k);
	};
	/** A line of another video where the phrase is said */
	const libraryLine = async (forms: string[], notVideo: string | null) => {
		await scan([forms]);
		const lines = lineCache.get(groupKey(forms))?.lines || [];
		const pick = lines.filter((l) => l.video_id !== notVideo);
		return pick.length ? pick[Math.floor(Math.random() * pick.length)] : undefined;
	};
	/** The subtitle line of a clip (the published, hand-made transcripts), for a clip saved without its text */
	const lineAt = async (videoId: string, startMs: number) => {
		const row = await database('transcript_lines').select('text').where('video_id', videoId).whereRaw('abs(start_ms - ?) < 600', [startMs]).orderByRaw('abs(start_ms - ?)', [startMs]).first().catch(() => null);
		return row?.text ? String(row.text) : '';
	};
	/** The line with the phrase left out, for typing it in */
	const blank = (text: string, forms: string[]): { before: string; mid?: string; after: string; letters: number } => {
		const m = new RegExp(`(^|[^A-Za-z'’])(${forms.filter((f) => !f.includes(GAP)).map(regexSafe).join('|') || '(?!)'})(?![A-Za-z'’])`, 'i').exec(text);
		if (m) {
			const at = m.index + m[1]!.length;
			return { before: text.slice(0, at), after: text.slice(at + m[2]!.length), letters: m[2]!.replace(/\s+/g, ' ').length };
		}
		// A split structure: two blanks, with what is said between them
		for (const f of forms.filter((x) => x.includes(GAP))) {
			const [a, b] = f.split(GAP).map(regexSafe);
			const g = new RegExp(`(^|[^A-Za-z'’])(${a})(?![A-Za-z'’])([^]{0,${GAP_MAX}}?)(?<![A-Za-z'’])(${b})(?![A-Za-z'’])`, 'i').exec(text);
			if (!g) continue;
			const at = g.index + g[1]!.length;
			return { before: text.slice(0, at), mid: g[3]!, after: text.slice(at + g[2]!.length + g[3]!.length + g[4]!.length), letters: g[2]!.length + g[4]!.length };
		}
		return { before: text, after: '', letters: 0 };
	};
	/** Wrong answers that could be heard for the word: common words that start alike and are near in length and spelling
	 *  (reside: realize, reserve). The common words are the ones with a meaning in word_meanings, held in memory for an hour. */
	let common: { at: number; words: string[] } | null = null;
	const commonWords = async () => {
		if (common && Date.now() - common.at < LINE_TTL) return common.words;
		const words: string[] = await database('word_meanings').where({ common: true, ord: 1 }).whereRaw("word ~ '^[a-z]{3,}$'").distinct('word').pluck('word').then((ws: string[]) => ws.filter((w) => rankOf(w) <= 12000)).catch(() => []);
		common = { at: Date.now(), words };
		return words;
	};
	const lookAlikes = async (word: string, n = 2) => {
		const w = word.toLowerCase();
		const skip = (x: string) => x === w || x.startsWith(w) || w.startsWith(x);
		const all = await commonWords();
		let pool: string[] = [];
		// Three letters alike first, two when that leaves too few
		for (const len of [3, 2]) {
			if (pool.length >= 6) break;
			pool = all.filter((x) => x.startsWith(w.slice(0, len)) && Math.abs(x.length - w.length) <= 2 && !skip(x));
		}
		if (pool.length < n) {
			const rows = await database('il_sentences_v').select('text').orderByRaw('random()').limit(60);
			pool = [...new Set<string>(rows.flatMap((r: any) => tokens(r.text)).filter((x: string) => /^[a-z]{3,}$/.test(x) && !skip(x) && Math.abs(x.length - w.length) <= 2))];
		}
		// Near in spelling first; among the near ones, a few at random so the same two are not always offered
		const ranked = pool.sort((a, b) => lev(a, w) - lev(b, w));
		return shuffle(ranked.slice(0, Math.max(n * 4, 8))).slice(0, n).sort((a, b) => lev(a, w) - lev(b, w));
	};

	/** Another word of the sentence in its place: wrong sentences that are only a little off (a word heard as one that sounds like it) */
	const nearSentences = async (text: string, n = 2) => {
		const parts = text.split(/([A-Za-z']+)/);
		const spots = shuffle(parts.map((p, i) => ({ p, i })).filter(({ p, i }) => i % 2 === 1 && p.length >= 4 && !FUNCTION_WORDS.has(p.toLowerCase())));
		const out: string[] = [];
		const used = new Set<number>();
		for (const { p, i } of spots) {
			if (out.length >= n) break;
			const [alt] = await lookAlikes(p, 1);
			if (!alt || used.has(i)) continue;
			used.add(i);
			const swap = p[0] === p[0]!.toUpperCase() ? alt[0]!.toUpperCase() + alt.slice(1) : alt;
			out.push(parts.map((x, j) => (j === i ? swap : x)).join(''));
		}
		return out;
	};
	/** The first letter of every word and a dot for each of the others: "T··· w·· i·· ..." */
	const firstLetters = (text: string) => text.replace(/([A-Za-z])([A-Za-z']*)/g, (_m, a: string, b: string) => a + '·'.repeat(b.length));
	/** Wrong answers for "what does it mean": the meanings of other words in the same language and part of speech as the right one
	 *  (all of them one-line senses of the same kind, so the right one does not stand out) */
	const wrongMeanings = async (right: string, pos: string | null, lang: string, n = 2) => {
		const r = right.toLowerCase();
		const ok = (m: string) => m && m.toLowerCase() !== r && !m.toLowerCase().includes(r) && !r.includes(m.toLowerCase());
		const out: string[] = [];
		for (const m of shuffle(await meaningPool(database, lang, pos))) { if (ok(m) && !out.includes(m)) out.push(m); if (out.length >= n) break; }
		return out;
	};

	/** A form's clip to ask now: a random one of its published clips (never the same one twice by plan), with the part to hear
	 *  and the wrong answers heard for it. `ref` picks a given clip (the answer is checked against the clip that was shown). */
	const formClip = async (lessonId: string, ref?: string) => {
		const rows = (await readClips(database, [lessonId])).filter((c: any) => (ref ? c.id === ref : ['core', 'voice', 'pool'].includes(c.role)) && c.youtube_video_id && c.start_ms != null && c.end_ms != null && c.transcript);
		if (!rows.length) return null;
		const row = ref ? rows[0]! : rows[Math.floor(Math.random() * rows.length)]!;
		const lesson = await database('listening_lessons').select('text').where('id', lessonId).first();
		const answer = answerOf(row, lesson?.text || '', 'per_clip');
		const focus = String(row.focus_text || '').trim() || null;
		const target = targetOf({ answer, focus });
		const own = wrongOf(row);
		// a 'sentence' clip keeps loose words to build the sentence with, not whole wrong answers: it is typed
		const wrong = (row.challenge_mode === 'sentence' ? [] : own.length ? own : mixUps(target)).filter((w: string) => w.toLowerCase() !== target.toLowerCase());
		return { row, target, wrong, lesson };
	};

	/** The line a saved word is heard in: its own the first time, then another video's (null: none with text) */
	const wordLine = async (r: any, streak: number): Promise<Line | null> => {
		const forms = [r.word, ...(r.forms || [])];
		const own = r.video_id && r.start_ms != null ? { video_id: r.video_id, start: r.start_ms, end: r.end_ms ?? r.start_ms + 3000, text: r.example || '' } : null;
		// A word of several meanings: only where it was saved, another video may mean something else
		if (r.senses > 1) return own && !own.text ? { ...own, text: await lineAt(own.video_id, own.start) } : own;
		let line = streak >= 1 || !own ? ((await libraryLine(forms, r.video_id)) || own) : own;
		if (line && !line.text) line = { ...line, text: await lineAt(line.video_id, line.start) };
		if (line && !line.text) line = (await libraryLine(forms, r.video_id)) || line;   // no text to show with the clip: another clip that has it
		return line || null;
	};
	/** The row's meaning as a choice: the one it was saved by (lib/savedWords.ts), the dictionary's for a word the lexicon lacks. One casing and no full stop, so the look never gives the answer away (as lib/level/levelWords.ts) */
	const tidy = (m: string) => m.trim().replace(/\.+$/, '').replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase());
	const wordMeaning = async (r: any, lang: string) => {
		if (r.of) return { meaning: tidy(r.of.short), pos: r.of.pos };
		const found = await meaningFor(database, r.word, lang);
		const saved = lang.startsWith('vi') && r.meaning ? String(r.meaning) : '';
		return { meaning: tidy((saved && shorten(saved)) || found?.short || (r.meaning ? shorten(String(r.meaning)) : '')), pos: found?.pos ?? null };
	};
	/** Vietnamese: the new words stage's pool (lib/level/levelWords.ts), common meanings of the same part of speech;
	 *  another language, or a word the lexicon does not have: the dictionary's meanings */
	const wrongFor = async (word: string, meaning: string, pos: string | null, lang: string, n = 2) => {
		const lexicon = lang.startsWith('vi') ? await meaningChoices(database, word, meaning) : null;
		return (lexicon && lexicon.length >= 2 ? lexicon : await wrongMeanings(meaning, pos, lang, n)).map(tidy).filter((w: string) => w.toLowerCase() !== meaning.toLowerCase());
	};

	/** One due card as the exercise the learner sees now. The harder the streak, the less is given:
	 *  word      always heard and typed, in one of three ways (lib/wordRecall.ts)
	 *  sentence  0 hear it, choose the sentence       1 hear it, type it (first letters given)   2+ hear it, type it */
	const exercise = async (kind: Kind, r: any, userId: string, lang: string) => {
		const streak = Number(r.right_streak) || 0;
		const id = (kind === 'sentence' ? r.sentence_id : kind === 'form' ? r.lesson_id : kind === 'clip' ? r.clip_id : r.id) as string;
		const base = { kind, id, streak };
		// form: any clip of the lesson · clip: the one clip that was missed
		if (kind === 'form' || kind === 'clip') {
			const picked = kind === 'clip' ? await formClip(r.lesson_id, id) : await formClip(id);
			if (!picked) return null;
			const { row, target, wrong } = picked;
			const plain = String(row.transcript || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
			const clip = { video_id: row.youtube_video_id, start: row.start_ms, end: row.end_ms };
			const shown = { ...base, ref: row.id as string, clip, ...blank(plain, [target]) };
			if (streak < 2 && wrong.length) return { ...shown, mode: 'choose', prompt: 'phrase', options: shuffle([target, ...wrong.slice(0, 2)]), token: tag(id, target) };
			return { ...shown, mode: 'type', prompt: 'phrase' };
		}
		if (kind === 'sentence') {
			const s = await database('il_sentences_v as s').join('il_lessons as l', 'l.id', 's.lesson_id').join('source_videos as sv', 'sv.id', 'l.source_video_id')
				.select('s.text', 's.start_ms', 's.end_ms', 'sv.youtube_video_id as video_id').where('s.id', r.sentence_id).first();
			if (!s) return null;
			const clip = { video_id: s.video_id, start: s.start_ms, end: s.end_ms };
			if (streak === 0) {
				const wrong = await nearSentences(s.text);
				if (wrong.length >= 1) return { ...base, mode: 'choose', prompt: 'sentenceChoose', clip, options: shuffle([s.text, ...wrong]), token: tag(id, s.text) };
			}
			return { ...base, mode: 'type', prompt: 'sentenceType', clip, ...(streak <= 1 ? { hint: firstLetters(s.text) } : {}) };
		}
		if (kind === 'word') {
			const w = await wordRecall(database, r, userId, lang, { find: (n) => wordLine(r, n), meaningOf: () => wordMeaning(r, lang), wrongOf: (m, pos) => wrongFor(r.word, m, pos, lang, 3) });
			// The page checks what is typed (as every practice answer); the tokens let the server check it again
			return { ...base, mode: 'gap', ...w, options: shuffle(w.options), token: w.options.length ? tag(id, w.meaning!) : undefined, heard_token: tag(id, `heard:${w.heard}`),
				place_token: w.place ? tag(id, `place:${w.style}:${w.place}`) : undefined };
		}
		// pattern / pair / spell: the sentence the learner missed it in
		const sentence = r.sentence_id ? await database('il_sentences_v').select('text').where('id', r.sentence_id).first() : null;
		const own = r.video_id && r.start_ms != null ? { video_id: r.video_id, start: r.start_ms, end: r.end_ms ?? r.start_ms + 3000, text: sentence?.text || '' } : null;
		if (kind === 'pair') {
			const [a, b] = (Array.isArray(r.options) ? r.options : []).map(String);
			if (!a || !b) return null;
			// The word said: the sentence's own, or the other one of the pair heard in another video; decided by the card and the day
			const dayPick = createHash('sha1').update(`${id}|${vnDay()}`).digest()[0]! % 2 === 0;
			const ownWord = String(r.real || a);
			const otherWord = ownWord === a ? b : a;
			let said = dayPick ? ownWord : otherWord;
			let line: any = said === ownWord ? own : await libraryLine([said], r.video_id);
			if (!line) { said = ownWord; line = own; }
			if (!line) return null;
			return { ...base, mode: 'choose', prompt: 'pair', clip: { video_id: line.video_id, start: line.start, end: line.end }, ...(line.text ? blank(line.text, [said]) : {}), options: shuffle([a, b]), token: tag(id, said) };
		}
		const forms = [r.shown];
		const line = streak >= 1 && kind === 'pattern' ? ((await libraryLine(forms, r.video_id)) || own) : own;
		if (!line) return null;
		const clip = { video_id: line.video_id, start: line.start, end: line.end };
		if (kind === 'pattern' && streak < 2) {
			const wrong: string[] = (Array.isArray(r.options) ? r.options : []).map(String).filter((w: string) => w && w.toLowerCase() !== r.shown.toLowerCase()).slice(0, 2);
			if (wrong.length) return { ...base, mode: 'choose', prompt: 'phrase', clip, ...(line.text ? blank(line.text, forms) : {}), options: shuffle([r.shown, ...wrong]), token: tag(id, r.shown) };
		}
		return { ...base, mode: 'type', prompt: kind === 'spell' ? 'spell' : 'phrase', clip, ...(line.text ? blank(line.text, forms) : {}) };
	};

	/** Cards (review_cards rows) of a kind, as the exercises read them: the card's schedule with what it is about
	 *  (a word, a pattern...). `id` is the content's id; a sentence card has `sentence_id`, a form card `lesson_id`. */
	const withContent = async (kind: Kind, cards: any[], lang = 'vi') => {
		const table = CONTENT[kind];
		if (kind === 'clip') {
			const rows = cards.length ? await database('listening_clips').whereIn('id', cards.map((c) => c.ref_id)).select('id', 'lesson_id') : [];
			const lessonOf = new Map<string, string>(rows.map((x: any) => [x.id, x.lesson_id]));
			return cards.flatMap((c) => (lessonOf.get(c.ref_id) ? [{ ...c, clip_id: c.ref_id, lesson_id: lessonOf.get(c.ref_id) }] : []));
		}
		const rows = table && cards.length ? await database(table).whereIn('id', cards.map((c) => c.ref_id)) : [];
		const byId = new Map<string, any>((kind === 'word' ? await withSense(database, rows, lang) : rows).map((r: any) => [r.id, r]));
		return cards.flatMap((c) => {
			if (kind === 'sentence') return [{ ...c, sentence_id: c.ref_id }];
			if (kind === 'form') return [{ ...c, lesson_id: c.ref_id }];
			const r = byId.get(c.ref_id);
			return r ? [{ ...c, ...r }] : [];
		});
	};
	/** One card of the learner, schedule and content together (null: none) */
	const cardRow = async (kind: Kind, id: string, userId: string, lang = 'vi') => {
		const card = await database('review_cards').where({ user_id: userId, kind, ref_id: id }).first();
		return card ? (await withContent(kind, [card], lang))[0] ?? null : null;
	};
	const cardWhere = (kind: Kind, id: string, userId: string) => ({ user_id: userId, kind, ref_id: id });

	/** The cards due now, per kind, oldest first */
	const due = async (userId: string, lang: string, kinds: readonly Kind[] = KINDS) => {
		const live = (kinds: Kind[], limit: number) => database('review_cards').where('user_id', userId).whereIn('kind', kinds)
			.where('due', '<=', database.fn.now()).whereNull('suspended_at').orderBy('due').limit(limit);
		const entries = await Promise.all(kinds.map(async (k) => [k, await withContent(k, await live([k], CAP[k] + 20), lang)] as const));
		return Object.fromEntries(entries) as Record<Kind, any[]>;
	};

	/** The popup's question, answered without building a session: how many cards are due (as many as a session would hold), is it
	 *  time to ask (once a day, not after three "later"s in a row), or is it the slim bar. Three counts and one read of the user. */
	router.get('/daily-review/status', wrap('status', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const size = Math.max(1, Math.min(60, Number(req.query?.size) || 25));
		return res.json({ success: true, data: (await reviewPrompt(database, userId, size)).review });
	}));

	/** "Review now" of My words: the words due, in the shape of a new word of a Level session, so the page teaches them with the
	 *  same steps (web components/level/NewWords.vue). Answers go to /daily-review/answer, kind 'word'.
	 *  Nothing due: the words due soonest, to review ahead (`early`; a right answer then moves no date). */
	router.get('/words/review', wrap('words', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const lang = clean(req.query?.lang, 8) || 'vi';
		let rows = (await due(userId, lang, ['word'])).word.slice(0, CAP.word);
		const early = !rows.length;
		// Ahead of the date: the words reviewed longest ago (never first), so round after round goes through them all
		if (early) rows = await withContent('word', await database('review_cards as c').where({ 'c.user_id': userId, 'c.kind': 'word' }).whereNull('c.suspended_at')
			.select('c.*').orderByRaw("(SELECT max(g.date_created) FROM review_log g WHERE g.user_id = c.user_id AND g.card_kind = 'word' AND g.card_id = c.ref_id) ASC NULLS FIRST").orderBy('c.due').limit(CAP.word), lang);
		await scan(rows.map((r: any) => [r.word, ...(r.forms || [])])).catch((e: unknown) => logger?.warn?.(`[daily-review] library scan failed: ${String(e)}`));
		const items = await Promise.all(rows.map(async (r: any) => {
			// Another video known to say this very meaning, one not met yet first; else the sentence saved, or any video that says the word
			const known = Number(r.right_streak) >= 1 ? await otherPlace(database, r, userId, lang) : null;
			const line = known ? { video_id: known.video_id, start: known.start, end: known.end, text: known.line! } : await wordLine(r, Number(r.right_streak) || 0);
			const { meaning, pos } = await wordMeaning(r, lang);
			const wrong = meaning ? (await wrongFor(r.word, meaning, pos, lang, 3)).slice(0, 3) : [];
			const options = shuffle(meaning ? [meaning, ...wrong] : []).map((text, i) => ({ id: `o${i}`, text }));
			// A word with no video at all is read by the browser: its example, else the word
			return {
				id: r.id, video_id: line?.video_id || '', start: line?.start ?? 0, end: line?.end ?? 0, prompt: '',
				word: r.shown, ipa: cleanIpa(r.ipa) || null, meaning, pos, line: line?.text || r.example || r.shown,
				heard_as: heardIn(line?.text || r.example || r.shown, [r.shown, r.word, ...(r.forms || [])]),
				line_tr: null, before: null, options, answer_id: options.find((o) => o.text === meaning)?.id ?? '', explain: null, answered: false,
				...(known ? { place: known.id, place_token: tag(r.id, `place:learn:${known.id}`) } : {}),
			};
		}));
		const ids = [...new Set(items.map((i) => i.video_id).filter(Boolean))];
		const covers = new Map((ids.length ? await database('source_videos').whereIn('youtube_video_id', ids).where('has_burned_subs', true).select('youtube_video_id', 'has_burned_subs', 'burned_subs_band') : [])
			.map((v: any) => [v.youtube_video_id, coverOf(v)]));
		return res.json({ success: true, data: { early, items: items.map((i) => ({ ...i, burned: covers.get(i.video_id) ?? false })) } });
	}));

	/** "Learn new words" of My words: words the learner does not have yet, at their Level, picked and asked as the new words
	 *  stage of a Level session does (lib/level/levelWords.ts). A word joins My words once it has been learnt. */
	const NEW_ROUND = 5;
	const newWords = async (userId: string, lang: string, n: number, not: string[] = []) => {
		const level = Number((await database('learner_profile').where('user_id', userId).first('level'))?.level) || 5;
		const ids = (await pickWords(database, userId, level, [], n + not.length)).filter((id) => !not.includes(id)).slice(0, n);
		const found = await wordQuestions(database, ids, lang);
		return ids.flatMap((id) => { const q = found.get(id); if (!q) return []; const { family: _f, title: _t, ...question } = q; return [{ ...question, said: null, proof: null, answered: false }]; });
	};
	router.get('/words/new', wrap('new words', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		// A round is never more than what is left of the day's limit
		const left = await newWordsLeft(database, userId);
		const items = left ? await newWords(userId, clean(req.query?.lang, 8) || 'vi', Math.min(NEW_ROUND, left)) : [];
		return res.json({ success: true, data: { items, left } });
	}));
	router.post('/words/new/learnt', wrap('new word learnt', async (req, res) => {
		const userId = userOf(req);
		const id = String(req.body?.id || '');
		const senseId = req.body?.sense_id;
		if (!userId || !UUID_RE.test(id) || (senseId != null && (typeof senseId !== 'string' || !UUID_RE.test(senseId)))) {
			return res.status(400).json({ success: false, message: 'Bad request' });
		}
		const result = await keepWord(database, userId, id, senseId ?? undefined, true);
		if (result === 'limit') return res.status(409).json({ success: false, message: 'Daily new word limit reached' });
		if (result === 'unavailable') return res.status(409).json({ success: false, message: 'Word example is no longer available' });
		return res.json({ success: true, data: null });
	}));
	/** "I know this word": not taught now or later; `question` is the one that takes its place (null: none left) */
	router.post('/words/new/known', wrap('new word known', async (req, res) => {
		const userId = userOf(req);
		const id = String(req.body?.id || '');
		if (!userId || !UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad request' });
		const place = await database('lex_occurrences').where('id', id).first('sense_id');
		if (place?.sense_id) await declareKnownSense(database, userId, place.sense_id);
		const not = (Array.isArray(req.body?.not) ? req.body.not : []).map(String).filter((x: string) => UUID_RE.test(x)).slice(0, 20);
		const [question] = await newWordsLeft(database, userId) ? await newWords(userId, clean(req.body?.lang, 8) || 'vi', 1, not) : [];
		return res.json({ success: true, data: { question: question ?? null } });
	}));

	router.get('/daily-review', wrap('session', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const size = Math.max(1, Math.min(60, Number(req.query?.size) || 25));
		const lang = clean(req.query?.lang, 8) || 'vi';
		const only = String(req.query?.kinds || '').split(',').filter((k): k is Kind => (KINDS as readonly string[]).includes(k));
		const kinds: readonly Kind[] = only.length ? only : KINDS;
		const by = await due(userId, lang, kinds);
		const total = kinds.reduce((n, k) => n + by[k].length, 0);
		// Round-robin over the kinds, each within its cap, so a session mixes them (never many of one kind in a row)
		const queues = kinds.map((k) => by[k].slice(0, CAP[k]).map((r) => ({ k, r })));
		const picked: { k: Kind; r: any }[] = [];
		while (picked.length < size && queues.some((q) => q.length)) for (const q of queues) { const x = q.shift(); if (x && picked.length < size) picked.push(x); }
		// One scan of the transcripts for every phrase the session needs from other videos
		await scan(picked.flatMap(({ k, r }): string[][] => {
			const streak = Number(r.right_streak) || 0;
			if (k === 'word' && streak >= 1) return [[r.word, ...(r.forms || [])]];
			if (k === 'pattern' && streak >= 1) return [[r.shown]];
			if (k === 'pair') return (Array.isArray(r.options) ? r.options : []).map((o: unknown) => [String(o)]);
			return [];
		})).catch((e: unknown) => logger?.warn?.(`[daily-review] library scan failed: ${String(e)}`));
		const items = (await Promise.all(picked.map(({ k, r }) => exercise(k, r, userId, lang).catch(() => null)))).filter(Boolean);
		// Where each clip is from: the learner can open the video, and say which one is wrong
		const ids = [...new Set(items.map((i: any) => i.clip.video_id))];
		const titles: Record<string, string> = Object.fromEntries((ids.length ? await database('source_videos').select('youtube_video_id', 'title').whereIn('youtube_video_id', ids) : []).map((t: any) => [t.youtube_video_id, t.title]));
		for (const i of items as any[]) i.clip.title = titles[i.clip.video_id] || null;
		const u = await database('directus_users').where('id', userId).first('review_prompted_on', 'review_skips');
		const today = vnDay();
		const shownOn = u?.review_prompted_on ? new Date(u.review_prompted_on).toISOString().slice(0, 10) : null;
		const skips = Number(u?.review_skips) || 0;
		const minutes = Math.max(1, Math.round(picked.reduce((n, { k }) => n + SECONDS[k], 0) / 60));
		return res.json({ success: true, data: { total: items.length, due: total, minutes, items, prompt: items.length > 0 && shownOn !== today && skips < 3, compact: items.length > 0 && skips >= 3, skips } });
	}));

	router.post('/daily-review/prompted', wrap('prompted', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const action = req.body?.action;
		// 'shown': the popup came up, so it is not asked again today (any device); the "later" count is left as it is
		if (action === 'shown') {
			await database('directus_users').where('id', userId).update({ review_prompted_on: vnDay() });
			return res.json({ success: true, data: null });
		}
		const later = action === 'later';
		const u = await database('directus_users').where('id', userId).first('review_skips');
		await database('directus_users').where('id', userId).update({ review_prompted_on: vnDay(), review_skips: later ? (Number(u?.review_skips) || 0) + 1 : 0 });
		return res.json({ success: true, data: null });
	}));

	router.post('/daily-review/report', wrap('report', async (req, res) => {
		const userId = userOf(req);
		const kind = String(req.body?.kind) as Kind;
		const id = String(req.body?.id || '');
		const issue = String(req.body?.issue || '');
		if (!userId || !KINDS.includes(kind) || !id || !QUESTION_ISSUES.includes(issue)) return res.status(400).json({ success: false, message: 'Bad request' });
		// Only a card of this learner's own; what is filed is read from the server, never from the page (the clip the page says it played is not trusted)
		const r = UUID_RE.test(id) ? await cardRow(kind, id, userId).catch(() => null) : null;
		if (!r) return res.status(404).json({ success: false, message: 'Card not found' });
		let videoId = clean(r.video_id, 40);
		let startMs = Number.isFinite(Number(r.start_ms)) ? Math.round(Number(r.start_ms)) : 0;
		let endMs: number | null = Number.isFinite(Number(r.end_ms)) ? Math.round(Number(r.end_ms)) : null;
		let answer = '';
		if (kind === 'clip') {
			const c = await database('listening_clips as c').join('source_videos as v', 'v.id', 'c.source_video_id').where('c.id', id).first('v.youtube_video_id', 'c.start_ms', 'c.end_ms', 'c.answer');
			if (c) { videoId = clean(c.youtube_video_id, 40); startMs = c.start_ms; endMs = c.end_ms; answer = clean(c.answer, 500); }
		}
		const delivery: IssueDelivery = {
			channel: 'review', pinned: false, lang: 'vi-VN', version_hash: null, bank_revision: null, source: { type: `review_${kind}`, id },
			options: [], answer_id: '', submitted_option_id: null, lines: [],
		};
		await database('level_issues').insert({
			item_id: id, user_id: userId, source: `review_${kind}`, issue, comment: clean(req.body?.comment, 2000).trim() || null,
			question: clean(r.word || r.shown || r.focus_text || '', 1000), answer, video_id: videoId, start_ms: startMs, end_ms: endMs,
			delivery: JSON.stringify(delivery),
		});
		return res.json({ success: true, data: null });
	}));

	router.post('/daily-review/suspend', wrap('suspend', async (req, res) => {
		const userId = userOf(req);
		const kind = String(req.body?.kind) as Kind;
		const id = String(req.body?.id || '');
		if (!userId || !KINDS.includes(kind) || !UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad request' });
		await database('review_cards').where(cardWhere(kind, id, userId)).update({ suspended_at: database.fn.now() });
		return res.json({ success: true, data: null });
	}));

	router.post('/daily-review/answer', wrap('answer', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const kind = String(req.body?.kind) as Kind;
		const id = String(req.body?.id || '');
		if (!KINDS.includes(kind) || !UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad request' });
		const r = await cardRow(kind, id, userId, clean(req.body?.lang, 8) || 'vi');
		if (!r) return res.status(404).json({ success: false, message: 'Not found' });
		const listens = Math.max(1, Math.min(9, Math.round(Number(req.body?.listens) || 1)));
		const choice = clean(req.body?.choice, 300);
		const typedRaw = clean(req.body?.typed, 300);
		const typed = tokens(typedRaw);
		const heardRaw = clean(req.body?.heard, 120);
		const heard = kind === 'word' && heardRaw && tag(id, `heard:${heardRaw}`) === String(req.body?.heard_token || '') ? heardRaw : '';
		const sentenceRow = kind === 'sentence' ? await database('il_sentences_v').select('text', 'sub').where('id', r.sentence_id).first() : null;
		const sameAll = (want: string[], opts: { exact?: boolean } = {}) => want.length === typed.length && want.every((w, k) => {
			const s = sameWord(w, typed[k]!);
			return opts.exact ? s === 'ok' : !!s;
		});
		let correct = false;
		let marked: ReturnType<typeof diffWords> | null = null;
		let formInfo: Awaited<ReturnType<typeof formClip>> = null;
		if (kind === 'sentence' && !choice && sentenceRow && typedRaw) { marked = diffWords(sentenceRow.text, typedRaw); correct = isRight(marked); }
		else if (kind === 'sentence' && !choice) correct = !!req.body?.gotit;
		// A word heard in its sentence: typed as the sentence says it, and its meaning right when that was asked
		else if (heard) {
			// Small letters: a word that opens the sentence would count as a name, which is never graded
			const d = diffWords(heard.toLowerCase(), typedRaw);
			correct = d.total > 0 && d.right === d.total && (!choice || tag(id, choice) === String(req.body?.token || ''));
		}
		else if (choice) correct = tag(id, choice) === String(req.body?.token || '');
		else if (kind === 'form' || kind === 'clip') {
			const f = kind === 'clip' ? await formClip(r.lesson_id, id) : await formClip(id, UUID_RE.test(String(req.body?.ref || '')) ? String(req.body.ref) : '__none__');
			correct = !!f && sameAll(tokens(f.target), { exact: false });
			formInfo = f;
		}
		else if (kind === 'word') correct = [r.word, ...(r.forms || [])].some((f: string) => sameAll(tokens(f)));
		else if (kind === 'pattern') correct = sameAll(tokens(r.shown));
		else if (kind === 'spell') correct = sameAll(tokens(r.shown), { exact: true });
		const grade = reviewGrade(correct, listens, !!req.body?.slow);
		const next = schedule(r, grade);
		const update: Record<string, unknown> = { ...cardColumns(next) };
		update.right_streak = correct ? (Number(r.right_streak) || 0) + 1 : 0;
		// A word gone over ahead of its date: the first time (learnt as a new word) it comes back tomorrow, as a word
		// taught in a session does; later a right answer keeps the date, so an early go never pushes it far off
		const ahead = kind === 'word' && new Date(r.due).getTime() > Date.now();
		if (ahead && !r.last_review) update.due = new Date(Date.now() + 86400000);
		if (!(ahead && r.last_review && correct)) await database('review_cards').where(cardWhere(kind, id, userId)).update(update);
		// The same answer kept by the word's meaning and the sentence it was heard in. Nothing written before the one
		// listen = unaided; a word gone over ahead of its date, or taught again on My words, proves nothing new: only met there
		const place = String(req.body?.place || ''), style = String(req.body?.style || '');
		if ((heard || style === 'learn') && kind === 'word' && UUID_RE.test(place) && tag(id, `place:${style}:${place}`) === String(req.body?.place_token || '')) {
			const d = heard ? diffWords(heard.toLowerCase(), typedRaw) : null;
			await recordRecall(database, userId, place, {
				from: heard ? 'recall' : 'learn', ahead, recognized: d ? d.total > 0 && d.right === d.total : correct, understood: choice ? tag(id, choice) === String(req.body?.token || '') : null,
				listens, alone: style === 'blind' && !req.body?.slow, card: next,
			}).catch((e: unknown) => logger?.error?.(`[daily-review] recall by meaning not kept: ${String(e)}`));
		}
		// A form's rule: how well its forms are held now (the bar on the rule's page)
		if (kind === 'form') {
			const l = await database('listening_lessons').select('skill_id').where('id', id).first();
			if (l?.skill_id) {
				const cards = await database('review_cards as c').join('listening_lessons as l', 'l.id', 'c.ref_id').select('c.*').where({ 'c.user_id': userId, 'c.kind': 'form', 'l.skill_id': l.skill_id });
				await database.raw(`INSERT INTO listening_skill_progress (user_id, skill_id, mastery, date_updated) VALUES (?, ?, ?, now())
					ON CONFLICT (user_id, skill_id) DO UPDATE SET mastery = EXCLUDED.mastery, date_updated = now()`, [userId, l.skill_id, masteryOf(cards)]);
			}
		}
		await database('review_log').insert({ user_id: userId, card_kind: kind, card_id: id, rating: grade, answer: (choice || typed.join(' ') || (req.body?.gotit ? 'got it' : 'not yet')).slice(0, 80), review_duration: Number.isFinite(Number(req.body?.ms)) ? Math.max(0, Math.min(600000, Math.round(Number(req.body.ms)))) : null });
		const won = await recordPractice(database, userId, {
			attempts: 1,
			xp: correct ? { reason: kind === 'word' ? 'word_review' : kind === 'form' || kind === 'clip' ? 'review' : 'intensive_review', dedupe: `daily:${kind}:${id}:${vnDay()}`, lessonId: null } : null,
		});
		// What the learner sees after answering: how it is really said, the meaning, the sentence
		let reveal: Record<string, unknown> = {};
		if (kind === 'word') {
			const found = r.of ?? await meaningFor(database, r.word, clean(req.body?.lang, 8) || 'vi');
			reveal = r.of ? { shown: r.shown, meaning: r.of.meaning, ipa: cleanIpa(r.ipa), answers: [r.shown, r.of.short] } : { shown: r.shown, meaning: ((clean(req.body?.lang, 8) || 'vi').startsWith('vi') && r.meaning) || found?.meaning || r.meaning, ipa: cleanIpa(r.ipa) || (await fromDict(r.word, clean(req.body?.lang, 8) || 'vi')).ipa, answers: [r.shown, found?.short, r.meaning ? shorten(String(r.meaning)) : null].filter(Boolean) };
		}
		else if (kind === 'form' || kind === 'clip') {
			// a picked answer never loaded the clip
			if (!formInfo) formInfo = kind === 'clip' ? await formClip(r.lesson_id, id) : await formClip(id, UUID_RE.test(String(req.body?.ref || '')) ? String(req.body.ref) : '__none__');
			const row = formInfo?.row;
			// Only the phrase and what it means: no respelling, no rule. The meaning is looked up for the whole phrase only (the first word alone would give a wrong sense).
			const lang = clean(req.body?.lang, 8) || 'vi';
			const target = String(formInfo?.target || '').toLowerCase().trim();
			const found = target ? await meaningFor(database, target, lang) : null;
			reveal = { shown: formInfo?.target, meaning: found?.short || null, text: row ? String(row.transcript || '').replace(/[\[\]]/g, '') : null, answers: [formInfo?.target] };
		}
		else if (kind === 'sentence') {
			reveal = { shown: sentenceRow?.text, sub: sentenceRow?.sub, answers: [sentenceRow?.text], ...(marked ? { words: marked.words } : {}) };
		} else {
			const s = r.sentence_id ? await database('il_sentences_v').select('text', 'sub').where('id', r.sentence_id).first() : null;
			reveal = { shown: r.shown, real: r.real && kind !== 'pair' ? r.real : null, note: r.note, skill: r.skill, text: s?.text, sub: s?.sub };
		}
		const days = Math.max(0, Math.round((new Date(next.due).getTime() - Date.now()) / 86400000));
		return res.json({ success: true, data: { correct, reveal, next_in_days: days, streak: update.right_streak ?? null, xp: won.xp } });
	}));

	/** Meaning (the learner's language when Wiktionary has it, else the English gloss) and IPA of a word */
	const fromDict = async (word: string, lang: string) => {
		const row = await database('wiktionary_en').select('doc').where({ w: word }).first();
		let doc = row?.doc;
		if (!doc) return { meaning: null, ipa: null };
		const l = String(lang || 'vi').slice(0, 2);
		const own = await meaningFor(database, word, l);
		if (own) return { meaning: own.meaning, ipa: cleanIpa(row.doc.ipa || doc.ipa) };
		let meaning = (Array.isArray(doc.tr?.[l]) ? doc.tr[l].join(', ') : doc.tr?.[l]) || doc.senses?.[0]?.g || null;
		if (!meaning && doc.form_of?.lemma) {
			doc = (await database('wiktionary_en').select('doc').where({ w: doc.form_of.lemma }).first())?.doc || doc;
			meaning = doc.senses?.[0]?.g || null;
		}
		return { meaning, ipa: cleanIpa(row.doc.ipa || doc.ipa) };
	};

	/** The missed spots of an Intensive result in Review. The page adds them all when a passage is finished; unticking one
	 *  removes its card, ticking adds it again. `only`: the items `op` applies to (all when absent) */
	router.post('/daily-review/spots', wrap('spots', async (req, res) => {
		const userId = userOf(req);
		const aid = String(req.body?.attempt_id || '');
		const op = String(req.body?.op || 'state');
		if (!userId || !UUID_RE.test(aid) || !['add', 'remove', 'state'].includes(op)) return res.status(400).json({ success: false, message: 'Bad request' });
		const a = await database('il_attempts').where({ id: aid, user_id: userId }).first();
		if (!a) return res.status(404).json({ success: false, message: 'Not found' });
		const lessonRow = await database('il_lessons as l').join('source_videos as sv', 'sv.id', 'l.source_video_id').select('sv.youtube_video_id as video_id').where('l.id', a.lesson_id).first();
		const sentences = await database('il_sentences_v').where('lesson_id', a.lesson_id);
		const here = new Set(sentences.map((s: any) => s.id));
		const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 80);
		const only = Array.isArray(req.body?.only) ? new Set(req.body.only.map(Number)) : null;
		/** What an item is saved as: the table, the columns that make it one card, the rest of a new row (null: it cannot be saved) */
		const spotOf = (it: any) => {
			const kind = String(it?.kind);
			const s = sentences.find((x: any) => x.n === Number(it?.sentence_n));
			// Only words are kept (they come back in the Level session); a sound, pair or spelling miss is trained by the session's skills
			if (!s || kind !== 'word') return null;
			const text = clean(it?.text, 80).trim();
			const own = { sentence_id: s.id, video_id: lessonRow?.video_id ?? null, start_ms: s.start_ms, end_ms: s.end_ms };
			if (kind === 'word') {
				const word = wordKey(text);
				if (!word) return null;
				return { table: 'user_words', where: { user_id: userId, word }, row: async () => {
					const d = await fromDict(word, clean(req.body?.lang, 8));
					return { shown: text.toLowerCase(), forms: [], meaning: d.meaning, ipa: d.ipa, source: 'intensive', source_id: s.id, video_id: own.video_id, start_ms: s.start_ms, end_ms: s.end_ms, example: s.text };
				} };
			}
			const words = tokens(text);
			if (!words.length) return null;
			let key = words.join(' ');
			let shown = text;
			let options: string[] = (Array.isArray(it?.wrong) ? it.wrong : []).map((w: unknown) => clean(w, 80)).filter(Boolean).slice(0, 3);
			let real: string | null = clean(it?.real, 120) || null;
			if (kind === 'pair') {
				const other = tokens(clean(it?.other, 80)).join(' ');
				if (!other || other === key) return null;
				const [a1, b1] = [key, other].sort();
				options = [a1!, b1!];
				real = key;
				key = `${a1}|${b1}`;
				shown = `${a1} / ${b1}`;
			}
			return { table: 'il_cards', where: { user_id: userId, kind, key }, row: async () => ({ shown, real, note: clean(it?.note, 300) || null, skill: clean(it?.skill, 60) || null, options: JSON.stringify(options), ...own }) };
		};
		/** The saved row came from this passage (only such a row may be removed here) */
		const fromHere = (table: string, row: any) => (table === 'user_words' ? row.source === 'intensive' && here.has(row.source_id) : here.has(row.sentence_id));
		/** The card of a spot: a word may have one for each meaning, then the one saved here */
		const savedOf = async (p: any) => { const rows = await database(p.table).where(p.where).orderBy('date_created'); return rows.find((x: any) => fromHere(p.table, x)) ?? rows[0]; };
		const spots = items.map(spotOf);
		for (const [i, p] of spots.entries()) {
			if (!p || op === 'state' || (only && !only.has(i))) continue;
			const row = await savedOf(p);
			if (op === 'add' && !row) await database(p.table).insert({ ...p.where, ...(await p.row()) }).onConflict().ignore();
			if (op === 'remove' && row && fromHere(p.table, row)) await database(p.table).where('id', row.id).delete();
		}
		const states: string[] = [];
		for (const p of spots) {
			const row = p ? await savedOf(p) : null;
			states.push(!p ? 'none' : !row ? 'out' : fromHere(p.table, row) ? 'in' : 'kept');
		}
		return res.json({ success: true, data: { states } });
	}));
}
