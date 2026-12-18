/**
 * Diagnostic test for the team (/admin/library?tab=test): publish a form, edit its items and wrong answers, see how each
 * question performs, and edit the learner-facing texts of the error groups.
 *
 *   GET  /admin/diag/forms                 forms with item counts, speaking speed and attempts
 *   POST /admin/diag/forms                 new draft form  { title, for_levels, level_bands, note }  (code is made here)
 *   DELETE /admin/diag/forms/:id           delete a form nobody took (409 otherwise; form A is the fallback and stays)
 *   PUT  /admin/diag/forms/:id             { status, level_bands, note, for_levels }  publishing needs one right option on every item
 *   GET  /admin/diag/forms/:id/items       items with options and how often each was answered right / skipped / needed the slow listen
 *   POST /admin/diag/forms/:id/items       add an item  { part, line_id (a sentence line of a video: pick it in the Transcript list), target_text, group_code, family_code, skill_slug, level, options[] }
 *   PUT  /admin/diag/items/:id             edit it (options are replaced)
 *   DELETE /admin/diag/items/:id           delete an item never answered; an answered one is set to draft instead
 *   PUT  /admin/diag/forms/:id/passage     the passage: { start_line_id, end_line_id, cover } (a video window between two sentence lines)
 *   POST /admin/diag/forms/:id/questions   add a long-passage question { half, answer_line_ids[], right_index, lang, prompt, options[] }
 *   PUT  /admin/diag/questions/:id         edit one language of it (the shared fields apply to all languages)
 *   DELETE /admin/diag/questions/:id       delete it
 *   GET  /admin/diag/groups                groups with texts per language
 *   PUT  /admin/diag/groups/:code/:lang    { name, short, advice, example, methods }
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { gapOf } from '../lib/diag/diagGap';
import { applyEvidence, intensiveEvidence } from '../lib/evidence';

const PARTS = ['anchor', 'decode', 'speed', 'vocab', 'accent', 'word', 'number', 'phrase', 'meaning'];
const STATUS = ['draft', 'published', 'archived'];
const LANGS = ['vi-VN', 'en-US'];
const SELF_LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];

export function registerAdminDiagRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try { return await h(req, res); } catch (e: any) {
			logger?.error?.(`[admin-diag] ${req.method} ${req.path} failed: ${String(e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const bad = (res: any, message: string) => res.status(400).json({ success: false, message });

	router.get('/admin/diag/forms', staff(async (_req: any, res: any) => {
		const rows = (await database.raw(`SELECT f.id, f.code, f.status, f.title, f.note, f.level_bands, f.for_levels, f.date_updated,
			(SELECT count(*)::int FROM diag_items i WHERE i.form_id = f.id) AS items,
			(SELECT count(*)::int FROM diag_items i WHERE i.form_id = f.id AND i.mode IN ('type', 'full')) AS typed,
			(SELECT round(avg(s.wpm))::int FROM diag_items i JOIN il_sentences s ON s.id = i.il_sentence_id WHERE i.form_id = f.id) AS wpm,
			(SELECT count(*)::int FROM diag_questions q WHERE q.form_id = f.id) AS questions,
			(SELECT count(*)::int FROM diag_attempts a WHERE a.form_id = f.id) AS attempts,
			(SELECT count(*)::int FROM diag_attempts a WHERE a.form_id = f.id AND a.stopped_early) AS stopped
			FROM diag_forms f ORDER BY f.code`)).rows;
		return res.json({ success: true, data: rows });
	}));

	/** The settings a form can be created or edited with */
	const readForm = (b: any): { error: string } | { patch: any } => {
		const patch: any = {};
		if (b.note !== undefined) patch.note = String(b.note).slice(0, 500);
		if (b.title !== undefined) {
			patch.title = String(b.title).trim().slice(0, 100);
			if (!patch.title) return { error: 'Đặt tên cho đề' };
		}
		if (b.level_bands !== undefined) {
			const bands = Array.isArray(b.level_bands) ? b.level_bands : [];
			if (!bands.length || bands.some((x: any) => !Number.isFinite(x?.min) || x.min < 0 || x.min > 100 || !Number.isInteger(x?.level) || x.level < 1 || x.level > 9)) return { error: 'Cách chấm: điểm từ 0 đến 100, level từ 1 đến 9' };
			if (!bands.some((x: any) => x.min === 0)) return { error: 'Cách chấm cần một mốc bắt đầu từ 0 điểm' };
			patch.level_bands = JSON.stringify(bands.map((x: any) => ({ min: x.min, level: x.level })).sort((a: any, z: any) => z.min - a.min));
		}
		if (b.for_levels !== undefined) {
			const levels = Array.isArray(b.for_levels) ? b.for_levels.map(String) : [];
			if (!levels.length || levels.some((x: string) => !SELF_LEVELS.includes(x))) return { error: 'Chọn đề này dành cho ai' };
			patch.for_levels = levels;
		}
		return { patch };
	};

	router.post('/admin/diag/forms', staff(async (req: any, res: any) => {
		const b = req.body || {};
		const r = readForm({ title: b.title ?? '', for_levels: b.for_levels ?? [], level_bands: b.level_bands ?? [], note: b.note ?? '' });
		if ('error' in r) return bad(res, r.error);
		const used = new Set((await database('diag_forms').select('code')).map((f: any) => f.code));
		let k = 1;
		while (used.has(`T${k}`)) k++;
		const [row] = await database('diag_forms').insert({ code: `T${k}`, status: 'draft', ...r.patch }).returning('id');
		return res.json({ success: true, data: { id: row.id ?? row } });
	}));

	router.delete('/admin/diag/forms/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const form = await database('diag_forms').where('id', id).first('code');
		if (!form) return res.status(404).json({ success: false });
		if (form.code === 'A') return res.status(409).json({ success: false, message: 'Đề A là đề dự phòng, không xoá được' });
		if (await database('diag_attempts').where('form_id', id).first()) return res.status(409).json({ success: false, message: 'Đề đã có người làm: ẩn đi thay vì xoá' });
		await database('diag_forms').where('id', id).delete();
		return res.json({ success: true });
	}));

	router.put('/admin/diag/forms/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const b = req.body || {};
		const r = readForm(b);
		if ('error' in r) return bad(res, r.error);
		const patch: any = { ...r.patch, date_updated: database.fn.now() };
		if (b.status !== undefined) {
			if (!STATUS.includes(b.status)) return bad(res, 'Trạng thái không hợp lệ');
			if (b.status === 'published') {
				if (!(await database('diag_items').where({ form_id: id, status: 'published' }).first('id'))) return bad(res, 'Đề chưa có câu nào');
				const broken = (await database.raw(`SELECT count(*)::int AS n FROM diag_items i WHERE i.form_id = ? AND i.status = 'published'
					AND (SELECT count(*) FROM diag_options o WHERE o.item_id = i.id AND o.is_right) <> 1`, [id])).rows[0].n;
				if (broken) return bad(res, `${broken} câu chưa có đúng một đáp án đúng`);
				const lost = (await database.raw(`SELECT count(*)::int AS n FROM diag_items i LEFT JOIN il_sentences s0 ON s0.id = i.il_sentence_id WHERE i.form_id = ? AND i.status = 'published' AND coalesce(i.line_id, s0.line_id) IS NULL`, [id])).rows[0].n;
				if (lost) return bad(res, `${lost} câu chưa có câu trong video để nghe (câu gốc đã bị xoá): chọn lại câu hoặc chuyển sang nháp`);
			}
			patch.status = b.status;
		}
		if (!(await database('diag_forms').where('id', id).update(patch))) return res.status(404).json({ success: false });
		return res.json({ success: true });
	}));

	router.get('/admin/diag/forms/:id/items', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		// The line an item plays: its own (line_id) or, for an older one, the line of its Intensive sentence
		const items = (await database.raw(`SELECT i.id, i.sort, i.part, i.mode, i.target_text, i.group_code, i.family_code, i.skill_slug, i.level, i.status,
				vl.id AS line_id, vl.text AS sentence, vl.start_ms, vl.end_ms, sv.youtube_video_id AS video_id, sv.title AS video_title,
				coalesce(i.wpm, s0.wpm) AS wpm, coalesce(i.accent, s0.accent) AS accent, i.level9,
				(vl.id IS NULL) AS no_line,
				(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id) AS answered,
				(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.is_right) AS right_n,
				(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.option_id IS NULL) AS skipped,
				(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.slow_is_right) AS slow_saved
				FROM diag_items i LEFT JOIN il_sentences s0 ON s0.id = i.il_sentence_id
				LEFT JOIN video_lines vl ON vl.id = coalesce(i.line_id, s0.line_id) LEFT JOIN source_videos sv ON sv.id = vl.source_video_id
				WHERE i.form_id = ? ORDER BY i.sort`, [id])).rows;
		const opts = items.length ? await database('diag_options').whereIn('item_id', items.map((i: any) => i.id)).orderBy('sort') : [];
		const picks = items.length ? (await database.raw(`SELECT option_id, count(*)::int AS n FROM diag_answers WHERE item_id = ANY(?::uuid[]) AND option_id IS NOT NULL GROUP BY option_id`, [items.map((i: any) => i.id)])).rows : [];
		const pickOf = new Map(picks.map((p: any) => [p.option_id, p.n]));
		const { passage, questions } = await passageOf(id);
		return res.json({ success: true, data: { passage, items: items.map((i: any) => ({ ...i, options: opts.filter((o: any) => o.item_id === i.id).map((o: any) => ({ id: o.id, text: o.text, is_right: o.is_right, cause_group: o.cause_group, cause_family: o.cause_family, picked: pickOf.get(o.id) ?? 0 })) })), questions } });
	}));

	/** The long passage of a form: its video and window, and each question with the lines that hold its answer and its texts per language */
	const passageOf = async (formId: string) => {
		const form = await database('diag_forms').where('id', formId).first('passage_video_id', 'passage_start_ms', 'passage_end_ms', 'passage_cover');
		const pv = form?.passage_video_id ? await database('source_videos').where('id', form.passage_video_id).first('id', 'youtube_video_id', 'title') : null;
		const qs = await database('diag_questions as q').where('q.form_id', formId).orderBy('q.sort').select('q.id', 'q.half', 'q.sort', 'q.right_index', 'q.il_lesson_id');
		const ids = qs.map((q: any) => q.id);
		const tr = ids.length ? await database('diag_question_translations').whereIn('question_id', ids) : [];
		const ln = ids.length ? await database('diag_question_lines as k').join('video_lines as vl', 'vl.id', 'k.line_id').whereIn('k.question_id', ids).orderBy('vl.start_ms').select('k.question_id', 'vl.id', 'vl.text', 'vl.start_ms', 'vl.end_ms') : [];
		return {
			passage: pv ? { video_id: pv.youtube_video_id, video_title: pv.title, start_ms: form.passage_start_ms, end_ms: form.passage_end_ms, cover: !!form.passage_cover } : null,
			questions: qs.map((q: any) => ({ id: q.id, half: q.half, sort: q.sort, right_index: q.right_index, legacy: !!q.il_lesson_id && !ln.some((l: any) => l.question_id === q.id),
				lines: ln.filter((l: any) => l.question_id === q.id).map(({ id, text, start_ms, end_ms }: any) => ({ id, text, start_ms, end_ms })),
				tr: Object.fromEntries(tr.filter((t: any) => t.question_id === q.id).map((t: any) => [t.lang, { prompt: t.prompt, options: typeof t.options === 'string' ? JSON.parse(t.options) : t.options }])) })),
		};
	};
	
	/** Set the passage: it starts at the first sentence line and ends at the last one (same video); cover hides the picture while it plays */
	router.put('/admin/diag/forms/:id/passage', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const b = req.body || {};
		// only the cover changes: no lines given
		if (!b.start_line_id && !b.end_line_id) {
			const ok = await database('diag_forms').where('id', id).whereNotNull('passage_video_id').update({ passage_cover: !!b.cover });
			return ok ? res.json({ success: true }) : bad(res, 'Đề chưa có đoạn nghe');
		}
		const from = await lineOf(String(b.start_line_id || ''));
		const to = await lineOf(String(b.end_line_id || ''));
		if (!from || !to) return bad(res, 'Chọn câu đầu và câu cuối của đoạn nghe');
		const a = await database('video_lines').where('id', from.id).first('source_video_id');
		const c = await database('video_lines').where('id', to.id).first('source_video_id');
		if (!a || a.source_video_id !== c?.source_video_id) return bad(res, 'Hai câu phải cùng một video');
		if (!(to.end_ms > from.start_ms)) return bad(res, 'Câu cuối phải sau câu đầu');
		const ok = await database('diag_forms').where('id', id).update({ passage_video_id: a.source_video_id, passage_start_ms: from.start_ms, passage_end_ms: to.end_ms, passage_cover: !!b.cover });
		return ok ? res.json({ success: true }) : res.status(404).json({ success: false });
	}));

	const readQuestion = async (b: any, formId: string) => {
		const form = await database('diag_forms').where('id', formId).first('passage_video_id');
		if (!form?.passage_video_id) return { error: 'Chọn đoạn nghe của đề trước' };
		const half = Number(b.half) === 2 ? 2 : 1;
		const lineIds = [...new Set((Array.isArray(b.answer_line_ids) ? b.answer_line_ids : []).map(String).filter((x: string) => UUID_RE.test(x)))] as string[];
		if (!lineIds.length) return { error: 'Chọn ít nhất một câu chứa đáp án' };
		const found = await database('video_lines').whereIn('id', lineIds).where({ kind: 'sentence', source_video_id: form.passage_video_id }).count('* as n').first();
		if (Number(found?.n) !== lineIds.length) return { error: 'Có câu không thuộc video của đoạn nghe' };
		const lang = LANGS.includes(String(b.lang)) ? String(b.lang) : 'vi-VN';
		const prompt = String(b.prompt || '').trim().slice(0, 300);
		const options = (Array.isArray(b.options) ? b.options : []).map((o: any) => String(o || '').trim().slice(0, 300)).filter(Boolean);
		if (!prompt) return { error: 'Câu hỏi không được trống' };
		if (options.length < 2 || options.length > 4) return { error: 'Cần từ 2 đến 4 đáp án' };
		if (new Set(options.map((o: string) => o.toLowerCase())).size !== options.length) return { error: 'Có hai đáp án giống nhau' };
		const right = Number(b.right_index);
		if (!Number.isInteger(right) || right < 0 || right >= options.length) return { error: 'Chọn đáp án đúng' };
		return { value: { half, lineIds, lang, prompt, options, right } };
	};
	const writeLines = async (trx: any, qid: string, lineIds: string[]) => {
		await trx('diag_question_lines').where('question_id', qid).delete();
		await trx('diag_question_lines').insert(lineIds.map((line_id) => ({ question_id: qid, line_id })));
	};

	router.post('/admin/diag/forms/:id/questions', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const r = await readQuestion(req.body || {}, id);
		if ('error' in r) return bad(res, r.error!);
		const v = r.value!;
		const qid = await database.transaction(async (trx: any) => {
			const next = ((await trx('diag_questions').where('form_id', id).max('sort as m').first())?.m ?? 0) + 1;
			const [row] = await trx('diag_questions').insert({ form_id: id, sort: next, half: v.half, answer_sentences: '{}', right_index: v.right }).returning('id');
			const qid = row.id ?? row;
			await trx('diag_question_translations').insert({ question_id: qid, lang: v.lang, prompt: v.prompt, options: JSON.stringify(v.options) });
			await writeLines(trx, qid, v.lineIds);
			return qid;
		});
		return res.json({ success: true, data: { id: qid } });
	}));

	/** Edit one question in one language. The answer lines, right answer and half are the question's own and shared by all
	 *  languages; another language keeps its text and must keep the same number of options. */
	router.put('/admin/diag/questions/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const q = await database('diag_questions').where('id', id).first('form_id');
		if (!q) return res.status(404).json({ success: false });
		const r = await readQuestion(req.body || {}, q.form_id);
		if ('error' in r) return bad(res, r.error!);
		const v = r.value!;
		const others = await database('diag_question_translations').where('question_id', id).whereNot('lang', v.lang);
		for (const t of others) {
			const n = (typeof t.options === 'string' ? JSON.parse(t.options) : t.options).length;
			if (n !== v.options.length) return bad(res, `Bản ${t.lang} có ${n} đáp án: sửa cho cùng số đáp án trước khi đổi số đáp án ở đây`);
		}
		await database.transaction(async (trx: any) => {
			await trx('diag_questions').where('id', id).update({ half: v.half, right_index: v.right });
			await trx('diag_question_translations').insert({ question_id: id, lang: v.lang, prompt: v.prompt, options: JSON.stringify(v.options) }).onConflict(['question_id', 'lang']).merge();
			await writeLines(trx, id, v.lineIds);
		});
		return res.json({ success: true });
	}));

	router.delete('/admin/diag/questions/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		return (await database('diag_questions').where('id', id).delete()) ? res.json({ success: true }) : res.status(404).json({ success: false });
	}));

	/** The sentence line an item plays (video_lines, kind 'sentence'): the one place its text and time live */
	const lineOf = async (id: string) => (UUID_RE.test(id) ? (await database('video_lines').where({ id, kind: 'sentence' }).first('id', 'text', 'start_ms', 'end_ms')) || null : null);
	const readItem = async (b: any) => {
		const part = String(b.part || '');
		if (!PARTS.includes(part)) return { error: 'Phần không hợp lệ' };
		const line = await lineOf(String(b.line_id || ''));
		if (!line) return { error: 'Chưa chọn câu trong video' };
		const target = String(b.target_text || '').trim().slice(0, 200);
		if (!target) return { error: 'Cụm cần nghe không được trống' };
		const mode = b.mode === 'type' || b.mode === 'full' ? b.mode : 'choice';
		// A whole sentence is typed: no options to write, the phrase itself is the one right answer
		if (mode === 'full' && !gapOf(line.text, target)) return { error: 'Cụm cần nghe không nằm trong câu' };
		if (mode === 'full' && part === 'anchor') return { error: 'Câu mốc dễ không dùng dạng chép cả câu' };
		const options = mode === 'full' ? [{ text: target, is_right: true, cause_group: null, cause_family: null }] : (Array.isArray(b.options) ? b.options : []).map((o: any) => ({ text: String(o?.text || '').trim().slice(0, 200), is_right: !!o?.is_right, cause_group: o?.cause_group || null, cause_family: o?.cause_family || null })).filter((o: any) => o.text);
		if (mode !== 'full' && (options.length < 2 || options.length > 6)) return { error: 'Cần từ 2 đến 6 đáp án' };
		if (options.filter((o: any) => o.is_right).length !== 1) return { error: 'Cần đúng một đáp án đúng' };
		if (new Set(options.map((o: any) => o.text.toLowerCase())).size !== options.length) return { error: 'Có hai đáp án giống nhau' };
		const level = Number(b.level) === 2 ? 2 : 1;
		// speed of the line when the team gives none; accent and the 1-9 level are optional
		const words = String(line.text).trim().split(/\s+/).filter(Boolean).length;
		const auto = line.end_ms > line.start_ms ? Math.round(Math.min(400, Math.max(40, (words * 60000) / (line.end_ms - line.start_ms)))) : null;
		const l9 = Number(b.level9);
		return { value: { part, mode, line_id: line.id, il_sentence_id: null, wpm: Number.isFinite(Number(b.wpm)) && Number(b.wpm) > 0 ? Math.round(Number(b.wpm)) : auto,
			accent: ['us', 'uk'].includes(String(b.accent)) ? String(b.accent) : null, level9: Number.isInteger(l9) && l9 >= 1 && l9 <= 9 ? l9 : null,
			target_text: target, group_code: b.group_code || null, family_code: b.family_code || null, skill_slug: b.skill_slug || null, level, weight: level === 2 ? 1.5 : 1, status: b.status === 'draft' ? 'draft' : 'published' }, options };
	};
	const writeOptions = async (trx: any, itemId: string, options: any[]) => {
		await trx('diag_options').where('item_id', itemId).delete();
		await trx('diag_options').insert(options.map((o, k) => ({ item_id: itemId, sort: k, ...o })));
	};

	router.post('/admin/diag/forms/:id/items', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const r = await readItem(req.body || {});
		if ('error' in r) return bad(res, r.error!);
		const itemId = await database.transaction(async (trx: any) => {
			const next = ((await trx('diag_items').where('form_id', id).max('sort as m').first())?.m ?? 0) + 1;
			const [row] = await trx('diag_items').insert({ form_id: id, sort: next, ...r.value }).returning('id');
			await writeOptions(trx, row.id ?? row, r.options!);
			return row.id ?? row;
		});
		return res.json({ success: true, data: { id: itemId } });
	}));

	router.put('/admin/diag/items/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const r = await readItem(req.body || {});
		if ('error' in r) return bad(res, r.error!);
		const ok = await database.transaction(async (trx: any) => {
			if (!(await trx('diag_items').where('id', id).update(r.value))) return false;
			await writeOptions(trx, id, r.options!);
			return true;
		});
		return ok ? res.json({ success: true }) : res.status(404).json({ success: false });
	}));

	router.delete('/admin/diag/items/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		if (await database('diag_answers').where('item_id', id).first()) {
			await database('diag_items').where('id', id).update({ status: 'draft' });
			return res.json({ success: true, data: { retired: true } });
		}
		await database('diag_items').where('id', id).delete();
		return res.json({ success: true, data: { retired: false } });
	}));

	router.get('/admin/diag/groups', staff(async (_req: any, res: any) => {
		const groups = await database('diag_groups').orderBy([{ column: 'sort' }]);
		const tr = await database('diag_group_translations');
		return res.json({ success: true, data: groups.map((g: any) => ({ ...g, tr: Object.fromEntries(tr.filter((t: any) => t.group_code === g.code).map((t: any) => [t.lang, { name: t.name, mistake: t.mistake, short: t.short, advice: t.advice, example: t.example, methods: t.methods }])) })) });
	}));

	router.put('/admin/diag/groups/:code/:lang', staff(async (req: any, res: any) => {
		const code = String(req.params.code);
		const lang = String(req.params.lang);
		if (!LANGS.includes(lang) || !(await database('diag_groups').where('code', code).first())) return res.status(404).json({ success: false });
		const b = req.body || {};
		const name = String(b.name || '').trim().slice(0, 100);
		if (!name) return bad(res, 'Tên không được trống');
		let methods: any[] = [];
		try { methods = Array.isArray(b.methods) ? b.methods : JSON.parse(String(b.methods || '[]')); } catch { return bad(res, 'Cách luyện: JSON không hợp lệ'); }
		if (methods.some((m) => !m?.title || !['intensive', 'connected', 'review', 'extensive', 'words'].includes(m?.to))) return bad(res, 'Mỗi cách luyện cần title và to: intensive | connected | review | extensive | words');
		const row = { group_code: code, lang, name, mistake: String(b.mistake || '').trim().slice(0, 100) || null, short: String(b.short || '').slice(0, 200) || null, advice: String(b.advice || '').slice(0, 600) || null, example: String(b.example || '').slice(0, 120) || null, methods: JSON.stringify(methods) };
		await database('diag_group_translations').insert(row).onConflict(['group_code', 'lang']).merge();
		return res.json({ success: true });
	}));

	/** One-off: finished Intensive goes from before the profile existed become evidence (oldest first). Safe to run again: one writing per attempt. */
	router.post('/admin/diag/backfill', staff(async (_req: any, res: any) => {
		const attempts = await database('il_attempts as a').whereNotNull('a.finished_at')
			.whereNotExists(database('profile_evidence as e').whereRaw("e.source = 'il' AND e.ref_id = a.id::text")).orderBy('a.finished_at').select('a.id', 'a.user_id', 'a.lesson_id');
		let done = 0;
		for (const a of attempts) {
			// the first finish of a passage only: a repeat of the same passage says less about the ear than the first time
			const first = await database('il_attempts').where({ user_id: a.user_id, lesson_id: a.lesson_id }).whereNotNull('finished_at').orderBy('finished_at').first('id');
			if (first?.id !== a.id) continue;
			const list = await intensiveEvidence(database, a.id, a.lesson_id);
			if (list.length && (await applyEvidence(database, a.user_id, 'il', a.id, list)).written) done++;
		}
		return res.json({ success: true, data: { attempts: attempts.length, written: done } });
	}));
}
