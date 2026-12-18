/**
 * Words and phrases of the "new words" stage (/admin/library?tab=words): the level that decides who is taught a word, and what
 * it means. A word with no level is never asked. Levels were first filled from the CEFR-J list
 * (database/migrations/2027-02-07_word_levels.sql); the team changes them here.
 *
 *   GET    /admin/words              list ?level&q&page&limit (level = A1..C1 or none), plus how many words each level has
 *   GET    /admin/words/:id          one word with its meanings (the first is the one a session asks), and for each
 *                                    place it is asked at, the usage notes shown after the guess (table lex_notes)
 *   POST   /admin/words              add. Heard in an Extensive video when one says it, else the example is read aloud
 *   PUT    /admin/words/:id          edit level, meanings and usage notes; a meaning without id is added, a missing one
 *                                    deleted; a note emptied is removed
 *   PUT    /admin/words/:id/level    { level }
 *   PUT    /admin/words/:id/occurrences/:occurrence/cover  { cover } for this clip
 *   DELETE /admin/words/:id          delete one no session has taught (409 otherwise: take its level away instead)
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { PHRASE_KINDS, wordQuestions } from '../lib/level/levelWords';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const BASE = 'vi-VN';
const KINDS = ['word', ...PHRASE_KINDS];
const OTHER = 'en-US';
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const levelOf = (v: unknown) => (LEVELS.includes(String(v)) ? String(v) : null);
const POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'interj', 'num'];
const posOf = (v: unknown) => (POS.includes(String(v)) ? String(v) : null);
/** The form holds the phrases as lines of "english = meaning" */
const usageOf = (v: unknown) => text(v, 1000).split('\n').map((line) => {
	const [en, ...tr] = line.split('=');
	return { en: text(en, 100), tr: text(tr.join('='), 160) };
}).filter((u) => u.en).slice(0, 6);
const usageText = (u?: { en: string; tr: string }[]) => (u ?? []).map((x) => (x.tr ? `${x.en} = ${x.tr}` : x.en)).join('\n');
/** The gap exercise: "[meet] a deadline" and the words that do not fit, split by commas. Null when both are empty */
const pairOf = (en: unknown, wrong: unknown, tr: unknown) => {
	const phrase = text(en, 100);
	const others = text(wrong, 100).split(',').map((w) => w.trim()).filter(Boolean).slice(0, 3);
	return phrase || others.length ? { en: phrase, wrong: others, tr: text(tr, 160) } : null;
};
const badPair = (p: ReturnType<typeof pairOf>) => !!p && (!/^[^[\]]*\[[^[\]]+\][^[\]]*$/.test(p.en) || !p.wrong.length
	|| p.wrong.some((w) => p.en.toLowerCase().includes(`[${w.toLowerCase()}]`)));
/** The meanings the team sees: those written for this stage, and any a question points at. `s` = lex_senses */
const SHOWN = `(s.source IN ('basic_words', 'admin') OR EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type IN ('el_lesson', 'word')))`;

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
	const find = async (id: string) => (UUID_RE.test(id) ? database('lex_entries').where({ id }).whereIn('kind', KINDS).first() : null);

	router.get('/admin/words', staff(async (req: any, res: any) => {
		const page = Math.max(1, Number(req.query.page) || 1);
		const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
		const q = text(req.query.q, 60).toLowerCase();
		const where = (qb: any) => {
			qb.whereIn('e.kind', KINDS);
			if (req.query.level === 'none') qb.whereNull('e.cefr');
			else if (levelOf(req.query.level)) qb.where('e.cefr', String(req.query.level));
			if (q) qb.whereILike('e.norm', `%${q}%`);
		};
		const total = Number((await database('lex_entries as e').modify(where).count('* as n').first())?.n) || 0;
		const items = await database('lex_entries as e').modify(where)
			.select('e.id', 'e.lemma', 'e.cefr', 'e.ipa_us',
				database.raw(`(SELECT string_agg(t.short, ' · ' ORDER BY s.ord) FROM lex_senses s JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = ? WHERE s.entry_id = e.id AND ${SHOWN}) AS meaning`, [BASE]),
				database.raw(`(SELECT count(*)::int FROM lex_occurrences o WHERE o.entry_id = e.id AND o.owner_type IN ('el_lesson', 'word')) AS places`))
			.orderBy('e.norm').limit(limit).offset((page - 1) * limit);
		const counts = (await database('lex_entries').whereIn('kind', KINDS).select('cefr').count('* as n').groupBy('cefr').orderBy('cefr'))
			.map((r: any) => ({ level: r.cefr, n: Number(r.n) }));
		return res.json({ success: true, data: { items, total, page, limit, counts } });
	}));

	router.get('/admin/words/:id', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		const rows = (await database.raw(`
			SELECT s.id, s.pos, s.example_en, t.lang, t.short, t.meaning, t.example_tr FROM lex_senses s LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang IN (?, ?)
			WHERE s.entry_id = ? AND ${SHOWN}
			ORDER BY s.ord`, [BASE, OTHER, e.id])).rows;
		const senses = new Map<string, any>();
		for (const r of rows) {
			const s = senses.get(r.id) ?? senses.set(r.id, { id: r.id, pos: r.pos, short: '', meaning: '', en: '', example: r.example_en || '', example_tr: '' }).get(r.id);
			if (r.lang === BASE) { s.short = r.short; s.meaning = r.meaning; s.example_tr = r.example_tr || ''; }
			if (r.lang === OTHER) s.en = r.short;
		}
		const occurrences = database('lex_occurrences').where('entry_id', e.id).whereIn('owner_type', ['el_lesson', 'word']).whereNotNull('sense_id')
			.select('id', 'owner_type', 'owner_id', 'source_video_id', 'start_ms', 'end_ms', 'line_text', 'line_tr');
		const wanted = String(req.query?.occurrence ?? '');
		if (UUID_RE.test(wanted)) occurrences.orderByRaw('(id = ?::uuid) DESC', [wanted]);
		const at: any[] = await occurrences.orderBy('id').limit(20);
		const ids = at.map((o) => o.id);
		const asked = await wordQuestions(database, ids, BASE);
		const notes: any[] = await database('lex_notes').whereIn('occurrence_id', ids).whereIn('lang', [BASE, OTHER]);
		const videos = new Map<string, string>((await database('source_videos').whereIn('id', at.map((o) => o.source_video_id).filter(Boolean)).select('id', 'youtube_video_id')).map((v: any) => [v.id, v.youtube_video_id]));
		const titles = new Map<string, string>((await database('source_videos').whereIn('youtube_video_id', [...asked.values()].map((q) => q.video_id).filter(Boolean))
			.select('youtube_video_id', 'title')).map((v: any) => [v.youtube_video_id, v.title]));
		// A word outside the lessons can be given a real clip to be heard in (seconds in the form)
		const clipOf = (id: string) => { const o = at.find((x) => x.id === id); return o?.owner_type === 'word' ? { video: videos.get(o.source_video_id) ?? '', start: o.source_video_id ? o.start_ms / 1000 : '', end: o.source_video_id ? o.end_ms / 1000 : '', text: o.line_text || '', tr: o.line_tr || '' } : null; };
		const places = at.filter((o) => asked.has(o.id)).map(({ id, owner_type, owner_id }) => {
			const of = (lang: string) => notes.find((n) => n.occurrence_id === id && n.lang === lang);
			const q = asked.get(id)!;
			const preview = q.video_id && q.end > q.start ? {
				video_id: q.video_id, title: titles.get(q.video_id) ?? q.video_id, start_ms: q.start, end_ms: q.end,
				lesson_id: owner_type === 'el_lesson' ? owner_id : null, cover: !!q.cover_video,
			} : null;
			return { id, clip: clipOf(id), preview, sentence: q.line, note: of(BASE)?.note || '', usage: usageText(of(BASE)?.usage), note_en: of(OTHER)?.note || '', usage_en: usageText(of(OTHER)?.usage),
				mark: of(BASE)?.mark || '', mark_en: of(OTHER)?.mark || '',
				pair: of(BASE)?.pair?.en || of(OTHER)?.pair?.en || '', pair_wrong: (of(BASE)?.pair?.wrong || of(OTHER)?.pair?.wrong || []).join(', '), pair_tr: of(BASE)?.pair?.tr || '', pair_tr_en: of(OTHER)?.pair?.tr || '' };
		});
		return res.json({ success: true, data: { id: e.id, word: e.lemma, level: e.cefr, ipa: e.ipa_us, senses: [...senses.values()], places } });
	}));

	router.put('/admin/words/:id/occurrences/:occurrence/cover', staff(async (req, res) => {
		const { id, occurrence } = req.params;
		if (!UUID_RE.test(id) || !UUID_RE.test(occurrence) || typeof req.body?.cover !== 'boolean') return bad(res, 'Dữ liệu che hình không hợp lệ');
		const q = (await wordQuestions(database, [occurrence], BASE)).get(occurrence);
		if (!q?.video_id || !(q.end > q.start)) return missing(res);
		const changed = await database('lex_occurrences').where({ id: occurrence, entry_id: id })
			.whereIn('owner_type', ['el_lesson', 'word']).update({ cover_video: req.body.cover });
		return changed ? res.json({ success: true }) : missing(res);
	}));

	const saveMeaning = async (trx: any, senseId: string, s: any) => {
		const short = text(s.short, 120);
		await trx('lex_sense_translations').where('sense_id', senseId).whereIn('lang', [BASE, OTHER]).delete();
		await trx('lex_sense_translations').insert({ sense_id: senseId, lang: BASE, short, meaning: text(s.meaning, 400) || short, example_tr: text(s.example_tr, 300) || null, source: 'admin', reviewed: true });
		const en = text(s.en, 120);
		if (en) await trx('lex_sense_translations').insert({ sense_id: senseId, lang: OTHER, short: en, meaning: en, source: 'admin', reviewed: true });
	};
	const addSense = async (trx: any, entryId: string, ord: number, s: any) => {
		const [sense] = await trx('lex_senses').insert({ entry_id: entryId, ord, pos: posOf(s.pos), example_en: text(s.example, 300) || null, source: 'admin', reviewed: true }).returning('id');
		await saveMeaning(trx, sense.id, s);
		return sense.id as string;
	};

	router.post('/admin/words', staff(async (req: any, res: any) => {
		const b = req.body || {};
		const word = text(b.word, 40).toLowerCase();
		const senses: any[] = Array.isArray(b.senses) ? b.senses : [];
		if (!/^[a-z][a-z' -]*$/.test(word)) return bad(res, 'Từ chỉ gồm chữ tiếng Anh');
		if (!senses.length || senses.some((s) => !text(s.short, 120))) return bad(res, 'Chưa nhập nghĩa tiếng Việt');
		if (await database('lex_entries').where('norm', word).first('id')) return bad(res, 'Từ này đã có, tìm trong danh sách rồi sửa');
		// The clip the learner hears: the first Extensive video that says the word
		const found = (await database.raw(`
			SELECT l.id AS lesson, (c->>'start')::int AS start, (c->>'end')::int AS "end"
			FROM el_lessons l JOIN source_videos sv ON sv.id = l.source_video_id AND sv.youtube_video_id IS NOT NULL
			CROSS JOIN LATERAL jsonb_array_elements(sv.transcript::jsonb) c
			WHERE lower(c->>'text') ~ ? LIMIT 1`, [`\\m${word}\\M`])).rows[0];
		if (!found && !text(senses[0].example, 300)) return bad(res, 'Chưa video nào nói từ này. Nhập câu ví dụ để người học nghe.');
		const id = await database.transaction(async (trx: any) => {
			const [e] = await trx('lex_entries').insert({ lemma: word, norm: word, kind: word.includes(' ') ? 'phrase' : 'word', cefr: levelOf(b.level), ipa_us: text(b.ipa, 60) || null, source: 'admin', reviewed: true }).returning('id');
			const ids: string[] = [];
			for (const [i, s] of senses.entries()) ids.push(await addSense(trx, e.id, i + 1, s));
			await trx('lex_occurrences').insert(found
				? { entry_id: e.id, sense_id: ids[0], owner_type: 'el_lesson', owner_id: found.lesson, surface: word, start_ms: found.start, end_ms: found.end }
				: { entry_id: e.id, sense_id: ids[0], owner_type: 'word', owner_id: e.id, surface: word });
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
		const shown: string[] = (await database.raw(`SELECT s.id FROM lex_senses s WHERE s.entry_id = ? AND ${SHOWN}`, [e.id])).rows.map((x: any) => x.id);
		const kept = new Set(senses.map((s) => s.id));
		const gone = shown.filter((id) => !kept.has(id));
		if (gone.length && (await database('lex_occurrences').whereIn('sense_id', gone).first('id'))) return bad(res, 'Nghĩa này đang được hỏi trong bài học, không xoá được. Sửa nội dung của nó.');
		const own = new Set(shown);
		const places: any[] = Array.isArray(b.places) ? b.places : [];
		if (places.some((p) => badPair(pairOf(p.pair, p.pair_wrong, '')))) return bad(res, 'Điền chữ còn thiếu: đặt chữ cần điền trong ngoặc vuông, ví dụ [meet] a deadline, và nhập ít nhất một chữ sai khác chữ đúng');
		const mine = new Set<string>((await database('lex_occurrences').where('entry_id', e.id).select('id')).map((o: any) => o.id));
		/** youtube id → library video, for the clips typed in the form */
		const clips = places.filter((p) => p.clip && mine.has(p.id));
		const library = new Map<string, string>((await database('source_videos').whereIn('youtube_video_id', clips.map((p) => text(p.clip.video, 20)).filter(Boolean)).select('id', 'youtube_video_id')).map((v: any) => [v.youtube_video_id, v.id]));
		for (const { clip } of clips) {
			if (!text(clip.video, 20)) continue;
			if (!library.has(text(clip.video, 20))) return bad(res, 'Video này chưa có trong kho video');
			if (!(Number(clip.end) > Number(clip.start) && Number(clip.start) >= 0) || !text(clip.text, 300)) return bad(res, 'Clip cần giây bắt đầu, giây kết thúc và câu được nói');
		}
		await database.transaction(async (trx: any) => {
			for (const { id, clip } of clips) {
				const video = library.get(text(clip.video, 20)) ?? null;
				await trx('lex_occurrences').where({ id, owner_type: 'word' }).update({ source_video_id: video, start_ms: video ? Math.round(Number(clip.start) * 1000) : null, end_ms: video ? Math.round(Number(clip.end) * 1000) : null, line_text: video ? text(clip.text, 300) : null, line_tr: video ? text(clip.tr, 300) || null : null });
			}
			for (const p of places) {
				if (!mine.has(p.id)) continue;
				for (const [lang, note, usage, pair, mark] of [[BASE, text(p.note, 400), usageOf(p.usage), pairOf(p.pair, p.pair_wrong, p.pair_tr), text(p.mark, 120)], [OTHER, text(p.note_en, 400), usageOf(p.usage_en), pairOf(p.pair, p.pair_wrong, p.pair_tr_en), text(p.mark_en, 120)]] as const) {
					await trx('lex_notes').where({ occurrence_id: p.id, lang }).delete();
					if (note || usage.length || pair || mark) await trx('lex_notes').insert({ occurrence_id: p.id, lang, note: note || null, usage: JSON.stringify(usage), pair: pair && JSON.stringify(pair), mark: mark || null });
				}
			}
			if (gone.length) await trx('lex_senses').whereIn('id', gone).delete();
			let ord = Number((await trx('lex_senses').where('entry_id', e.id).max('ord as n').first())?.n) || 0;
			await trx('lex_entries').where('id', e.id).update({ cefr: levelOf(b.level), ipa_us: text(b.ipa, 60) || null, reviewed: true, date_updated: trx.fn.now() });
			for (const s of senses) {
				if (!s.id) { await addSense(trx, e.id, ++ord, s); continue; }
				if (!own.has(s.id)) continue;
				await trx('lex_senses').where('id', s.id).update({ pos: posOf(s.pos), example_en: text(s.example, 300) || null });
				await saveMeaning(trx, s.id, s);
			}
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
