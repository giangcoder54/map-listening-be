/**
 * Where the answer of a question is said: the sentence(s) of the video that hold its English quote, with their
 * times (to hear them alone) and their translation. Read from video_lines: the shared sentences first
 * (lib/lines.ts), else the caption lines that clips use.
 */
import { subsOfLines } from './lines';
import type { Question } from './level/levelQuestions';

type Db = any;
export type Said = { start: number; end: number; tr: string | null };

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
		return { q, run: among('sentence') ?? among('caption') };
	}).filter((x) => x.run);
	const subs = await subsOfLines(db, found.flatMap((x) => x.run!.map((l: any) => l.id)), lang);
	for (const { q, run } of found) {
		const tr = run!.map((l: any) => subs.get(l.id)?.text);
		out.set(q.id, {
			start: run![0].start_ms,
			end: run![run!.length - 1].end_ms,
			// a translation with a hole in it would mislead: all lines or none
			// (** marks a looked-up word in some subtitles)
			tr: tr.every(Boolean) ? tr.join(' ').replace(/\*\*/g, '') : null,
		});
	}
	return out;
}
