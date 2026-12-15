/**
 * Diagnostic test for the team (/admin/library?tab=test): publish a form, edit its items and wrong answers, see how each
 * question performs, and edit the learner-facing texts of the error groups.
 *
 *   GET  /admin/diag/forms                 forms with item counts, speaking speed and attempts
 *   POST /admin/diag/forms                 new draft form  { title, for_levels, level_bands, note }  (code is made here)
 *   DELETE /admin/diag/forms/:id           delete a form nobody took (409 otherwise; form A is the fallback and stays)
 *   PUT  /admin/diag/forms/:id             { status, level_bands, note, for_levels }  publishing needs one right option on every item
 *   GET  /admin/diag/forms/:id/items       items with options and how often each was answered right / skipped / needed the slow listen
 *   POST /admin/diag/forms/:id/items       add an item  { part, lesson_key, sentence_n, target_text, group_code, family_code, skill_slug, level, options[] }
 *   PUT  /admin/diag/items/:id             edit it (options are replaced)
 *   DELETE /admin/diag/items/:id           delete an item never answered; an answered one is set to draft instead
 *   GET  /admin/diag/groups                groups with texts per language
 *   PUT  /admin/diag/groups/:code/:lang    { name, short, advice, example, methods }
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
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
			(SELECT count(*)::int FROM diag_items i WHERE i.form_id = f.id AND i.mode = 'type') AS typed,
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
			}
			patch.status = b.status;
		}
		if (!(await database('diag_forms').where('id', id).update(patch))) return res.status(404).json({ success: false });
		return res.json({ success: true });
	}));

	router.get('/admin/diag/forms/:id/items', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false });
		const items = (await database.raw(`SELECT i.id, i.sort, i.part, i.mode, i.target_text, i.group_code, i.family_code, i.skill_slug, i.level, i.status, s.text AS sentence, s.n AS sentence_n, s.start_ms, s.end_ms, sv.youtube_video_id AS video_id, l.short_id AS lesson_key, l.title AS lesson_title,
			(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id) AS answered,
			(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.is_right) AS right_n,
			(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.option_id IS NULL) AS skipped,
			(SELECT count(*)::int FROM diag_answers a WHERE a.item_id = i.id AND a.slow_is_right) AS slow_saved
			FROM diag_items i LEFT JOIN il_sentences_v s ON s.id = i.il_sentence_id LEFT JOIN il_lessons l ON l.id = s.lesson_id LEFT JOIN source_videos sv ON sv.id = l.source_video_id WHERE i.form_id = ? ORDER BY i.sort`, [id])).rows;
		const opts = items.length ? await database('diag_options').whereIn('item_id', items.map((i: any) => i.id)).orderBy('sort') : [];
		const picks = items.length ? (await database.raw(`SELECT option_id, count(*)::int AS n FROM diag_answers WHERE item_id = ANY(?::uuid[]) AND option_id IS NOT NULL GROUP BY option_id`, [items.map((i: any) => i.id)])).rows : [];
		const pickOf = new Map(picks.map((p: any) => [p.option_id, p.n]));
		const questions = await database('diag_questions as q').leftJoin('il_lessons as l', 'l.id', 'q.il_lesson_id').where('q.form_id', id).orderBy('q.sort').select('q.id', 'q.half', 'q.sort', 'l.short_id as lesson_key', 'l.title as lesson_title');
		return res.json({ success: true, data: { items: items.map((i: any) => ({ ...i, options: opts.filter((o: any) => o.item_id === i.id).map((o: any) => ({ id: o.id, text: o.text, is_right: o.is_right, cause_group: o.cause_group, cause_family: o.cause_family, picked: pickOf.get(o.id) ?? 0 })) })), questions } });
	}));

	/** The sentence an item plays: a lesson's short id and the sentence number in it */
	const sentenceOf = async (lessonKey: string, n: number) => {
		const s = await database('il_sentences_v as s').join('il_lessons as l', 'l.id', 's.lesson_id').where({ 'l.short_id': lessonKey, 's.n': n }).first('s.id', 's.text');
		return s || null;
	};
	const readItem = async (b: any) => {
		const part = String(b.part || '');
		if (!PARTS.includes(part)) return { error: 'Phần không hợp lệ' };
		const sentence = await sentenceOf(String(b.lesson_key || ''), Number(b.sentence_n));
		if (!sentence) return { error: 'Không thấy câu: kiểm tra mã bài và số câu' };
		const target = String(b.target_text || '').trim().slice(0, 200);
		if (!target) return { error: 'Cụm cần nghe không được trống' };
		const options = (Array.isArray(b.options) ? b.options : []).map((o: any) => ({ text: String(o?.text || '').trim().slice(0, 200), is_right: !!o?.is_right, cause_group: o?.cause_group || null, cause_family: o?.cause_family || null })).filter((o: any) => o.text);
		if (options.length < 2 || options.length > 6) return { error: 'Cần từ 2 đến 6 đáp án' };
		if (options.filter((o: any) => o.is_right).length !== 1) return { error: 'Cần đúng một đáp án đúng' };
		if (new Set(options.map((o: any) => o.text.toLowerCase())).size !== options.length) return { error: 'Có hai đáp án giống nhau' };
		const level = Number(b.level) === 2 ? 2 : 1;
		return { value: { part, mode: b.mode === 'type' ? 'type' : 'choice', il_sentence_id: sentence.id, target_text: target, group_code: b.group_code || null, family_code: b.family_code || null, skill_slug: b.skill_slug || null, level, weight: level === 2 ? 1.5 : 1, status: b.status === 'draft' ? 'draft' : 'published' }, options };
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
