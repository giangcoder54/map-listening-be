/**
 * Fixing a report in place (docs/plan-code-admin-moi.md, batch 1B): the line (English, time, Vietnamese) and the question the
 * learner saw, saved and the report closed in one transaction. Reuses saveLine / queueLineEdit / resolveLineEdit (lib/lines.ts):
 * the rules for lines are not copied here. `usedIn` is not touched (it decides what needs approval); placesOf() is separate.
 */
import { LineError, lockLine, putSub, queueLineEdit, resolveLineEdit, saveLine, saveLineSubtitle, subsOfLines, usedIn } from './lines';
import { BASE } from './level/levelQuestions';
import { adjustmentPlan } from './level/adjust';
import { ReportError, RELATED, TABLE, closeRows, type Box } from './reports';

type Db = any;
const flat = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim();
const same = (a: unknown, b: unknown) => flat(a).toLowerCase() === flat(b).toLowerCase();
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' ? JSON.parse(v) : []);

/** Which stored question the learner's question is, and what can be edited of it */
export type Target =
	| { src: 'word'; sense: string; entry: string }
	| { src: 'el'; id: string; lesson: string }
	| { src: 'gist'; lesson: string }
	| { src: 'test'; id: string }
	| { src: 'clip'; id: string };

async function targetOf(db: Db, box: Box, row: any): Promise<Target | { none: string }> {
	if (box === 'extensive') {
		const q = row.delivery?.question?.id;
		const r = q ? await db('el_questions').where('id', q).first('id', 'lesson_id') : null;
		return r ? { src: 'el', id: r.id, lesson: r.lesson_id } : { none: 'Câu hỏi này không còn trong bài' };
	}
	if (box === 'intensive') return row.issue === 'wrong_answer' && row.delivery?.gist ? { src: 'gist', lesson: row.lesson_id } : { none: 'Câu điền từ không có ô riêng: sửa ở câu, muốn đổi bẫy thì mở bài Intensive' };
	if (row.source === 'word') {
		const o = await db('lex_occurrences').where('id', row.item_id).first('sense_id', 'entry_id');
		return o?.sense_id ? { src: 'word', sense: o.sense_id, entry: o.entry_id } : { none: 'Không tìm thấy nghĩa của từ' };
	}
	const d = row.delivery;
	const fromBank = d?.channel === 'bank' || d?.channel === 'sense' || d?.channel === 'review';
	const item = fromBank ? null : await db('learn_items').where('id', row.item_id).first('source', 'source_id');
	const at = item ? { type: item.source, id: item.source_id } : d?.source ?? null;
	if (!at) return { none: 'Không tìm thấy câu hỏi gốc' };
	if (at.type === 'el_question') { const r = await db('el_questions').where('id', at.id).first('lesson_id'); return r ? { src: 'el', id: at.id, lesson: r.lesson_id } : { none: 'Câu hỏi này không còn trong bài' }; }
	if (at.type === 'il_gist') return { src: 'gist', lesson: at.id };
	if (at.type === 'test_question') return { src: 'test', id: at.id };
	if (at.type === 'clip') return { src: 'clip', id: at.id };
	return { none: 'Câu này không có ô sửa riêng' };
}

/** The editable values of the question as stored now; null values = not editable here (`reason` says why) */
export async function askNow(db: Db, box: Box, id: string): Promise<{ values: Record<string, unknown> | null; reason: string | null }> {
	const row = await db(TABLE[box]).where({ id }).first();
	if (!row) return { values: null, reason: null };
	const t = await targetOf(db, box, row);
	if ('none' in t) return { values: null, reason: t.none };
	return read(db, t);
}

export async function read(db: Db, t: Target): Promise<{ values: Record<string, unknown> | null; reason: string | null }> {
	if (t.src === 'word') {
		const r = await db('lex_sense_translations').where({ sense_id: t.sense, lang: BASE }).first('short');
		return { values: { short: r?.short ?? '' }, reason: null };
	}
	if (t.src === 'el') {
		const q = await db('el_questions').where('id', t.id).first('prompt', 'options', 'answer', 'explain');
		return q ? { values: { prompt: q.prompt, options: list(q.options), right: q.answer, explain: q.explain ?? '' }, reason: null } : { values: null, reason: 'Câu hỏi này không còn trong bài' };
	}
	if (t.src === 'gist') {
		const l = await db('il_lessons').where('id', t.lesson).first('gist_prompt', 'gist_options', 'gist_answer', 'gist_explain');
		return l ? { values: { prompt: l.gist_prompt, options: list(l.gist_options), right: l.gist_answer, explain: l.gist_explain ?? '' }, reason: null } : { values: null, reason: 'Không tìm thấy bài' };
	}
	if (t.src === 'test') {
		const q = await db('test_questions').where('id', t.id).first('prompt', 'options', 'answer', 'explain');
		return q ? { values: { prompt: q.prompt, options: list(q.options), right: q.answer, explain: q.explain ?? '' }, reason: null } : { values: null, reason: 'Không tìm thấy câu test' };
	}
	const c = await db('listening_clips').where('id', t.id).first('answer', 'accept_also', 'answer_format', 'transcript');
	if (!c) return { values: null, reason: 'Không tìm thấy câu của Kho' };
	if (c.answer_format === 'choice') return { values: null, reason: 'Câu hỏi của Kho phải sửa trong Kho bài tập, vì có bản nháp và duyệt' };
	return { values: { answer: c.answer?.trim() || bracketOf(c.transcript), accept_also: c.accept_also ?? '' }, reason: null };
}

/** Most clips have no `answer` of their own: the learner fills the [bracketed] words of the transcript (lib/lessons.ts answerOf) */
const bracketOf = (transcript: unknown) => flat(/\[([^\]]+)\]/.exec(String(transcript ?? ''))?.[1]);
/** The same words with the brackets round `answer`; null when they do not say it */
export function rebracket(text: string, answer: string): string | null {
	const plain = text.replace(/[[\]]/g, '');
	const m = new RegExp(`(?<![\\w'’])${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\w'’])`, 'i').exec(plain);
	return m ? `${plain.slice(0, m.index)}[${m[0]}]${plain.slice(m.index + m[0].length)}` : null;
}
/** What to write so that a clip asks for `answer`: its own column when it has one, else the brackets move (in the cues too) */
function clipAnswer(clip: { answer: string | null; transcript: string | null; cues: any }, answer: string): Record<string, unknown> {
	if (clip.answer?.trim()) return { answer: answer.slice(0, 500) };
	if (same(answer, bracketOf(clip.transcript))) return {};
	const transcript = rebracket(String(clip.transcript ?? ''), answer);
	if (!transcript) throw new ReportError('Chữ cần điền phải có trong câu được nói', 422);
	const cues: { text: string }[] | null = Array.isArray(clip.cues) && clip.cues.length ? clip.cues : null;
	if (!cues) return { transcript };
	const at = cues.findIndex((q) => rebracket(q.text, answer));
	if (at < 0) throw new ReportError('Chữ cần điền phải nằm gọn trong một dòng phụ đề của đoạn này', 422);
	const next = cues.map((q, i) => ({ ...q, text: i === at ? rebracket(q.text, answer)! : q.text.replace(/[[\]]/g, '') }));
	return { cues: JSON.stringify(next), transcript: next.map((q) => q.text.trim()).filter(Boolean).join(' ') };
}

/** Where a fix would show, in the words of the screen. `part`: the line, or the question */
export async function placesOf(db: Db, box: Box, id: string, part: 'line' | 'ask', lineId?: string): Promise<string[]> {
	const row = await db(TABLE[box]).where({ id }).first();
	if (!row) return [];
	const out: string[] = [];
	const add = (t: string) => { if (!out.includes(t)) out.push(t); };
	if (part === 'line') {
		if (!lineId) return [];
		const uses = (await usedIn(db, [lineId])).get(lineId) ?? [];
		for (const u of uses) add(u.kind === 'extensive' ? `Extensive: ${u.title}` : u.kind === 'intensive' ? `Intensive: ${u.title}` : u.kind === 'test' ? 'Câu test tuần' : `Bài test nghe: ${u.title}`);
		if (await db('lex_occurrences').where('line_id', lineId).first('id')) add('Buổi hằng ngày: từ mới');
		if (await db('il_sentences').where('line_id', lineId).first('id')) add('Buổi hằng ngày: câu điền từ');
		const line = await db('video_lines').where('id', lineId).first('source_video_id', 'start_ms', 'end_ms', 'text');
		if (line && (await captionCopies(db, line)).length) add('Kho bài tập và Bài học: câu nghe cùng đoạn');
		return out;
	}
	const t = await targetOf(db, box, row);
	if ('none' in t) return [];
	if (t.src === 'word') { add('Buổi hằng ngày: từ mới'); return out; }
	if (t.src === 'el') { const l = await db('el_lessons').where('id', t.lesson).first('title'); add(`Extensive: ${l?.title ?? 'bài này'}`); }
	if (t.src === 'gist') { const l = await db('il_lessons').where('id', t.lesson).first('title'); add(`Intensive: ${l?.title ?? 'bài này'}`); }
	if (t.src === 'test') add('Bài test tuần');
	if (t.src === 'clip') add('Kho bài tập hoặc Bài học');
	add('Buổi hằng ngày: cùng câu hỏi này');
	return out;
}

/** The caption lines of Kho and Bài học that are this line: same video, near times, and the English before the edit is the same */
async function captionCopies(db: Db, line: { source_video_id: string; start_ms: number; end_ms: number; text: string }) {
	const rows = await db('video_lines').where({ source_video_id: line.source_video_id, kind: 'caption' })
		.whereBetween('start_ms', [line.start_ms - 300, line.start_ms + 300]).whereBetween('end_ms', [line.end_ms - 500, line.end_ms + 500]).select('id', 'text');
	return rows.filter((r: any) => same(r.text, line.text));
}

/** Put `text` in the clips that show this caption; the database then builds their caption lines (clip_lines_sync). A clip whose
 *  [answer] is no longer said keeps its words. Returns the caption lines that say `text` now. */
async function rewordClips(trx: Db, captionId: string, text: string): Promise<string[]> {
	const out = new Set<string>();
	const rows = await trx('listening_clip_lines as cl').join('listening_clips as c', 'c.id', 'cl.clip_id').where('cl.line_id', captionId).select('c.id', 'c.cues', 'c.transcript', 'cl.sort');
	for (const r of rows) {
		const cues: { start_ms: number; text: string }[] | null = Array.isArray(r.cues) && r.cues.length ? r.cues : null;
		// Only a clip cut the same way as its lines can be followed line by line
		const said = cues ? cues[r.sort]?.text : r.sort === 0 ? r.transcript : null;
		if (!said || !same(String(said).replace(/[[\]]/g, ''), (await trx('video_lines').where('id', captionId).first('text'))?.text ?? '')) continue;
		const answer = /\[([^\]]*)\]/.exec(said)?.[1];
		let next = text;
		if (answer !== undefined) {
			const at = text.toLowerCase().indexOf(answer.toLowerCase());
			if (at < 0) continue;
			next = `${text.slice(0, at)}[${text.slice(at, at + answer.length)}]${text.slice(at + answer.length)}`;
		} else if (/[[\]]/.test(said)) continue;
		const list = cues?.map((q, i) => (i === r.sort ? { ...q, text: next } : q)) ?? null;
		await trx('listening_clips').where('id', r.id).update({ transcript: list ? list.map((q) => q.text.trim()).filter(Boolean).join(' ') : next, ...(list ? { cues: JSON.stringify(list) } : {}), date_updated: trx.fn.now() });
		const now = await trx('listening_clip_lines').where({ clip_id: r.id, sort: r.sort }).first('line_id');
		if (now) out.add(now.line_id);
	}
	return [...out];
}

type LineFix = { line_id: string; text?: string; tr?: string; start_ms?: number; end_ms?: number; tr_ok?: boolean; expected: { text: string; tr_raw: string | null; start_ms: number; end_ms: number } }

async function fixLine(trx: Db, f: LineFix, actor: { id: string | null; admin: boolean }) {
	const exp = f.expected;
	const line = await lockLine(trx, f.line_id, { text: exp.text, start_ms: exp.start_ms, end_ms: exp.end_ms });
	const cur = (await subsOfLines(trx, [f.line_id], BASE, { stale: true })).get(f.line_id) ?? null;
	if ((exp.tr_raw ?? null) !== (cur?.text ?? null)) throw new ReportError('Nội dung vừa được người khác sửa', 409);
	const textChanged = f.text !== undefined && flat(f.text) !== flat(line.text);
	const timeChanged = (f.start_ms !== undefined && f.start_ms !== line.start_ms) || (f.end_ms !== undefined && f.end_ms !== line.end_ms);
	const trChanged = f.tr !== undefined && String(f.tr).trim() !== (cur?.text ?? '');
	let subtitle: { lang: string; text: string; expectedText: string | null } | undefined;
	if (trChanged) subtitle = { lang: BASE, text: String(f.tr).trim(), expectedText: cur?.text ?? null };
	// The English changed and the Vietnamese was left alone: it stays only when the team said it is still right
	else if (textChanged && cur && !cur.stale && f.tr_ok) subtitle = { lang: BASE, text: cur.text, expectedText: cur.text };
	let places = 0;
	if (textChanged || timeChanged) {
		const patch: Record<string, unknown> = {};
		if (f.text !== undefined) patch.text = f.text;
		if (f.start_ms !== undefined) patch.start_ms = f.start_ms;
		if (f.end_ms !== undefined) patch.end_ms = f.end_ms;
		const expected = { text: line.text, start_ms: line.start_ms, end_ms: line.end_ms };
		const queued = await queueLineEdit(trx, f.line_id, patch, { expected, subtitle, author: String(actor.id) });
		if (queued) {
			// Used by published content: only an admin approves. They have seen the list of places, so saving is approving.
			if (!actor.admin) return { pending: true, places };
			await resolveLineEdit(trx, queued.pending_review, String(actor.id), 'published');
		} else await saveLine(trx, f.line_id, patch, { expected, subtitle });
	} else if (subtitle) await saveLineSubtitle(trx, f.line_id, subtitle);
	// Kho and Bài học clips keep their own words, with the [answer] in them: followed when it is the same sentence
	if (textChanged || trChanged) {
		for (const c of await captionCopies(trx, line)) {
			const ids = textChanged ? await rewordClips(trx, c.id, flat(f.text)) : [c.id];
			if (trChanged) for (const id of ids) await putSub(trx, id, BASE, subtitle!.text);
			if (ids.length) places++;
		}
	}
	return { pending: false, places };
}

export type AskFix = { prompt?: string; options?: string[]; right?: number; explain?: string; short?: string; answer?: string; accept_also?: string; expected: Record<string, unknown> }

export async function fixAsk(trx: Db, t: Target, f: AskFix) {
	const now = await read(trx, t);
	if (!now.values) throw new ReportError(now.reason || 'Câu hỏi này không sửa ở đây được', 422);
	if (JSON.stringify(now.values) !== JSON.stringify(f.expected)) throw new ReportError('Nội dung vừa được người khác sửa', 409);
	const choice = () => {
		const prompt = flat(f.prompt), options = (f.options ?? []).map(flat), right = Number(f.right);
		const n = t.src === 'gist' ? 3 : null;
		if (!prompt) throw new ReportError('Câu hỏi cần có chữ', 422);
		if (options.some((o) => !o) || (n ? options.length !== n : options.length < 2 || options.length > 4)) throw new ReportError(n ? 'Cần đúng 3 đáp án' : 'Cần 2 đến 4 lựa chọn, không để trống', 422);
		if (!Number.isInteger(right) || right < 0 || right >= options.length) throw new ReportError('Chọn đáp án đúng', 422);
		return { prompt, options, right, explain: flat(f.explain) || null };
	};
	if (t.src === 'word') {
		const short = flat(f.short).slice(0, 120);
		if (!short) throw new ReportError('Nghĩa cần có chữ', 422);
		// the English meaning and the example stay as they are; only the meaning shown in Vietnamese changes
		const cur = await trx('lex_sense_translations').where({ sense_id: t.sense, lang: BASE }).first('short', 'meaning');
		await trx('lex_sense_translations').where({ sense_id: t.sense, lang: BASE })
			.update({ short, meaning: cur && cur.meaning && cur.meaning !== cur.short ? cur.meaning : short, source: 'admin', reviewed: true });
	} else if (t.src === 'el') {
		const c = choice();
		await trx('el_questions').where('id', t.id).update({ prompt: c.prompt.slice(0, 500), options: JSON.stringify(c.options.map((o) => o.slice(0, 300))), answer: c.right, explain: c.explain?.slice(0, 500) ?? null });
		await trx('el_lessons').where('id', t.lesson).update({ date_updated: trx.fn.now() });
	} else if (t.src === 'gist') {
		const c = choice();
		await trx('il_lessons').where('id', t.lesson).update({ gist_prompt: c.prompt.slice(0, 400), gist_options: JSON.stringify(c.options.map((o) => o.slice(0, 300))), gist_answer: c.right, gist_explain: c.explain?.slice(0, 600) ?? null, date_updated: trx.fn.now() });
	} else if (t.src === 'test') {
		const c = choice();
		await trx('test_questions').where('id', t.id).update({ prompt: c.prompt, options: JSON.stringify(c.options), answer: c.right, explain: c.explain, date_updated: trx.fn.now() });
	} else {
		const answer = flat(f.answer);
		if (!answer) throw new ReportError('Đáp án cần có chữ', 422);
		const clip = await trx('listening_clips').where('id', t.id).forUpdate().first('answer', 'transcript', 'cues');
		await trx('listening_clips').where('id', t.id).update({ ...clipAnswer(clip, answer), accept_also: String(f.accept_also ?? '').split('\n').map(flat).filter(Boolean).join('\n') || null, date_updated: trx.fn.now() });
	}
}

/**
 * Save the line and/or the question, then close the report and the ones about the same question. A line edit that needs approval
 * from an editor is queued and the report stays open (`pending`). `detailLines`: the lines that may be edited (from reportDetail).
 */
export async function fixReport(db: Db, box: Box, id: string, body: { line?: LineFix; ask?: AskFix }, actor: { id: string | null; admin: boolean }, editableLines: string[]) {
	if (!body?.line && !body?.ask) throw new ReportError('Chưa có gì để lưu');
	if (body.line && !editableLines.includes(String(body.line.line_id))) throw new ReportError('Câu này không sửa từ báo lỗi này được', 422);
	let result: { pending: boolean; ids: string[]; places: number; fixed: string[] } | null = null;
	try {
		result = await db.transaction(async (trx: Db) => {
			const row = await trx(TABLE[box]).where({ id }).forUpdate().first();
			if (!row) throw new ReportError('Không có báo lỗi này', 404);
			if (row.status !== 'new') throw new ReportError('Báo lỗi này đã đóng rồi');
			let places = 0, pending = false;
			const fixed: string[] = [];
			if (body.ask) {
				const t = await targetOf(trx, box, row);
				if ('none' in t) throw new ReportError(t.none, 422);
				await fixAsk(trx, t, body.ask);
				fixed.push('ask');
			}
			if (body.line) {
				const r = await fixLine(trx, body.line, actor);
				places += r.places; pending = r.pending;
				if (!pending) fixed.push('line');
			}
			const ids = [id, ...(await RELATED(trx, box, row))];
			if (!pending) {
				const text = fixed.length === 2 ? 'Đã sửa phụ đề và câu hỏi' : fixed[0] === 'line' ? 'Đã sửa phụ đề' : 'Đã sửa câu hỏi';
				await closeRows(trx, box, ids, { status: 'done', resolution: text, fixed: `{${fixed.join(',')}}`, handled: JSON.stringify({ keys: {}, group: ids, fixed: true }), handled_by: actor.id, handled_at: trx.fn.now() });
			}
			return { pending, ids, places, fixed };
		});
	} catch (e) {
		if (e instanceof LineError) throw new ReportError(e.message, e.status);
		throw e;
	}
	// Learners already scored wrong by a wrong answer: how many, so the screen can offer to give the points back
	let adjust: { people: number } | null = null;
	if (result && !result.pending && box === 'question' && result.fixed.includes('ask')) {
		const plan = await adjustmentPlan(db, id).catch(() => null);
		if (plan?.item && !plan.reason) {
			const people = new Set([...plan.tests.map((x) => x.user_id), ...plan.skills.map((x) => x.user_id), ...plan.mistakes.map((x) => x.user_id)]).size;
			if (people) adjust = { people };
		}
	}
	return { ...result!, adjust };
}

