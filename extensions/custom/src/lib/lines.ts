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
	// An empty window on a shared transcript must stay empty, even if the archived transcript has a cue there.
	const shared = db('video_lines').select('id').where({ source_video_id: videoId, kind: 'sentence' });
	const v = await db('source_videos').select('transcript').where('id', videoId).whereNotExists(shared).first();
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
			.distinct('s.line_id', 'l.id', 'l.title', 'l.status')
			.union([db('question_lines as k').join('il_lessons as l', 'l.id', 'k.source_id')
				.where('k.source', 'il_gist').whereIn('k.line_id', ids).select('k.line_id', 'l.id', 'l.title', 'l.status')]),
		db('video_lines as vl').join('el_lessons as l', function (this: any) {
			this.on('l.source_video_id', 'vl.source_video_id').andOn('vl.start_ms', '<', 'l.end_ms').andOn('vl.end_ms', '>', 'l.start_ms');
		}).whereIn('vl.id', ids).select('vl.id as line_id', 'l.id', 'l.title', 'l.status')
			.union([db('question_lines as k').join('el_questions as q', 'q.id', 'k.source_id').join('el_lessons as l', 'l.id', 'q.lesson_id')
				.where('k.source', 'el_question').whereIn('k.line_id', ids).select('k.line_id', 'l.id', 'l.title', 'l.status')]),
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

type LineSnapshot = { text: string; start_ms: number; end_ms: number };
type LinePatch = { text?: unknown; start_ms?: unknown; end_ms?: unknown };

function lineValues(line: LineSnapshot, patch: LinePatch) {
	const text = patch.text === undefined ? line.text : String(patch.text ?? '').replace(/\s+/g, ' ').trim();
	if (!tokens(text).length) throw new LineError('Câu cần có chữ');
	const time = (v: unknown, was: number) => {
		if (v === undefined) return was;
		const n = Math.round(Number(v));
		if (!Number.isFinite(n) || n < 0 || n > 2_147_483_647) throw new LineError('Thời gian không hợp lệ');
		return n;
	};
	const start = time(patch.start_ms, line.start_ms);
	const end = time(patch.end_ms, line.end_ms);
	if (end - start < LINE_STD.minMs) throw new LineError('Câu quá ngắn (tối thiểu 0,6 giây)');
	return { text, start_ms: start, end_ms: end };
}

/** Include Extensive lessons gaining or losing a cue when its timing changes. */
async function editUses(db: any, line: any, next: LineSnapshot): Promise<UsedIn[]> {
	const uses = (await usedIn(db, [line.id])).get(line.id) ?? [];
	if (next.start_ms === line.start_ms && next.end_ms === line.end_ms) return uses;
	const added = await db('el_lessons').select('id', 'title', 'status').where('source_video_id', line.source_video_id)
		.where('start_ms', '<', next.end_ms).where('end_ms', '>', next.start_ms);
	const existing = new Set(uses.filter((use) => use.kind === 'extensive').map((use) => use.id));
	return uses.concat(added.filter((row: any) => !existing.has(row.id)).map((row: any) => ({ ...row, kind: 'extensive' })));
}

export async function previewLineEdit(db: any, id: string, patch: LinePatch, expected: unknown) {
	return db.transaction(async (trx: any) => {
		const line = await lockLine(trx, id, expected);
		const next = lineValues(line, patch);
		const changed = next.text !== line.text || next.start_ms !== line.start_ms || next.end_ms !== line.end_ms;
		return { changed, used_in: changed ? await editUses(trx, line, next) : [] };
	});
}

type IntensiveEdit = { id: string; lessonId: string; expected: { part: number; traps: unknown; key_words: unknown }; patch: Record<string, unknown> };
type LineDraft = { expected: LineSnapshot; next: LineSnapshot; subtitle?: SubtitleEdit; uses: UsedIn[]; intensive?: IntensiveEdit };
const impactKey = (uses: UsedIn[]) => JSON.stringify(uses.map((use) => [use.kind, use.id, use.status]).map((use) => JSON.stringify(use)).sort());

export async function queueLineEdit(trx: any, id: string, patch: LinePatch, opts: {
	expected?: unknown; subtitle?: SubtitleEdit; intensive?: IntensiveEdit; author: string;
}) {
	const line = await lockLine(trx, id, opts.expected);
	const next = lineValues(line, patch);
	if (next.text === line.text && next.start_ms === line.start_ms && next.end_ms === line.end_ms) return null;
	const uses = await editUses(trx, line, next);
	if (!uses.some((use) => !['draft', 'retired'].includes(use.status))) return null;
	const existing = await trx('transcript_line_reviews').where('line_id', id).whereNull('resolved_at').first('id');
	if (existing) throw new LineError('Dòng này đã có bản sửa chờ duyệt. Mở Transcript để xem bản đang chờ.', 409);
	const expected = { text: line.text, start_ms: line.start_ms, end_ms: line.end_ms };
	const draft: LineDraft = { expected, next, uses, subtitle: opts.subtitle, intensive: opts.intensive };
	const [row] = await trx('transcript_line_reviews').insert({ line_id: id, author: opts.author, draft: JSON.stringify(draft) }).returning('id');
	return { pending_review: row.id, used_in: uses };
}

export async function resolveLineEdit(db: any, id: string, reviewer: string, decision: 'published' | 'discarded') {
	return db.transaction(async (trx: any) => {
		const queued = await trx('transcript_line_reviews').where('id', id).whereNull('resolved_at').first();
		if (!queued) throw new LineError('Không tìm thấy bản đang chờ duyệt', 404);
		const draft: LineDraft = queued.draft;
		const line = await lockLine(trx, queued.line_id, decision === 'published' ? draft.expected : undefined);
		const open = await trx('transcript_line_reviews').where('id', id).whereNull('resolved_at').forUpdate().first('id');
		if (!open) throw new LineError('Bản sửa đã được xử lý', 409);
		if (decision === 'published') {
			if (impactKey(await editUses(trx, line, draft.next)) !== impactKey(draft.uses)) {
				throw new LineError('Nơi sử dụng đã thay đổi. Bỏ bản chờ và gửi lại để xem tác động mới.', 409);
			}
			const own = draft.intensive;
			if (own) {
				const current = await trx('il_sentences').where({ id: own.id, lesson_id: own.lessonId, line_id: line.id }).forUpdate().first('part', 'traps', 'key_words');
				if (!current || Object.entries(own.expected).some(([key, value]) => JSON.stringify(current[key]) !== JSON.stringify(value))) {
					throw new LineError('Câu Intensive đã thay đổi. Bỏ bản chờ và gửi lại.', 409);
				}
				await trx('il_sentences').where('id', own.id).update(own.patch);
			}
			await trx.raw("SELECT set_config('guidelingo.transcript_review_id', ?, true)", [id]);
			await saveLine(trx, line.id, draft.next, { expected: draft.expected, subtitle: draft.subtitle });
			await trx.raw("SELECT set_config('guidelingo.transcript_review_id', '', true)");
		}
		await trx('transcript_line_reviews').where('id', id).update({ resolved_at: trx.fn.now(), reviewer, resolution: decision });
	});
}

type SubtitleEdit = { lang: string; text: string; expectedText?: string | null };

export async function lockLine(trx: any, id: string, expected?: unknown) {
	const line = await trx('video_lines').where('id', id).forUpdate().first();
	if (!line || line.kind !== 'sentence') throw new LineError('Không tìm thấy câu', 404);
	if (expected !== undefined) {
		const snapshot = expected as Partial<LineSnapshot> | null;
		if (!snapshot || snapshot.text !== line.text || snapshot.start_ms !== line.start_ms || snapshot.end_ms !== line.end_ms) {
			throw new LineError('Lời gốc hoặc mốc nghe đã thay đổi. Tải lại trước khi lưu.', 409);
		}
	}
	return line;
}

/** Caller holds the shared line lock so edits and approvals serialize across the two editors. */
export async function saveLineSubtitle(trx: any, id: string, edit: SubtitleEdit, origin: 'ai' | 'human' = 'human') {
	const current = await trx('video_line_translations').where({ line_id: id, languages_code: edit.lang }).first('text', 'origin');
	if (edit.expectedText !== undefined && edit.expectedText !== (current?.text ?? null)) {
		throw new LineError('Bản dịch đã thay đổi. Tải lại trước khi lưu.', 409);
	}
	if (origin === 'ai' && current?.origin === 'human') throw new LineError('Bản dịch này do người sửa, AI không ghi đè', 409);
	await putSub(trx, id, edit.lang, edit.text, origin);
}

/**
 * Change a line's English and/or time. In one transaction:
 *  - the traps of every Intensive sentence on it must still be in the new text (else LineError);
 *  - its key words no longer in the text are dropped (returned in `dropped`);
 *  - the Intensive sentences on it get the new text and time, their AI explanations (il_explain) are cleared;
 *  - its translations become out of date (their source_hash no longer matches), except for the one explicitly saved or confirmed in this transaction;
 *  - `warnings` says what is over the standard, `used_in` where it shows.
 */
export async function saveLine(db: any, lineId: string, patch: LinePatch, opts: { expected?: unknown; subtitle?: SubtitleEdit } = {}) {
	return db.transaction(async (trx: any) => {
		const line = await lockLine(trx, lineId, opts.expected);
		const next = lineValues(line, patch);
		const { text, start_ms: start, end_ms: end } = next;
		const used = await editUses(trx, line, next);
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
			if (textChanged) {
				await trx('il_explain').whereIn('sentence_id', sentences.map((s: any) => s.id)).delete();
				// "may be typed whole" was said of the old text: it is read again, with the runs that reach this sentence
				await trx('il_sentences').whereIn('id', sentences.map((s: any) => s.id)).update({ dictate_alone: null, dictate_run: null });
				for (const s of sentences) await trx('il_sentences').where('lesson_id', s.lesson_id).whereBetween('n', [s.n - 2, s.n - 1]).update({ dictate_run: null });
			}
			await trx('il_lessons').whereIn('id', [...new Set(sentences.map((s: any) => s.lesson_id))]).update({ date_updated: trx.fn.now() });
		}
		if (opts.subtitle) await saveLineSubtitle(trx, lineId, opts.subtitle);
		return {
			line: { id: lineId, text, start_ms: start, end_ms: end },
			warnings: lineWarnings(text, start, end),
			dropped,
			used_in: used,
		};
	});
}
