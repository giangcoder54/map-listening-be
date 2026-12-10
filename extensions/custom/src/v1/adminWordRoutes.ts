/**
 * Words of the "new words" stage (/admin/library?tab=words): the level that decides who is taught a word, and what
 * it means. A word with no level is never asked. Levels were first filled from the CEFR-J list
 * (database/migrations/2027-02-07_word_levels.sql); the team changes them here.
 *
 *   GET    /admin/words              list ?level&q&page&limit (level = A1..C1 or none), plus how many words each level has
 *   GET    /admin/words/:id          one word with its meanings
 *   POST   /admin/words              add: the word must be said in an Extensive video
 *   PUT    /admin/words/:id          edit level and meanings
 *   PUT    /admin/words/:id/level    { level }
 *   DELETE /admin/words/:id          delete one no session has taught (409 otherwise: take its level away instead)
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const BASE = 'vi-VN';
const OTHER = 'en-US';
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const levelOf = (v: unknown) => (LEVELS.includes(String(v)) ? String(v) : null);

export function registerAdminWordRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try { return await h(req, res); } catch (e: any) {
			logger?.error?.(`[admin-words] ${req.method} ${req.path} failed: ${String(e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const bad = (res: any, message: string) => res.status(400).json({ success: false, message });
	const missing = (res: any) => res.status(404).json({ success: false, message: 'Không có từ này' });
	const find = async (id: string) => (UUID_RE.test(id) ? database('lex_entries').where({ id, kind: 'word' }).first() : null);

	router.get('/admin/words', staff(async (req: any, res: any) => {
		const page = Math.max(1, Number(req.query.page) || 1);
		const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
		const q = text(req.query.q, 60).toLowerCase();
		const where = (qb: any) => {
			qb.where('e.kind', 'word');
			if (req.query.level === 'none') qb.whereNull('e.cefr');
			else if (levelOf(req.query.level)) qb.where('e.cefr', String(req.query.level));
			if (q) qb.whereILike('e.norm', `%${q}%`);
		};
		const total = Number((await database('lex_entries as e').modify(where).count('* as n').first())?.n) || 0;
		const items = await database('lex_entries as e').modify(where)
			.select('e.id', 'e.lemma', 'e.cefr', 'e.ipa_us',
				database.raw(`(SELECT string_agg(DISTINCT t.short, ' · ') FROM lex_occurrences o JOIN lex_sense_translations t ON t.sense_id = o.sense_id AND t.lang = ? WHERE o.entry_id = e.id) AS meaning`, [BASE]),
				database.raw(`(SELECT count(*)::int FROM lex_occurrences o WHERE o.entry_id = e.id AND o.owner_type = 'el_lesson') AS places`))
			.orderBy('e.norm').limit(limit).offset((page - 1) * limit);
		const counts = (await database('lex_entries').where('kind', 'word').select('cefr').count('* as n').groupBy('cefr').orderBy('cefr'))
			.map((r: any) => ({ level: r.cefr, n: Number(r.n) }));
		return res.json({ success: true, data: { items, total, page, limit, counts } });
	}));

	router.get('/admin/words/:id', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		const rows = (await database.raw(`
			SELECT s.id, s.pos, t.lang, t.short, t.meaning FROM lex_senses s LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang IN (?, ?)
			WHERE s.entry_id = ? AND EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type = 'el_lesson')
			ORDER BY s.ord`, [BASE, OTHER, e.id])).rows;
		const senses = new Map<string, any>();
		for (const r of rows) {
			const s = senses.get(r.id) ?? senses.set(r.id, { id: r.id, pos: r.pos, short: '', meaning: '', en: '' }).get(r.id);
			if (r.lang === BASE) { s.short = r.short; s.meaning = r.meaning; }
			if (r.lang === OTHER) s.en = r.short;
		}
		return res.json({ success: true, data: { id: e.id, word: e.lemma, level: e.cefr, ipa: e.ipa_us, senses: [...senses.values()] } });
	}));

	const saveMeaning = async (trx: any, senseId: string, s: any) => {
		const short = text(s.short, 120);
		await trx('lex_sense_translations').where('sense_id', senseId).whereIn('lang', [BASE, OTHER]).delete();
		await trx('lex_sense_translations').insert({ sense_id: senseId, lang: BASE, short, meaning: text(s.meaning, 400) || short, source: 'admin', reviewed: true });
		const en = text(s.en, 120);
		if (en) await trx('lex_sense_translations').insert({ sense_id: senseId, lang: OTHER, short: en, meaning: en, source: 'admin', reviewed: true });
	};

	router.post('/admin/words', staff(async (req: any, res: any) => {
		const b = req.body || {};
		const word = text(b.word, 40).toLowerCase();
		const s = b.senses?.[0] || {};
		if (!/^[a-z][a-z' -]*$/.test(word)) return bad(res, 'Từ chỉ gồm chữ tiếng Anh');
		if (!text(s.short, 120)) return bad(res, 'Chưa nhập nghĩa tiếng Việt');
		if (await database('lex_entries').where('norm', word).first('id')) return bad(res, 'Từ này đã có, tìm trong danh sách rồi sửa');
		// The clip the learner hears: the first Extensive video that says the word
		const found = (await database.raw(`
			SELECT l.id AS lesson, (c->>'start')::int AS start, (c->>'end')::int AS "end"
			FROM el_lessons l JOIN source_videos sv ON sv.id = l.source_video_id AND sv.youtube_video_id IS NOT NULL
			CROSS JOIN LATERAL jsonb_array_elements(sv.transcript::jsonb) c
			WHERE lower(c->>'text') ~ ? LIMIT 1`, [`\\m${word}\\M`])).rows[0];
		if (!found) return bad(res, 'Chưa bài Extensive nào nói từ này nên chưa có đoạn cho người học nghe');
		const id = await database.transaction(async (trx: any) => {
			const [e] = await trx('lex_entries').insert({ lemma: word, norm: word, kind: 'word', cefr: levelOf(b.level), ipa_us: text(b.ipa, 60) || null, source: 'admin', reviewed: true }).returning('id');
			const [sense] = await trx('lex_senses').insert({ entry_id: e.id, ord: 1, pos: text(s.pos, 20) || null, source: 'admin', reviewed: true }).returning('id');
			await saveMeaning(trx, sense.id, s);
			await trx('lex_occurrences').insert({ entry_id: e.id, sense_id: sense.id, owner_type: 'el_lesson', owner_id: found.lesson, surface: word, start_ms: found.start, end_ms: found.end });
			return e.id;
		});
		return res.json({ success: true, data: { id } });
	}));

	router.put('/admin/words/:id', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		const b = req.body || {};
		const senses: any[] = Array.isArray(b.senses) ? b.senses : [];
		if (senses.some((s) => !text(s.short, 120))) return bad(res, 'Nghĩa tiếng Việt không được để trống');
		const own = new Set((await database('lex_senses').where('entry_id', e.id).select('id')).map((x: any) => x.id));
		await database.transaction(async (trx: any) => {
			await trx('lex_entries').where('id', e.id).update({ cefr: levelOf(b.level), ipa_us: text(b.ipa, 60) || null, reviewed: true, date_updated: trx.fn.now() });
			for (const s of senses) if (own.has(s.id)) await saveMeaning(trx, s.id, s);
		});
		return res.json({ success: true, data: { id: e.id } });
	}));

	router.put('/admin/words/:id/level', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		await database('lex_entries').where('id', e.id).update({ cefr: levelOf(req.body?.level), date_updated: database.fn.now() });
		return res.json({ success: true, data: { id: e.id } });
	}));

	router.delete('/admin/words/:id', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		const taught = (await database.raw(`
			SELECT 1 FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text(st->'items') x
			JOIN lex_occurrences o ON o.id = x::uuid
			WHERE st->>'key' = 'words' AND o.entry_id = ? LIMIT 1`, [e.id])).rows.length;
		if (taught) return res.status(409).json({ success: false, message: 'Đã có người học từ này. Bỏ trình độ (Không dạy) thay vì xoá.' });
		await database('lex_entries').where('id', e.id).delete();
		return res.json({ success: true, data: { id: e.id } });
	}));
}
