/**
 * The shared lines of a video (video_lines kind='sentence', docs/shared-transcript-spec.md): one English text per
 * sentence of the video, read by Intensive (il_sentences.line_id) and Extensive (the lines inside a lesson's range).
 *
 * Every change to a line's English goes through saveLine(), whoever makes it (Intensive editor, Transcript tab).
 * Translations (subtitles) live in video_line_translations, one per line and language: subsOfLines() / putSub().
 */
import { tokens } from './intensive';
import { linesIn, type Cue } from './extensive';

/** The standard of a line: easy to read (Extensive) and short enough to type in one listen (Intensive) */
export const LINE_STD = { words: 18, ms: 7000, minMs: 600 };

export class LineError extends Error {
	constructor(message: string, public status = 422) { super(message); }
}

export type LineCue = Cue & { id: string };
export type UsedIn = { kind: 'intensive' | 'extensive' | 'test' | 'diag'; id: string; title: string; status: string };

/** What is over the standard (shown in yellow, never blocks a save) */
export const lineWarnings = (text: string, start: number, end: number): string[] => {
	const out: string[] = [];
	const words = tokens(text).length;
	if (words > LINE_STD.words) out.push(`${words} từ (chuẩn tối đa ${LINE_STD.words})`);
	if (end - start > LINE_STD.ms) out.push(`${((end - start) / 1000).toFixed(1).replace('.', ',')} s (chuẩn tối đa 7 s)`);
	return out;
};

/** The lines of a video said between from and to (ms), in order. A video with no shared lines yet falls back to its transcript. */
export async function linesOf(db: any, videoId: string, from = 0, to = 2_147_483_647): Promise<LineCue[]> {
	const rows = await db('video_lines').select('id', 'text', 'start_ms', 'end_ms')
		.where({ source_video_id: videoId, kind: 'sentence' }).where('end_ms', '>', from).where('start_ms', '<', to).orderBy('start_ms');
	if (rows.length) return rows.map((r: any) => ({ id: r.id, text: r.text, start: r.start_ms, end: r.end_ms }));
	if (await db('video_lines').where({ source_video_id: videoId, kind: 'sentence' }).first('id')) return [];
	const v = await db('source_videos').select('transcript').where('id', videoId).first();
	return linesIn(v?.transcript, from, to).map((c) => ({ ...c, id: '' }));
}

/** Some translations mark words to learn (**x**) and notes ({{x}}). Only Extensive colours them; everywhere else strips them */
export const plainTr = (t: string) => t.replace(/\*\*|\{\{|\}\}/g, '');

/** A line's translation. `stale`: the English changed since it was made, so learners do not see it */
export type LineSub = { text: string; stale: boolean; origin: 'ai' | 'human' };

/** Translations of lines in one language, by line id. Learners get only fresh ones; the team (`stale: true`) gets all */
export async function subsOfLines(db: any, lineIds: (string | null)[], lang: string, opts: { stale?: boolean } = {}): Promise<Map<string, LineSub>> {
	const ids = lineIds.filter(Boolean) as string[];
	if (!ids.length) return new Map();
	const rows = await db('video_line_translations as t').join('video_lines as vl', 'vl.id', 't.line_id')
		.select('t.line_id', 't.text', 't.origin', db.raw('(t.source_hash <> md5(vl.text)) AS stale'))
		.whereIn('t.line_id', ids).where('t.languages_code', lang);
	return new Map(rows.filter((r: any) => opts.stale || !r.stale).map((r: any) => [r.line_id, { text: r.text, stale: !!r.stale, origin: r.origin }]));
}

/** Write a line's translation (it is fresh: made from the line as it reads now). Empty text removes it */
export async function putSub(db: any, lineId: string, lang: string, text: unknown, origin: 'ai' | 'human' = 'human') {
	const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
	if (!clean) return db('video_line_translations').where({ line_id: lineId, languages_code: lang }).delete();
	await db.raw(
		`INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
		 SELECT id, ?::varchar, ?::text, md5(text), ?::varchar FROM video_lines WHERE id = ?::uuid
		 ON CONFLICT (line_id, languages_code) DO UPDATE SET text = EXCLUDED.text, source_hash = EXCLUDED.source_hash, origin = EXCLUDED.origin, date_updated = now()`,
		[lang, clean, origin, lineId],
	);
}

/** For each line, the lessons that show it */
export async function usedIn(db: any, lineIds: string[]): Promise<Map<string, UsedIn[]>> {
	const out = new Map<string, UsedIn[]>();
	const ids = [...new Set(lineIds.filter(Boolean))];
	if (!ids.length) return out;
	const [il, el, tq, dg] = await Promise.all([
		db('il_sentences as s').join('il_lessons as l', 'l.id', 's.lesson_id').whereIn('s.line_id', ids)
			.distinct('s.line_id', 'l.id', 'l.title', 'l.status'),
		db('video_lines as vl').join('el_lessons as l', function (this: any) {
			this.on('l.source_video_id', 'vl.source_video_id').andOn('vl.start_ms', '<', 'l.end_ms').andOn('vl.end_ms', '>', 'l.start_ms');
		}).whereIn('vl.id', ids).select('vl.id as line_id', 'l.id', 'l.title', 'l.status'),
		// weekly-test and practice questions that name the line as their answer
		db('question_lines as k').join('test_questions as q', 'q.id', 'k.source_id').leftJoin('learn_items as i', function (this: any) { this.on('i.source_id', 'q.id').andOnVal('i.source', 'test_question'); })
			.where('k.source', 'test_question').whereIn('k.line_id', ids).select('k.line_id', 'q.id', 'q.prompt as title', 'i.state as status'),
		// phrases of the listening test (Library -> "Bài test nghe") that play the line; id and title are the test form's
		db('diag_items as d').join('diag_forms as f', 'f.id', 'd.form_id').whereIn('d.line_id', ids).select('d.line_id', 'f.id', db.raw('coalesce(f.title, f.code) as title'), 'f.status')
			.union([db('diag_question_lines as k').join('diag_questions as q', 'q.id', 'k.question_id').join('diag_forms as f', 'f.id', 'q.form_id').whereIn('k.line_id', ids).select('k.line_id', 'f.id', db.raw('coalesce(f.title, f.code) as title'), 'f.status')]),
	]);
	for (const [kind, rows] of [['intensive', il], ['extensive', el], ['test', tq], ['diag', dg]] as const) {
		for (const r of rows as any[]) {
			const list = out.get(r.line_id) || [];
			list.push({ kind, id: r.id, title: r.title, status: r.status });
			out.set(r.line_id, list);
		}
	}
	return out;
}

/**
 * Change a line's English and/or time. In one transaction:
 *  - the traps of every Intensive sentence on it must still be in the new text (else LineError);
 *  - its key words no longer in the text are dropped (returned in `dropped`);
 *  - the Intensive sentences on it get the new text and time, their AI explanations (il_explain) are cleared;
 *  - its translations become out of date (their source_hash no longer matches), unless `translationsOk`;
 *  - `warnings` says what is over the standard, `used_in` where it shows.
 */
export async function saveLine(db: any, lineId: string, patch: { text?: unknown; start_ms?: unknown; end_ms?: unknown }, opts: { translationsOk?: boolean } = {}) {
	return db.transaction(async (trx: any) => {
		const line = await trx('video_lines').where('id', lineId).forUpdate().first();
		if (!line || line.kind !== 'sentence') throw new LineError('Không tìm thấy câu', 404);
		const text = patch.text === undefined ? line.text : String(patch.text ?? '').replace(/\s+/g, ' ').trim();
		if (!tokens(text).length) throw new LineError('Câu cần có chữ');
		const time = (v: unknown, was: number) => {
			if (v === undefined) return was;
			const n = Math.round(Number(v));
			if (!Number.isFinite(n) || n < 0) throw new LineError('Thời gian không hợp lệ');
			return n;
		};
		const start = time(patch.start_ms, line.start_ms);
		const end = time(patch.end_ms, line.end_ms);
		if (end - start < LINE_STD.minMs) throw new LineError('Câu quá ngắn (tối thiểu 0,6 giây)');
		const textChanged = text !== line.text;

		const sentences = await trx('il_sentences as s').join('il_lessons as l', 'l.id', 's.lesson_id')
			.select('s.id', 's.n', 's.traps', 's.key_words', 'l.id as lesson_id', 'l.title').where('s.line_id', lineId);
		const words = tokens(text);
		const inText = ` ${words.join(' ')} `;
		const bare = new Set(words.map((w) => w.replace(/'/g, '')));
		const dropped: { lesson: string; n: number; words: string[] }[] = [];
		for (const s of sentences) {
			for (const t of Array.isArray(s.traps) ? s.traps : []) {
				const tt = tokens(String(t?.text || '')).join(' ');
				if (tt && !inText.includes(` ${tt} `)) throw new LineError(`Bẫy "${t.text}" (bài Intensive "${s.title}", câu ${s.n}) không còn nằm trong câu. Sửa bẫy trước.`);
			}
		}
		await trx('video_lines').where('id', lineId).update({
			text, start_ms: start, end_ms: end, date_updated: trx.fn.now(),
			...(textChanged && line.origin === 'asr' ? { origin: 'edit' } : {}),
		});
		for (const s of sentences) {
			const keys: string[] = s.key_words || [];
			const keep = keys.filter((w) => bare.has(w));
			if (keep.length < keys.length) dropped.push({ lesson: s.title, n: s.n, words: keys.filter((w) => !bare.has(w)) });
			await trx('il_sentences').where('id', s.id).update({ text, start_ms: start, end_ms: end, key_words: keep });
		}
		if (sentences.length) {
			if (textChanged) await trx('il_explain').whereIn('sentence_id', sentences.map((s: any) => s.id)).delete();
			await trx('il_lessons').whereIn('id', [...new Set(sentences.map((s: any) => s.lesson_id))]).update({ date_updated: trx.fn.now() });
		}
		if (textChanged && opts.translationsOk) {
			await trx('video_line_translations').where('line_id', lineId).update({ source_hash: trx.raw('md5(?)', [text]), date_updated: trx.fn.now() });
		}
		const used = await usedIn(trx, [lineId]);
		return {
			line: { id: lineId, text, start_ms: start, end_ms: end },
			warnings: lineWarnings(text, start, end),
			dropped,
			used_in: used.get(lineId) || [],
		};
	});
}
