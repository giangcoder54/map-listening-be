/**
 * Learner reports, one screen for the three boxes (docs/plan-code-admin-moi.md, batch 1A):
 *   question  level_issues  (daily session, Kho, test, review, new words)
 *   intensive il_issues
 *   extensive el_issues
 * reportDetail() reads what the team needs to judge one report; closeReport() closes it (no error / stop asking / later)
 * and undoReport() puts back what closing changed. Reports about the same question are one group and close together.
 * Anything that cannot be found is null: the screen hides that part, nothing is guessed.
 */
import { UUID_RE } from './lessons';
import { plainTr, subsOfLines } from './lines';
import { questionsOf, BASE } from './level/levelQuestions';
import { wordQuestions } from './level/levelWords';
import { reviewItem } from './level/itemReview';
import type { IssueDelivery } from './issueDelivery';

type Db = any;
export type Box = 'question' | 'intensive' | 'extensive';
export const BOXES: Box[] = ['question', 'intensive', 'extensive'];
export const TABLE: Record<Box, string> = { question: 'level_issues', intensive: 'il_issues', extensive: 'el_issues' };

export class ReportError extends Error {
	constructor(message: string, public status = 400) { super(message); }
}

export const isBox = (v: unknown): v is Box => BOXES.includes(v as Box);
const flat = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim();
const FROM: Record<string, string> = { bank: 'Kho bài tập', sense: 'Ôn nghe từ', review: 'Ôn tập', test: 'Test tuần' };
/** Where the learner was when they reported, in words */
const fromOf = (box: Box, row: any) => box === 'intensive' ? 'Intensive' : box === 'extensive' ? 'Extensive'
	: FROM[row.delivery?.channel] ?? (row.source === 'word' ? 'Từ vựng' : 'Buổi hằng ngày');

/** A report in the list: reports about the same question share one key */
const groupKey = (box: Box, row: any): string => {
	if (box === 'question') return `q:${row.item_id}`;
	if (box === 'intensive') return row.sentence_n ? `i:${row.lesson_id}:${row.sentence_n}` : `i:${row.id}`;
	const q = row.delivery?.question?.id;
	return q ? `e:${row.lesson_id}:${q}` : `e:${row.id}`;
};

export async function reportCounts(db: Db) {
	const row = (await db.raw(`SELECT
		(SELECT count(*) FROM level_issues WHERE status = 'new')::int AS question,
		(SELECT count(*) FROM il_issues WHERE status = 'new')::int AS intensive,
		(SELECT count(*) FROM el_issues WHERE status = 'new')::int AS extensive`)).rows[0];
	return { question: row.question, intensive: row.intensive, extensive: row.extensive, total: row.question + row.intensive + row.extensive };
}

/** The list: newest first, a question reported by several people is one row with `people` */
export async function listReports(db: Db, status: 'new' | 'done', page = 1, limit = 20) {
	const [level, il, el] = await Promise.all([
		db('level_issues as i').where('i.status', status).select('i.id', 'i.item_id', 'i.issue', 'i.comment', 'i.source', 'i.question', 'i.resolution', 'i.handled_at', 'i.date_created', 'i.delivery').orderBy('i.date_created', 'desc').limit(300),
		db('il_issues as i').join('il_lessons as l', 'l.id', 'i.lesson_id').where('i.status', status)
			.select('i.id', 'i.lesson_id', 'i.sentence_n', 'i.issue', 'i.comment', 'i.resolution', 'i.handled_at', 'i.date_created', 'l.title as lesson').orderBy('i.date_created', 'desc').limit(300),
		db('el_issues as i').join('el_lessons as l', 'l.id', 'i.lesson_id').where('i.status', status)
			.select('i.id', 'i.lesson_id', 'i.issue', 'i.comment', 'i.delivery', 'i.resolution', 'i.handled_at', 'i.date_created', 'l.title as lesson').orderBy('i.date_created', 'desc').limit(300),
	]);
	const all = [
		...level.map((r: any) => ({ box: 'question' as Box, row: r, what: r.question || null })),
		...il.map((r: any) => ({ box: 'intensive' as Box, row: r, what: [r.lesson, r.sentence_n ? `câu ${r.sentence_n}` : ''].filter(Boolean).join(', ') })),
		...el.map((r: any) => ({ box: 'extensive' as Box, row: r, what: r.delivery?.question?.prompt ?? r.lesson })),
	].sort((x, y) => +new Date(y.row.date_created) - +new Date(x.row.date_created));
	const groups = new Map<string, any>();
	for (const x of all) {
		// Handled reports are shown one by one: reopening one reopens only what it closed with
		const key = status === 'new' ? groupKey(x.box, x.row) : `${x.box}:${x.row.id}`;
		const g = groups.get(key);
		if (g) { g.people++; g.ids.push(x.row.id); continue; }
		groups.set(key, {
			key: `${x.box}:${x.row.id}`, id: x.row.id, box: x.box, from: fromOf(x.box, x.row), issue: x.row.issue, comment: x.row.comment, what: x.what,
			resolution: x.row.resolution ?? null, handled_at: x.row.handled_at ?? null, date_created: x.row.date_created, people: 1, ids: [x.row.id],
		});
	}
	const items = [...groups.values()];
	return { items: items.slice((page - 1) * limit, page * limit), total: items.length, page, limit };
}

export const RELATED = async (db: Db, box: Box, row: any): Promise<string[]> => {
	const t = db(TABLE[box]).where('status', 'new').whereNot('id', row.id);
	let q: any = null;
	if (box === 'question') q = t.where('item_id', row.item_id);
	else if (box === 'intensive') q = row.sentence_n ? t.where({ lesson_id: row.lesson_id, sentence_n: row.sentence_n }) : null;
	else q = row.delivery?.question?.id ? t.where('lesson_id', row.lesson_id).whereRaw("delivery->'question'->>'id' = ?", [row.delivery.question.id]) : null;
	return q ? (await q.select('id')).map((x: any) => String(x.id)) : [];
};

/** What can be stopped for this report, with the current state. apply() changes it and returns what to put back */
type Target = {
	key: string; label: string; on: boolean; off: boolean
	apply: (trx: Db) => Promise<unknown>
	revert: (trx: Db, before: any) => Promise<void>
}

const hiddenAlready = (item: any) => item.state === 'retired' && !!item.hidden_at;
const dailyItem = (item: any): Target => ({
	key: 'daily', label: 'Không hỏi câu này trong buổi hằng ngày nữa', on: true, off: hiddenAlready(item),
	apply: async (trx) => {
		const cur = await trx('learn_items').where('id', item.id).forUpdate().first('state');
		if (!cur || cur.state === 'retired') return null;
		await reviewItem(trx, item.id, { hidden: true });
		return { item: item.id };
	},
	revert: async (trx, b) => {
		if (!b) return;
		const cur = await trx('learn_items').where('id', b.item).forUpdate().first('state', 'hidden_at');
		if (cur?.state === 'retired' && cur.hidden_at) await reviewItem(trx, b.item, { hidden: false });
	},
});
const clipTarget = (key: 'bank' | 'bank_daily', table: string, label: string, clipId: string, off: boolean): Target => ({
	key, label, on: key === 'bank_daily', off,
	apply: async (trx) => {
		if (await trx(table).where('clip_id', clipId).first('clip_id')) return null;
		await trx(table).insert({ clip_id: clipId });
		return { clip: clipId };
	},
	revert: async (trx, b) => { if (b) await trx(table).where('clip_id', b.clip).delete(); },
});

async function wordTargets(db: Db, row: any, forUndo = false): Promise<{ targets: Target[]; off: boolean; entry: any } | null> {
	const occ = await db('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').where('o.id', row.item_id)
		.first('e.id as entry_id', 'e.cefr', 'e.norm', 'o.sense_id');
	if (!occ) return null;
	const off = occ.cefr == null;
	const targets: Target[] = [{
		key: 'daily', label: 'Không hỏi từ này trong buổi hằng ngày nữa', on: true, off,
		apply: async (trx) => {
			const e = await trx('lex_entries').where('id', occ.entry_id).forUpdate().first('cefr');
			if (!e || e.cefr == null) return null;
			await trx('lex_entries').where('id', occ.entry_id).update({ cefr: null, date_updated: trx.fn.now() });
			return { entry: occ.entry_id, cefr: e.cefr };
		},
		revert: async (trx, b) => {
			if (!b) return;
			const e = await trx('lex_entries').where('id', b.entry).forUpdate().first('cefr');
			if (e && e.cefr == null) await trx('lex_entries').where('id', b.entry).update({ cefr: b.cefr, date_updated: trx.fn.now() });
		},
	}];
	// A saved meaning is reviewed in two places: its review card and its listening review. Other meanings of the word go on
	const cardsNow = (d: Db) => d('user_words as w').join('review_cards as c', function (this: any) { this.on('c.ref_id', 'w.id').andOnVal('c.kind', 'word'); })
		.where((q: any) => (occ.sense_id ? q.whereRaw('kept_sense(w.sense_id) = kept_sense(?)', [occ.sense_id]) : q.where('w.word', occ.norm))).whereNull('c.suspended_at').select('c.id', 'c.user_id');
	const sensesNow = (d: Db) => occ.sense_id ? d('learner_sense_reviews').where('sense_id', occ.sense_id).whereNull('suspended_at').select('user_id') : Promise.resolve([] as any[]);
	const [cards, senses] = await Promise.all([cardsNow(db), sensesNow(db)]);
	const people = new Set([...cards.map((c: any) => c.user_id), ...senses.map((s: any) => s.user_id)]).size;
	// After a stop nobody is left to count, but undo still needs the target to put the cards back
	if (people || forUndo) targets.push({
		key: 'cards', label: `Dừng cả thẻ ôn của ${people} người đã lưu từ này`, on: false, off: false,
		apply: async (trx) => {
			const c = await cardsNow(trx), s = await sensesNow(trx);
			if (c.length) await trx('review_cards').whereIn('id', c.map((x: any) => x.id)).update({ suspended_at: trx.fn.now() });
			if (s.length) await trx('learner_sense_reviews').where('sense_id', occ.sense_id).whereIn('user_id', s.map((x: any) => x.user_id)).update({ suspended_at: trx.fn.now() });
			return c.length || s.length ? { cards: c.map((x: any) => x.id), users: s.map((x: any) => x.user_id), sense: occ.sense_id } : null;
		},
		revert: async (trx, b) => {
			if (!b) return;
			if (b.cards?.length) await trx('review_cards').whereIn('id', b.cards).update({ suspended_at: null });
			if (b.users?.length) await trx('learner_sense_reviews').where('sense_id', b.sense).whereIn('user_id', b.users).update({ suspended_at: null });
		},
	});
	return { targets, off, entry: occ };
}

/** The learn_item behind a report of the question box, and the Kho clip when it is one */
async function itemOf(db: Db, row: any) {
	const delivery: IssueDelivery | null = row.delivery ?? null;
	const fromBank = delivery?.channel === 'bank' || delivery?.channel === 'sense' || delivery?.channel === 'review';
	const item = fromBank ? null : await db('learn_items').where('id', row.item_id).first('id', 'source', 'source_id', 'state', 'active', 'hidden_at');
	const clipId = item?.source === 'clip' ? String(item.source_id) : delivery?.source?.type === 'clip' ? delivery.source.id : null;
	return { delivery, fromBank, item, clipId };
}

async function clipTargets(db: Db, clipId: string): Promise<Target[]> {
	const clip = await db('listening_clips as c').join('listening_lessons as l', 'l.id', 'c.lesson_id').where('c.id', clipId).first('l.kind');
	if (!clip) return [];
	const [daily, bank] = await Promise.all([db('daily_hidden_clips').where('clip_id', clipId).first('clip_id'), db('practice_hidden_clips').where('clip_id', clipId).first('clip_id')]);
	const out = [clipTarget('bank_daily', 'daily_hidden_clips', 'Không hỏi câu này trong buổi hằng ngày nữa', clipId, !!daily)];
	if (clip.kind === 'bank') out.push(clipTarget('bank', 'practice_hidden_clips', 'Gỡ câu này khỏi Kho bài tập', clipId, !!bank));
	return out;
}

async function targetsOf(db: Db, box: Box, row: any, forUndo = false): Promise<Target[]> {
	if (box === 'intensive') return [];
	if (box === 'extensive') {
		const qid = row.delivery?.question?.id;
		const item = qid ? await db('learn_items').where({ source: 'el_question', source_id: qid }).first('id', 'state', 'active', 'hidden_at') : null;
		return item?.active && (['practice', 'test'].includes(item.state) || hiddenAlready(item)) ? [dailyItem(item)] : [];
	}
	if (row.source === 'word') return (await wordTargets(db, row, forUndo))?.targets ?? [];
	const { item, clipId } = await itemOf(db, row);
	if (clipId) return clipTargets(db, clipId);
	return item?.active && (['practice', 'test'].includes(item.state) || hiddenAlready(item)) ? [dailyItem(item)] : [];
}

/** The sentences around what was asked: the one before, the asked ones, the one after, each with its Vietnamese */
async function contextLines(db: Db, videoId: string, o: { ids?: string[] | null; start: number; end: number }) {
	const cols = ['id', 'start_ms', 'end_ms', 'text'];
	const base = () => db('video_lines').where({ source_video_id: videoId, kind: 'sentence' });
	let asked: any[] = o.ids?.length ? await db('video_lines').whereIn('id', o.ids).orderBy('start_ms').select(cols) : [];
	if (!asked.length) asked = await base().where('end_ms', '>', o.start).where('start_ms', '<', o.end).orderBy('start_ms').limit(6).select(cols);
	if (!asked.length) {
		const near = await base().orderByRaw('abs(start_ms - ?)', [o.start]).first(cols);
		asked = near ? [near] : [];
	}
	if (!asked.length) return [];
	const first = asked[0], last = asked[asked.length - 1];
	const [before, after] = await Promise.all([
		base().where('end_ms', '<=', first.start_ms + 1).whereNotIn('id', asked.map((a) => a.id)).orderBy('end_ms', 'desc').first(cols),
		base().where('start_ms', '>=', last.end_ms - 1).whereNotIn('id', asked.map((a) => a.id)).orderBy('start_ms').first(cols),
	]);
	const all = [before && { ...before, asked: false }, ...asked.map((a) => ({ ...a, asked: true })), after && { ...after, asked: false }].filter(Boolean) as any[];
	const subs = await subsOfLines(db, all.map((l) => l.id), BASE, { stale: true });
	return all.map((l) => ({ line_id: String(l.id), start_ms: Number(l.start_ms), end_ms: Number(l.end_ms), text: String(l.text), tr: subs.get(l.id) && !subs.get(l.id)!.stale ? plainTr(subs.get(l.id)!.text) : null, tr_raw: subs.get(l.id)?.text ?? null, asked: l.asked, editable: true }));
}

type Parts = {
	youtube: string | null; start: number; end: number; askedIds?: string[] | null
	ask: any; thenText: string | null; marks: { en: string | null; tr: string | null; answer: string | null }; off: boolean
}

const sameOptions = (a: { id: string; text: string }[], b: { id: string; text: string }[]) => JSON.stringify(a.map((o) => o.text)) === JSON.stringify(b.map((o) => o.text));

async function questionParts(db: Db, row: any): Promise<Parts> {
	const { delivery, fromBank, item } = await itemOf(db, row);
	const lang = delivery?.lang ?? BASE;
	const out: Parts = {
		youtube: row.video_id || null, start: Number(row.start_ms) || 0, end: Number(row.end_ms) > Number(row.start_ms) ? Number(row.end_ms) : (Number(row.start_ms) || 0) + 12_000,
		ask: null, thenText: null, marks: { en: null, tr: null, answer: null }, off: false,
	};
	if (row.source === 'word') {
		const w = await wordTargets(db, row);
		const cur = w ? (await wordQuestions(db, [row.item_id], lang)).get(row.item_id) ?? null : null;
		let saw: any = null;
		if (delivery && (delivery as any).session_id) {
			const c = await db('plan_session_content').where('session_id', (delivery as any).session_id).first('content');
			saw = c?.content?.entries?.[row.item_id]?.question ?? null;
		}
		const options = delivery?.options?.length ? delivery.options : saw?.options ?? cur?.options ?? [];
		const right = delivery?.answer_id ?? saw?.answer_id ?? cur?.answer_id ?? null;
		const curRight = cur?.options.find((o) => o.id === cur.answer_id)?.text;
		const sawRight = options.find((o: any) => o.id === right)?.text;
		out.ask = {
			kind: 'word', prompt: cur?.word ?? saw?.word ?? row.question, options, right, picked: delivery?.submitted_option_id ?? null, typed: null, explain: null,
			// the wrong choices are picked by the system and drift by themselves: only the meaning counts
			changed: !!cur && !!sawRight && curRight !== sawRight,
		};
		const sawLine = flat(saw?.line), curLine = flat(cur?.line);
		out.thenText = sawLine && curLine && sawLine !== curLine ? saw.line : null;
		out.marks = { en: cur?.heard_as ?? saw?.heard_as ?? null, tr: cur?.line_mark ?? saw?.line_mark ?? null, answer: null };
		out.off = !!w?.off;
		if (cur) { out.youtube = cur.video_id || out.youtube; out.start = cur.start; out.end = cur.end > cur.start ? cur.end : out.end; out.askedIds = cur.line_id ? [cur.line_id] : null; }
		return out;
	}
	const sameSource = !delivery?.source || (delivery.source.type === item?.source && delivery.source.id === item?.source_id);
	const cur = !fromBank && item && sameSource ? (await questionsOf(db, [row.item_id], lang)).get(row.item_id) ?? null : null;
	const options = delivery?.options?.length ? delivery.options : cur?.options ?? [];
	const typed = !options.length;
	const right = typed ? cur?.typed?.answer ?? row.answer : delivery?.answer_id ?? cur?.answer_id ?? null;
	const curRight = cur ? (cur.typed ? cur.typed.answer : cur.options.find((o) => o.id === cur.answer_id)?.text) : null;
	const sawRight = typed ? row.answer : options.find((o: any) => o.id === right)?.text;
	out.ask = {
		kind: typed ? 'typed' : 'choice',
		prompt: row.question || cur?.prompt || (cur?.typed ? `${cur.typed.before}___${cur.typed.after}` : ''),
		options, right, picked: delivery?.submitted_option_id ?? null, typed: typed ? row.typed ?? null : null, explain: delivery?.explain ?? cur?.explain ?? null,
		changed: !!cur && (curRight !== sawRight || (!typed && !sameOptions(cur.options, options))),
	};
	if (typed) out.marks.answer = String(right ?? '') || null;
	if (cur) { out.youtube = cur.video_id || out.youtube; out.start = Math.round(cur.start); out.end = cur.end > cur.start ? Math.round(cur.end) : out.end; }
	if (item) {
		out.off = hiddenAlready(item);
		if (['el_question', 'il_gist', 'test_question'].includes(item.source)) {
			const ids = (await db('question_lines').where({ source: item.source, source_id: item.source_id }).select('line_id')).map((x: any) => String(x.line_id));
			if (ids.length) out.askedIds = ids;
		} else if (item.source === 'il_trap') {
			const s = await db('il_sentences').where('id', item.source_id).first('line_id');
			if (s?.line_id) out.askedIds = [String(s.line_id)];
		}
	}
	const clipId = item?.source === 'clip' ? String(item.source_id) : delivery?.source?.type === 'clip' ? delivery.source.id : null;
	if (clipId) {
		const [d, b] = await Promise.all([db('daily_hidden_clips').where('clip_id', clipId).first('clip_id'), db('practice_hidden_clips').where('clip_id', clipId).first('clip_id')]);
		out.off = out.off || !!d || (delivery?.channel === 'bank' && !!b);
	}
	return out;
}

async function intensiveParts(db: Db, row: any): Promise<Parts & { lessonVideo: string }> {
	const lesson = await db('il_lessons').where('id', row.lesson_id).first('source_video_id', 'gist_prompt', 'gist_options', 'gist_answer', 'gist_explain', 'start_ms', 'end_ms');
	const s = row.sentence_n ? await db('il_sentences_v').where({ lesson_id: row.lesson_id, n: row.sentence_n }).first('line_id', 'start_ms', 'end_ms', 'text') : null;
	const d = row.delivery ?? null;
	const gist = row.issue === 'wrong_answer' ? d?.gist ?? null : null;
	const sawText: string | null = d?.sentence?.text ?? null;
	const text = s?.text ?? sawText;
	let ask: any = null;
	if (gist) {
		const options = (gist.options as string[]).map((t, i) => ({ id: `o${i}`, text: t }));
		const now = (lesson?.gist_options as string[] | undefined) ?? [];
		ask = { kind: 'choice', prompt: gist.prompt ?? lesson?.gist_prompt ?? '', options, right: `o${gist.answer}`, picked: null, typed: null, explain: lesson?.gist_explain ?? null,
			changed: JSON.stringify(now) !== JSON.stringify(gist.options) || lesson?.gist_answer !== gist.answer };
	} else if (text) {
		ask = { kind: 'typed', prompt: 'Nghe và gõ lại câu', options: [], right: sawText ?? text, picked: null, typed: row.typed ?? null, explain: null, changed: false };
	}
	return {
		youtube: null, lessonVideo: String(lesson?.source_video_id ?? ''), start: Number(s?.start_ms ?? d?.sentence?.start_ms ?? lesson?.start_ms ?? 0), end: Number(s?.end_ms ?? d?.sentence?.end_ms ?? lesson?.end_ms ?? 0),
		askedIds: s?.line_id ? [String(s.line_id)] : null, ask,
		thenText: sawText && s?.text && flat(sawText) !== flat(s.text) ? sawText : null,
		marks: { en: null, tr: null, answer: null }, off: false,
	};
}

async function extensiveParts(db: Db, row: any): Promise<Parts & { lessonVideo: string }> {
	const lesson = await db('el_lessons').where('id', row.lesson_id).first('source_video_id', 'start_ms', 'end_ms');
	const saw = row.delivery?.question ?? null;
	const q = saw?.id && UUID_RE.test(String(saw.id)) ? await db('el_questions').where('id', saw.id).first('prompt', 'options', 'answer', 'explain', 'answer_start', 'answer_end') : null;
	let ask: any = null;
	if (saw) {
		const options = (saw.options as string[]).map((t, i) => ({ id: `o${i}`, text: t }));
		const now: string[] = q ? (typeof q.options === 'string' ? JSON.parse(q.options) : q.options) : [];
		ask = { kind: 'choice', prompt: saw.prompt, options, right: `o${saw.answer}`, picked: null, typed: null, explain: saw.explain ?? null,
			changed: !!q && (q.prompt !== saw.prompt || q.answer !== saw.answer || JSON.stringify(now) !== JSON.stringify(saw.options)) };
	}
	let ids: string[] | null = null;
	if (saw?.id) {
		const k = await db('question_lines').where({ source: 'el_question', source_id: saw.id }).select('line_id');
		if (k.length) ids = k.map((x: any) => String(x.line_id));
	}
	const start = Number(q?.answer_start ?? lesson?.start_ms ?? 0);
	const end = Number(q?.answer_end ?? 0) > start ? Number(q.answer_end) : start + 12_000;
	return { youtube: null, lessonVideo: String(lesson?.source_video_id ?? ''), start, end, askedIds: ids, ask, thenText: null, marks: { en: null, tr: null, answer: null }, off: false };
}

const norm = (t: unknown) => flat(t).toLowerCase();

export async function reportDetail(db: Db, box: Box, id: string) {
	if (!UUID_RE.test(id)) return null;
	const row = await db(TABLE[box]).where({ id }).first();
	if (!row) return null;
	const parts: Parts & { lessonVideo?: string } = box === 'question' ? await questionParts(db, row) : box === 'intensive' ? await intensiveParts(db, row) : await extensiveParts(db, row);
	const video = parts.lessonVideo
		? await db('source_videos').where('id', parts.lessonVideo).first('id', 'youtube_video_id', 'title')
		: parts.youtube ? await db('source_videos').where('youtube_video_id', parts.youtube).first('id', 'youtube_video_id', 'title') : null;
	const lines = video ? await contextLines(db, video.id, { ids: parts.askedIds, start: parts.start, end: parts.end }) : [];
	// What the learner saw, when it differs from the sentence now: also from the lines the report kept
	let thenText = parts.thenText;
	if (!thenText && row.delivery?.lines?.length && lines.length) {
		const was = (row.delivery.lines as any[]).map((l) => flat(l.text)).join(' ');
		const now = lines.filter((l) => l.asked).map((l) => flat(l.text)).join(' ');
		if (was && now && norm(was) !== norm(now)) thenText = was;
	}
	const targets = await targetsOf(db, box, row);
	const askedFirst = lines.find((l) => l.asked);
	return {
		id: String(row.id), box, issue: row.issue, comment: row.comment ?? null, from: fromOf(box, row), date: row.date_created, status: row.status,
		resolution: row.resolution ?? null, note: row.status === 'new' ? row.resolution ?? null : null,
		undoable: row.status === 'done',
		group: await RELATED(db, box, row),
		video: video ? { id: String(video.id), youtube_id: video.youtube_video_id, title: video.title, start_ms: askedFirst?.start_ms ?? parts.start, end_ms: [...lines].reverse().find((l) => l.asked)?.end_ms ?? parts.end } : null,
		lines, then: thenText, ask: parts.ask, marks: parts.marks, off: parts.off,
		stops: targets.map((t) => ({ key: t.key, label: t.label, on: t.on, off: t.off })),
	};
}

/** Close `ids` (the report and its group): one write, the same note on each */
export const closeRows = (trx: Db, box: Box, ids: string[], set: Record<string, unknown>) => trx(TABLE[box]).whereIn('id', ids).update(set);

export async function closeReport(db: Db, box: Box, id: string, body: any, userId: string | null) {
	if (!UUID_RE.test(id)) throw new ReportError('Không có báo lỗi này', 404);
	const action = String(body?.action ?? '');
	if (!['none', 'fixed', 'later', 'stop', 'undo'].includes(action)) throw new ReportError('Việc này không hợp lệ');
	return db.transaction(async (trx: Db) => {
		const row = await trx(TABLE[box]).where({ id }).forUpdate().first();
		if (!row) throw new ReportError('Không có báo lỗi này', 404);
		if (action === 'undo') {
			if (row.status !== 'done') throw new ReportError('Báo lỗi này chưa đóng');
			const ids: string[] = row.handled?.group?.length ? row.handled.group : [id];
			const targets = await targetsOf(trx, box, row, true);
			for (const t of targets) if (row.handled?.keys && t.key in row.handled.keys) await t.revert(trx, row.handled.keys[t.key]);
			await closeRows(trx, box, ids, { status: 'new', resolution: null, fixed: '{}', handled: null, handled_by: null, handled_at: null });
			return { status: 'new', ids };
		}
		if (row.status !== 'new') throw new ReportError('Báo lỗi này đã đóng rồi');
		if (action === 'later') {
			const note = String(body?.note ?? '').trim().slice(0, 1000);
			const text = body?.tech === true ? `Chuyển kỹ thuật${note ? `: ${note}` : ''}` : note;
			await closeRows(trx, box, [id], { resolution: text || null });
			return { status: 'new', ids: [id] };
		}
		const ids = [id, ...(await RELATED(trx, box, row))];
		// 'fixed': the content was put right somewhere else (the old editors); which part is not known here
		let resolution = action === 'fixed' ? 'Đã sửa nội dung' : 'Không có lỗi';
		const keys: Record<string, unknown> = {};
		if (action === 'stop') {
			const asked: string[] = Array.isArray(body?.keys) ? body.keys.map(String) : [];
			if (!asked.length) throw new ReportError('Chọn nơi cần ngừng');
			const targets = await targetsOf(trx, box, row);
			const picked = asked.map((k) => targets.find((t) => t.key === k));
			if (picked.some((t) => !t)) throw new ReportError('Có nơi không ngừng được');
			for (const t of picked as Target[]) { const before = await t.apply(trx); if (before) keys[t.key] = before; }
			resolution = `Đã ngừng hỏi: ${(picked as Target[]).map((t) => t.label.charAt(0).toLowerCase() + t.label.slice(1)).join('; ')}`;
		}
		await closeRows(trx, box, ids, {
			status: 'done', resolution, fixed: '{}', handled: JSON.stringify({ keys, group: ids }), handled_by: userId, handled_at: trx.fn.now(),
		});
		return { status: 'done', ids };
	});
}
