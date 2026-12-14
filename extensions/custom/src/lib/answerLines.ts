/**
 * Where the answer of a question is said: the sentence(s) of the video that hold its English quote, with their
 * times (to hear them alone) and their translation. Read from video_lines: the shared sentences first
 * (lib/lines.ts), else the caption lines that clips use.
 */
import { plainTr, subsOfLines } from './lines';
import type { Question } from './level/levelQuestions';

type Db = any;
/** text: the English said; key: the part of it that carries the answer, when shorter than the whole (to set in bold) */
/** lines: every sentence of the question's audio, so the subtitle can follow the video one at a time */
export type Said = { start: number; end: number; tr: string | null; text: string; key: string | null; lines: { start: number; end: number; text: string; tr: string | null }[] };

const words = (t: string) => t.toLowerCase().replace(/[’]/g, "'").match(/[a-z0-9']+/g) ?? [];
const pairs = (w: string[]) => (w.length < 2 ? w : w.slice(1).map((x, i) => `${w[i]} ${x}`));

/**
 * The English that carries the answer, and how much of it the lines must hold: the words said (nearly all of
 * them, so the translation is not half a sentence), else the first quote of the explanation, which may be trimmed.
 */
const quoteOf = (q: Question): { text: string; min: number } => {
	const right = q.options.find((o) => o.id === q.answer_id)?.text ?? '';
	// "which did you hear?": the right choice is itself the words said
	if (!q.prompt && right) return { text: right, min: 0.8 };
	if (q.line) return { text: q.line, min: 0.8 };
	return { text: /[“"]([^”"]{6,})[”"]/.exec(q.explain ?? '')?.[1] ?? '', min: 0.6 };
};

/** The explanation's quote, the words that carry a meaning question's answer; none for "which did you hear?" */
const keyOf = (q: Question) => (q.prompt ? /[“"]([^”"]{3,})[”"]/.exec(q.explain ?? '')?.[1] ?? null : null);

/** The shortest run of lines (up to 6) that holds most of the quote; null when none holds `min` of it */
export function findLines<T extends { text: string }>(lines: T[], quote: string, min: number): T[] | null {
	const q = words(quote);
	if (!q.length) return null;
	const want = pairs(q);
	let best: T[] | null = null;
	let score = min;
	for (let size = 1; size <= 6; size++) {
		for (let at = 0; at + size <= lines.length; at++) {
			const run = lines.slice(at, at + size);
			const w = words(run.map((l) => l.text).join(' '));
			const have = new Set(q.length < 2 ? w : pairs(w));
			const s = want.filter((x) => have.has(x)).length / want.length;
			// a longer run has to be clearly better than a shorter one
			if (best ? s > score + 0.05 : s >= score) { best = run; score = s; }
		}
	}
	return best;
}

/** By question id. A question whose sentence cannot be found is left out. */
export async function answerLines(db: Db, questions: Question[], lang: string): Promise<Map<string, Said>> {
	const asked = questions.filter((q) => !q.word && quoteOf(q).text);
	const out = new Map<string, Said>();
	if (!asked.length) return out;
	const rows = await db('video_lines as vl').join('source_videos as sv', 'sv.id', 'vl.source_video_id')
		.whereIn('sv.youtube_video_id', [...new Set(asked.map((q) => q.video_id))])
		.orderBy('vl.start_ms').select('vl.id', 'vl.kind', 'vl.text', 'vl.start_ms', 'vl.end_ms', 'sv.youtube_video_id');
	const found = asked.map((q) => {
		const near = rows.filter((r: any) => r.youtube_video_id === q.video_id && r.end_ms > q.start && r.start_ms < q.end);
		const { text, min } = quoteOf(q);
		const among = (kind: string) => findLines<any>(near.filter((r: any) => r.kind === kind), text, min);
		const run = among('sentence') ?? among('caption');
		return { q, run, all: run ? near.filter((r: any) => r.kind === run[0].kind) : [] };
	}).filter((x) => x.run);
	const subs = await subsOfLines(db, found.flatMap((x) => x.all.map((l: any) => l.id)), lang);
	for (const { q, run, all } of found) {
		const tr = run!.map((l: any) => subs.get(l.id)?.text);
		out.set(q.id, {
			start: run![0].start_ms,
			end: run![run!.length - 1].end_ms,
			// a translation with a hole in it would mislead: all lines or none
			tr: tr.every(Boolean) ? plainTr(tr.join(' ')) : null,
			text: run!.map((l: any) => String(l.text)).join(' '),
			key: keyOf(q),
			lines: all.map((l: any) => ({ start: l.start_ms, end: l.end_ms, text: String(l.text), tr: subs.get(l.id)?.text ? plainTr(subs.get(l.id)!.text) : null })),
		});
	}
	return out;
}

/** The English that shows why the answer is right, listed under the explanation, each line to hear alone */
export type Proof = { start: number; end: number; text: string; tr: string | null };

/**
 * By question id. A main-idea question of Intensive has its sentences ticked (il_lessons.gist_sentences). Any
 * other question only needs them when its explanation quotes no English: the sentences found above, else the
 * Extensive question's answer times.
 */
export async function proofLines(db: Db, questions: Question[], said: Map<string, Said>, lang: string): Promise<Map<string, Proof[]>> {
	const out = new Map<string, Proof[]>();
	const asked = questions.filter((q) => q.prompt && !q.word);
	if (!asked.length) return out;
	const ids = asked.map((q) => q.id);
	const gist = await db('learn_items as i').join('il_lessons as l', 'l.id', 'i.source_id').join('il_sentences as s', 's.lesson_id', 'l.id')
		.whereIn('i.id', ids).where('i.source', 'il_gist').whereRaw('s.n = any(l.gist_sentences)')
		.orderBy('s.n').select('i.id', 's.line_id', 's.text', 's.start_ms', 's.end_ms');

	const bare = asked.filter((q) => !/[“"][^”"]{6,}[”"]/.test(q.explain ?? '') && !gist.some((g: any) => g.id === q.id));
	const timed = bare.filter((q) => !said.has(q.id)).map((q) => q.id);
	const el = timed.length ? await db('learn_items as i').join('el_questions as q', 'q.id', 'i.source_id')
		.join('el_lessons as l', 'l.id', 'q.lesson_id')
		.join('video_lines as vl', (j: any) => j.on('vl.source_video_id', 'l.source_video_id').andOn('vl.end_ms', '>', 'q.answer_start').andOn('vl.start_ms', '<', 'q.answer_end'))
		.whereIn('i.id', timed).where('i.source', 'el_question').where('vl.kind', 'sentence')
		.orderBy('vl.start_ms').select('i.id', 'vl.id as line_id', 'vl.text', 'vl.start_ms', 'vl.end_ms') : [];

	const rows = [...gist, ...el];
	const subs = await subsOfLines(db, rows.map((r: any) => r.line_id), lang);
	for (const r of rows) {
		const tr = subs.get(r.line_id)?.text;
		out.set(r.id, [...(out.get(r.id) ?? []), { start: r.start_ms, end: r.end_ms, text: String(r.text), tr: tr ? plainTr(tr) : null }]);
	}
	for (const q of bare) {
		const s = said.get(q.id);
		if (s) out.set(q.id, [{ start: s.start, end: s.end, text: s.text, tr: s.tr }]);
	}
	return out;
}
