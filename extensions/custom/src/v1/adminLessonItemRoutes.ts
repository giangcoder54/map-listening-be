/**
 * What a lesson teaches, for the team: the "Từ vựng" list of an Extensive or an Intensive lesson (lib/lessonItems.ts), saved item by
 * item. :lane is extensive or intensive.
 *
 *   GET    /admin/:lane/:id/vocab         the items
 *   POST   /admin/:lane/:id/vocab         { type, line_id, surface, ... } add one, by its type:
 *            word      sense_id = a meaning of the store, or sense { word, pos, short, en, cefr } = a new one; usage_en, usage_tr
 *            grammar   pattern_id = a pattern of the store, or pattern { pattern, meaning, note, meaning_en, note_en } = a new one
 *            note      text, text_en (free words of this line)
 *   PUT    /admin/:lane/:id/vocab/:item   the same (the type stays)
 *   DELETE /admin/:lane/:id/vocab/:item   take it out of the lesson (the store and what learners saved stay)
 *   GET    /admin/lesson-items/find       ?type=word|grammar&q= what the store has, with how many lessons use it
 *
 *   GET    /admin/grammar-patterns        ?q&page the patterns, with the lessons that use them
 *   POST   /admin/grammar-patterns        { pattern, meaning, note, meaning_en, note_en }
 *   PUT    /admin/grammar-patterns/:id    the same: changes it in every lesson
 *   DELETE /admin/grammar-patterns/:id    only one no lesson uses
 *
 * A meaning added here is not taught by the daily session until someone turns it on (PUT /admin/words/senses/:sense/daily).
 * A meaning the store has is only linked: it is changed in the Words screen, which says how many lessons use it.
 */
import { wordKey } from '../lib/dict';
import { BASE_LANG } from '../lib/extensive';
import { itemsOf, ownUsage, saidIn } from '../lib/lessonItems';
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';

const OTHER = 'en-US';
const POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'interj', 'num', 'phrase', 'proverb'];
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const idOf = (v: unknown) => (UUID_RE.test(String(v ?? '')) ? String(v) : null);

/** What the form gets wrong, shown to the person as it is */
class Refused extends Error { constructor(message: string, public status = 422) { super(message); } }

/** Lessons an item of the store is in. `col` is sense_id or pattern_id */
const LESSONS = (col: string, id: string) => `(SELECT count(DISTINCT used.lesson_id)::int FROM lesson_items used WHERE used.${col} = ${id})`;

export function registerAdminLessonItemRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try {
			for (const k of ['id', 'item']) if (req.params?.[k] && !idOf(req.params[k])) return res.status(400).json({ success: false, message: 'Bad id' });
			return await handler(req, res);
		} catch (error: any) {
			if (error instanceof Refused) return res.status(error.status).json({ success: false, message: error.message });
			logger?.error?.(`[admin-lesson-items] ${req.method} ${req.path} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const ok = (res: any, data: unknown = null) => res.json({ success: true, data });

	/** The line of the lesson that says it; in an Intensive lesson, with its sentence */
	const placeOf = async (trx: any, lane: 'extensive' | 'intensive', lesson: string, body: any) => {
		const lineId = idOf(body?.line_id);
		const line = !lineId ? null : lane === 'intensive'
			? await trx('il_sentences as s').join('video_lines as l', 'l.id', 's.line_id').where({ 's.lesson_id': lesson, 's.line_id': lineId }).first('l.id', 'l.text', 'l.start_ms', 'l.end_ms', 's.id as sentence')
			: await trx('video_lines as l').join('el_lessons as e', 'e.source_video_id', 'l.source_video_id').where({ 'e.id': lesson, 'l.id': lineId }).first('l.id', 'l.text', 'l.start_ms', 'l.end_ms');
		if (!line) throw new Refused('Chọn câu có chỗ này');
		const surface = text(body?.surface, 120).replace(/\s*(\.{3}|…)\s*/g, ' ... ');
		if (!wordKey(surface)) throw new Refused('Chữ nghe được chỉ gồm chữ tiếng Anh; cấu trúc tách rời viết chỗ cách bằng “...”');
		// Said in that line: each part, in order
		if (!saidIn(line.text, surface)) throw new Refused(`“${surface}” không có trong câu đã chọn. Viết đúng như trong câu`);
		return { line, surface, sentence: (line.sentence ?? null) as string | null };
	};

	const newSense = async (trx: any, s: any): Promise<string> => {
		const word = text(s?.word, 60).replace(/[’‘]/g, "'"), norm = word.toLowerCase(), short = text(s?.short, 120), en = text(s?.en, 200);
		if (!/^[a-z][a-z' -]*$/.test(norm)) throw new Refused('Từ hoặc cụm gốc chỉ gồm chữ tiếng Anh');
		if (!short) throw new Refused('Cần nghĩa tiếng Việt');
		if (!en) throw new Refused('Cần nghĩa tiếng Anh');
		if (!POS.includes(s?.pos)) throw new Refused('Chọn loại từ');
		const cefr = CEFR.includes(s?.cefr) ? s.cefr : null;
		const entry = await trx('lex_entries').where({ norm }).orderBy('homograph').first('id')
			?? (await trx('lex_entries').insert({ lemma: word, norm, kind: norm.includes(' ') ? 'phrase' : 'word', source: 'admin', reviewed: true }).returning('id'))[0];
		const same = await trx('lex_senses as x').join('lex_sense_translations as t', 't.sense_id', 'x.id').where({ 'x.entry_id': entry.id, 't.lang': BASE_LANG }).whereNull('x.merged_into').whereRaw('lower(t.short) = lower(?)', [short]).first('x.id');
		if (same) throw new Refused(`Kho đã có “${word}” nghĩa “${short}”. Chọn nghĩa đó trong danh sách`);
		const ord = Number((await trx('lex_senses').where('entry_id', entry.id).max('ord as n').first())?.n ?? 0) + 1;
		const [sense] = await trx('lex_senses').insert({ entry_id: entry.id, ord, pos: s.pos, gloss_en: en, cefr, cefr_source: cefr && 'admin', cefr_reviewed: !!cefr, source: 'admin', reviewed: true }).returning('id');
		await trx('lex_sense_translations').insert({ sense_id: sense.id, lang: BASE_LANG, short, meaning: short, source: 'admin', reviewed: true });
		return sense.id;
	};

	const savePattern = async (trx: any, id: string | null, p: any): Promise<string> => {
		const pattern = text(p?.pattern, 120).replace(/\s*(\.{3}|…)\s*/g, ' ... ').trim(), meaning = text(p?.meaning, 200);
		if (!pattern) throw new Refused('Cần mẫu câu, ví dụ: so ... that ...');
		if (!meaning) throw new Refused('Cần nghĩa tiếng Việt của mẫu câu');
		if (await trx('grammar_patterns').whereRaw('key = lower(btrim(?))', [pattern]).modify((q: any) => id && q.whereNot({ id })).first('id')) throw new Refused(`Kho đã có mẫu “${pattern}”. Chọn mẫu đó trong danh sách`);
		if (id) await trx('grammar_patterns').where({ id }).update({ pattern, date_updated: trx.fn.now() });
		else id = (await trx('grammar_patterns').insert({ pattern }).returning('id'))[0].id;
		for (const [lang, m, note] of [[BASE_LANG, meaning, text(p?.note, 300)], [OTHER, text(p?.meaning_en, 200), text(p?.note_en, 300)]] as const) {
			await trx('grammar_pattern_translations').where({ pattern_id: id, lang }).delete();
			if (m) await trx('grammar_pattern_translations').insert({ pattern_id: id, lang, meaning: m, note: note || null });
		}
		return id!;
	};

	/** Add an item, or write over the one with this id */
	const save = async (trx: any, lane: 'extensive' | 'intensive', lesson: string, body: any, old: { id: string; type: string } | null) => {
		const { line, surface, sentence } = await placeOf(trx, lane, lesson, body);
		const type = old?.type ?? String(body?.type);
		if (type === 'word') {
			const asked = idOf(body?.sense_id);
			const sense = asked ? (await trx.raw('SELECT s.id, s.entry_id FROM lex_senses s WHERE s.id = kept_sense(?::uuid)', [asked])).rows[0]
				: await trx('lex_senses').where('id', await newSense(trx, body?.sense)).first('id', 'entry_id');
			if (!sense) throw new Refused('Không còn nghĩa này trong kho, chọn lại');
			const owner = { owner_type: sentence ? 'il_sentence' : 'el_lesson', owner_id: sentence ?? lesson };
			const taken = await trx('lesson_items').where({ lesson_id: lesson, sense_id: sense.id, type }).modify((q: any) => { if (old) q.whereNot('id', old.id); if (sentence) q.where('sentence_id', sentence); }).first('id');
			if (taken) throw new Refused(sentence ? 'Câu này đã có nghĩa đó' : 'Bài này đã có nghĩa đó');
			const row = { entry_id: sense.entry_id, sense_id: sense.id, surface, line_id: line.id, start_ms: line.start_ms, end_ms: line.end_ms };
			const next = async () => Number((await trx('lex_occurrences').where(owner).max('n as n').first())?.n ?? 0) + 1;
			let id = old?.id;
			if (old) {
				const was = await trx('lex_occurrences').where('id', old.id).first('owner_id');
				// A place given another meaning is not taught daily: that was decided for the meaning it had
				await trx('lex_occurrences').where('id', old.id).update({ ...row, ...owner, ...(was.owner_id === owner.owner_id ? {} : { n: await next() }), daily: trx.raw('daily AND sense_id = ?::uuid', [sense.id]) });
			} else id = (await trx('lex_occurrences').insert({ ...row, ...owner, n: await next() }).returning('id'))[0].id;
			// The other lines of the usage were written for the daily session: they stay
			const en = text(body?.usage_en, 100), tr = text(body?.usage_tr, 160);
			if (en && !tr) throw new Refused('Cách dùng cần cả nghĩa tiếng Việt');
			if (en && !sentence && !saidIn(line.text, en)) throw new Refused('Cách dùng: viết đúng như trong câu của bài');
			const note = await trx('lex_notes').where({ occurrence_id: id, lang: BASE_LANG }).first('usage');
			const lines: { en: string; tr: string }[] = note?.usage ?? [], own = ownUsage(lines, line.text, !!sentence);
			const usage = JSON.stringify([...(en ? [{ en, tr }] : []), ...lines.filter((_, k) => k !== own)]);
			if (note || en) await trx('lex_notes').insert({ occurrence_id: id, lang: BASE_LANG, usage }).onConflict(['occurrence_id', 'lang']).merge(['usage']);
			return id;
		}
		if (type === 'grammar') {
			const asked = idOf(body?.pattern_id);
			if (asked && !(await trx('grammar_patterns').where('id', asked).first('id'))) throw new Refused('Không còn mẫu câu này trong kho, chọn lại');
			const pattern_id = asked ?? await savePattern(trx, null, body?.pattern);
			const row = { pattern_id, il_sentence_id: sentence, el_lesson_id: sentence ? null : lesson, line_id: line.id, surface };
			const taken = await trx('grammar_pattern_places').where({ pattern_id, line_id: line.id }).where(sentence ? { il_sentence_id: sentence } : { el_lesson_id: lesson }).modify((q: any) => old && q.whereNot('id', old.id)).first('id');
			if (taken) throw new Refused('Câu này đã có mẫu đó');
			if (old) { await trx('grammar_pattern_places').where('id', old.id).update(row); return old.id; }
			return (await trx('grammar_pattern_places').insert(row).returning('id'))[0].id;
		}
		if (type === 'note') {
			if (!sentence) throw new Refused('Bài Extensive dùng phần Ghi chú của bài cho chỗ này');
			const vi = text(body?.text, 300);
			if (!vi) throw new Refused('Cần nghĩa tiếng Việt');
			if (await trx('line_notes').where({ line_id: line.id, surface }).modify((q: any) => old && q.whereNot('id', old.id)).first('id')) throw new Refused('Câu này đã có ghi chú cho chỗ đó');
			const id = old?.id ?? (await trx('line_notes').insert({ line_id: line.id, surface }).returning('id'))[0].id;
			if (old) await trx('line_notes').where({ id }).update({ line_id: line.id, surface });
			for (const [lang, t] of [[BASE_LANG, vi], [OTHER, text(body?.text_en, 300)]] as const) {
				await trx('line_note_translations').where({ note_id: id, lang }).delete();
				if (t) await trx('line_note_translations').insert({ note_id: id, lang, text: t });
			}
			return id;
		}
		throw new Refused('Chọn loại mục');
	};

	for (const lane of ['extensive', 'intensive'] as const) {
		const one = (lesson: string, id: string) => database('lesson_items').where({ id, lesson_id: lesson }).first('id', 'type');
		router.get(`/admin/${lane}/:id/vocab`, staff(async (req, res) => {
			const items = await itemsOf(database, String(req.params.id), BASE_LANG);
			const [notes, uses] = await Promise.all([
				database('line_note_translations').whereIn('note_id', items.filter((i) => i.type === 'note').map((i) => i.id)).where('lang', OTHER).select('note_id', 'text'),
				database.raw(`SELECT i.id, ${LESSONS('sense_id', 'i.sense_id')} + ${LESSONS('pattern_id', 'i.pattern_id')} AS n FROM lesson_items i WHERE i.lesson_id = ?`, [req.params.id]),
			]);
			return ok(res, items.map((i) => ({ ...i, lessons: uses.rows.find((u: any) => u.id === i.id)?.n ?? 0, text_en: notes.find((n: any) => n.note_id === i.id)?.text ?? '' })));
		}));
		router.post(`/admin/${lane}/:id/vocab`, staff(async (req, res) => ok(res, { id: await database.transaction((trx: any) => save(trx, lane, String(req.params.id), req.body, null)) })));
		router.put(`/admin/${lane}/:id/vocab/:item`, staff(async (req, res) => {
			const old = await one(String(req.params.id), String(req.params.item));
			if (!old) throw new Refused('Mục này không còn trong bài', 404);
			return ok(res, { id: await database.transaction((trx: any) => save(trx, lane, String(req.params.id), req.body, old)) });
		}));
		router.delete(`/admin/${lane}/:id/vocab/:item`, staff(async (req, res) => {
			const old = await one(String(req.params.id), String(req.params.item));
			if (!old) throw new Refused('Mục này không còn trong bài', 404);
			if (old.type === 'grammar') await database('grammar_pattern_places').where('id', old.id).delete();
			else if (old.type === 'note') await database('line_notes').where('id', old.id).delete();
			// A place the daily session teaches from leaves the list only
			else if (!(await database('lex_occurrences').where({ id: old.id, daily: true }).update({ n: null }))) await database('lex_occurrences').where('id', old.id).delete();
			return ok(res);
		}));
	}

	router.get('/admin/lesson-items/find', staff(async (req, res) => {
		const q = text(req.query?.q, 80);
		if (!q) return ok(res, []);
		if (req.query?.type === 'grammar') {
			const { rows } = await database.raw(`SELECT g.id AS pattern_id, g.pattern AS term, t.meaning, t.note, ${LESSONS('pattern_id', 'g.id')} AS lessons
				FROM grammar_patterns g LEFT JOIN grammar_pattern_translations t ON t.pattern_id = g.id AND t.lang = ?
				WHERE g.pattern ILIKE ? OR t.meaning ILIKE ? ORDER BY g.key <> lower(?), g.key LIMIT 12`, [BASE_LANG, `%${q}%`, `%${q}%`, q]);
			return ok(res, rows);
		}
		const key = wordKey(q) ?? q.toLowerCase();
		// The word itself, one it is a form of, then words that hold it
		const { rows } = await database.raw(`
			WITH e AS (SELECT e.id, e.lemma, e.norm, e.cefr, CASE WHEN e.norm = :key THEN 0 WHEN EXISTS (SELECT 1 FROM lex_forms f WHERE f.entry_id = e.id AND f.form = :key)
					OR e.norm = (SELECT d.doc->'form_of'->>'lemma' FROM wiktionary_en d WHERE d.w = :key) THEN 1 ELSE 2 END AS far
				FROM lex_entries e WHERE e.norm LIKE :like OR e.id IN (SELECT entry_id FROM lex_forms WHERE form = :key) OR e.norm = (SELECT d.doc->'form_of'->>'lemma' FROM wiktionary_en d WHERE d.w = :key)
				ORDER BY far, length(e.norm), e.norm LIMIT 6)
			SELECT s.id AS sense_id, e.lemma AS term, s.pos, coalesce(s.cefr, e.cefr) AS cefr, s.gloss_en AS en, t.short AS meaning, s.teach, ${LESSONS('sense_id', 's.id')} AS lessons
			FROM e JOIN lex_senses s ON s.entry_id = e.id AND s.merged_into IS NULL JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = :base
			ORDER BY e.far, length(e.norm), e.norm, s.teach DESC, s.ord LIMIT 30`, { key, like: `%${key.replace(/[%_\\]/g, '')}%`, base: BASE_LANG });
		return ok(res, rows);
	}));

	router.get('/admin/grammar-patterns', staff(async (req, res) => {
		const q = `%${text(req.query?.q, 80)}%`, page = Math.max(1, Number(req.query?.page) || 1), limit = 25;
		const FROM = `FROM grammar_patterns g LEFT JOIN grammar_pattern_translations t ON t.pattern_id = g.id AND t.lang = '${BASE_LANG}' LEFT JOIN grammar_pattern_translations o ON o.pattern_id = g.id AND o.lang = '${OTHER}'
			WHERE g.pattern ILIKE ? OR t.meaning ILIKE ?`;
		const [items, total] = await Promise.all([
			database.raw(`SELECT g.id, g.pattern, t.meaning, coalesce(t.note, '') AS note, coalesce(o.meaning, '') AS meaning_en, coalesce(o.note, '') AS note_en,
				ARRAY(SELECT DISTINCT jsonb_build_object('lane', CASE WHEN i.sentence_id IS NULL THEN 'extensive' ELSE 'intensive' END, 'id', i.lesson_id, 'title', coalesce(el.title, il.title))
					FROM lesson_items i LEFT JOIN el_lessons el ON el.id = i.lesson_id LEFT JOIN il_lessons il ON il.id = i.lesson_id WHERE i.pattern_id = g.id) AS lessons ${FROM} ORDER BY g.key LIMIT ${limit} OFFSET ?`, [q, q, (page - 1) * limit]),
			database.raw(`SELECT count(*)::int AS n ${FROM}`, [q, q]),
		]);
		return ok(res, { items: items.rows, total: total.rows[0].n, page, limit });
	}));
	router.post('/admin/grammar-patterns', staff(async (req, res) => ok(res, { id: await database.transaction((trx: any) => savePattern(trx, null, req.body)) })));
	router.put('/admin/grammar-patterns/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!(await database('grammar_patterns').where({ id }).first('id'))) throw new Refused('Mẫu câu này không còn', 404);
		return ok(res, { id: await database.transaction((trx: any) => savePattern(trx, id, req.body)) });
	}));
	router.delete('/admin/grammar-patterns/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (await database('grammar_pattern_places').where('pattern_id', id).first('id')) throw new Refused('Mẫu câu đang dùng trong bài, bỏ khỏi các bài trước rồi mới xóa được', 409);
		await database('grammar_patterns').where({ id }).delete();
		return ok(res);
	}));
}
