/**
 * Words and phrases of the "new words" stage (/admin/library?tab=words): the level that decides who is taught a word, and what
 * it means. A word with no level is never asked. Each meaning can have a level of its own (lex_senses.cefr, empty = the word's),
 * its own pronunciation when it is read differently, an English definition (gloss_en), and can be marked not to be taught (it stays in the form). A meaning with a level and an example is
 * given a place of its own (ensure_sense_places), taught once the meaning is turned on (lex_occurrences.daily). One merged into another (merged_into) is kept for history and not shown. Levels were first filled from the CEFR-J list
 * (database/migrations/2027-02-07_word_levels.sql); the team changes them here.
 *
 *   GET    /admin/words              list ?level&topic&q&page&limit (level = A1..C1 or none; topic = a code or general, a word of
 *                                    no topic), plus how many words each level and each topic has
 *   GET    /admin/words/:id          one word with its meanings (the first is the one a session asks), and for each
 *                                    place it is asked at, the usage notes shown after the guess (table lex_notes)
 *   POST   /admin/words              add. Heard in an Extensive video when one says it, else the example is read aloud
 *   PUT    /admin/words/:id          edit level, meanings and usage notes; a meaning without id is added, a missing one
 *                                    deleted; a note emptied is removed. A meaning's topics (none = general word) are then marked
 *                                    checked, so lexicon_sync.mjs leaves them alone
 *   PUT    /admin/words/:id/level    { level }
 *   PUT    /admin/words/senses/:sense/daily  { on } teach this meaning in the daily session, or stop. Off for a new meaning; 422 says
 *                                    what it still lacks
 *   PUT    /admin/words/:id/occurrences/:occurrence/cover  { cover } for this clip
 *   DELETE /admin/words/:id          delete one no session has taught (409 otherwise: take its level away instead)
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { PHRASE_KINDS, wordQuestions } from '../lib/level/levelWords';
import { LineError, saveLineSubtitle, subsOfLines } from '../lib/lines';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const BASE = 'vi-VN';
const KINDS = ['word', ...PHRASE_KINDS];
const OTHER = 'en-US';
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const levelOf = (v: unknown) => (LEVELS.includes(String(v)) ? String(v) : null);
/** The last two are for phrases */
const POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'interj', 'num', 'phrase', 'proverb'];
/** A meaning's own level goes up to C2; the word's (who is taught it) to C1 */
const SENSE_LEVELS = [...LEVELS, 'C2'];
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
const SHOWN = `s.merged_into IS NULL AND (s.source IN ('basic_words', 'admin') OR EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type IN ('el_lesson', 'il_sentence', 'word')))`;
/** What the form of a word holds: those, and the ones marked not to be taught, so they can be taught again */
const IN_FORM = `(${SHOWN} OR (s.merged_into IS NULL AND NOT s.teach))`;
/** The topics of a word: those of the meanings the team sees */
const TOPICS_OF = `FROM lex_senses s JOIN lex_sense_topics x ON x.sense_id = s.id WHERE s.entry_id = e.id AND ${SHOWN}`;

/** The video's own line that says `said` around that time. A word's clip points at it and holds no words of its own */
async function lineSaying(db: any, video: string, start: number, end: number, said: string): Promise<string> {
	await db.raw('SELECT ensure_lines(?::uuid, ?::int, ?::int)', [video, start, end]);
	const line = (await db.raw(`SELECT id FROM video_lines WHERE source_video_id = ? AND kind = 'sentence' AND qwords(text) = qwords(?)
		AND start_ms < ?::int + 2000 AND end_ms > ?::int - 2000 ORDER BY abs(start_ms - ?::int) LIMIT 1`, [video, said, end, start, start])).rows[0];
	if (!line) throw new LineError('Câu này không khớp câu nào trong transcript của video ở đoạn đó. Chép đúng một câu, hoặc sửa câu trong tab Transcript trước.');
	return line.id;
}

export function registerAdminWordRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try { return await h(req, res); } catch (e: any) {
			if (e instanceof LineError) return res.status(e.status).json({ success: false, message: e.message });
			logger?.error?.(`[admin-words] ${req.method} ${req.path} failed: ${String(e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const bad = (res: any, message: string) => res.status(400).json({ success: false, message });
	const missing = (res: any) => res.status(404).json({ success: false, message: 'Không có từ này' });
	/** A meaning in a learner's own list is never deleted (the foreign keys refuse it too) */
	const learnt = async (senses: string[]) => {
		for (const t of ['learner_sense_reviews', 'learner_known_senses', 'learner_sense_lessons', 'user_words']) if (await database(t).whereIn('sense_id', senses).first('sense_id')) return true;
		return false;
	};
	const find = async (id: string) => (UUID_RE.test(id) ? database('lex_entries').where({ id }).whereIn('kind', KINDS).first() : null);

	router.get('/admin/words', staff(async (req: any, res: any) => {
		const page = Math.max(1, Number(req.query.page) || 1);
		const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
		const q = text(req.query.q, 60).toLowerCase();
		const where = (qb: any) => {
			qb.whereIn('e.kind', KINDS);
			if (req.query.level === 'none') qb.whereNull('e.cefr');
			else if (levelOf(req.query.level)) qb.where('e.cefr', String(req.query.level));
			if (req.query.topic === 'general') qb.whereNotNull('e.cefr').whereRaw(`NOT EXISTS (SELECT 1 ${TOPICS_OF})`);
			else if (req.query.topic) qb.whereRaw(`EXISTS (SELECT 1 ${TOPICS_OF} AND x.topic = ?)`, [text(req.query.topic, 40)]);
			if (q) qb.whereILike('e.norm', `%${q}%`);
		};
		const total = Number((await database('lex_entries as e').modify(where).count('* as n').first())?.n) || 0;
		// The rows of this page first, then what each means: a deep page does not work out the pages before it
		const rows = database('lex_entries as e').modify(where).select('e.id', 'e.lemma', 'e.norm', 'e.cefr', 'e.ipa_us').orderBy('e.norm').limit(limit).offset((page - 1) * limit).as('e');
		const [items, levels, topics] = await Promise.all([
			database.from(rows).select('e.id', 'e.lemma', 'e.cefr', 'e.ipa_us',
				database.raw(`(SELECT string_agg(t.short, ' · ' ORDER BY s.ord) FROM lex_senses s JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = ? WHERE s.entry_id = e.id AND s.teach AND ${SHOWN}) AS meaning`, [BASE]),
				database.raw(`ARRAY(SELECT DISTINCT x.topic ${TOPICS_OF} ORDER BY 1) AS topics`),
				database.raw(`(SELECT count(*)::int FROM lex_occurrences o WHERE o.entry_id = e.id AND o.owner_type IN ('el_lesson', 'word')) AS places`)).orderBy('e.norm'),
			database('lex_entries').whereIn('kind', KINDS).select('cefr').count('* as n').groupBy('cefr').orderBy('cefr'),
			// One pass over the topics, not one per topic
			database.raw(`
				SELECT v.code, v.name, coalesce(c.n, 0) AS n FROM video_topics v LEFT JOIN (
					SELECT x.topic, count(DISTINCT s.entry_id)::int AS n FROM lex_sense_topics x JOIN lex_senses s ON s.id = x.sense_id JOIN lex_entries e ON e.id = s.entry_id
					WHERE e.kind = ANY(?) AND ${SHOWN} GROUP BY x.topic
				) c ON c.topic = v.code ORDER BY v.sort`, [KINDS]).then((r: any) => r.rows),
		]);
		const counts = levels.map((r: any) => ({ level: r.cefr, n: Number(r.n) }));
		return res.json({ success: true, data: { items, total, page, limit, counts, topics } });
	}));

	router.get('/admin/words/:id', staff(async (req: any, res: any) => {
		const e = await find(String(req.params.id));
		if (!e) return missing(res);
		const rows = (await database.raw(`
			SELECT s.id, s.pos, s.cefr, s.ipa_us, s.teach, s.gloss_en, s.example_en, ARRAY(SELECT x.topic FROM lex_sense_topics x WHERE x.sense_id = s.id ORDER BY 1) AS topics,
				EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.daily) AS daily, (SELECT count(DISTINCT i.lesson_id)::int FROM lesson_items i WHERE i.sense_id = s.id) AS lessons, t.lang, t.short, t.meaning, t.example_tr FROM lex_senses s LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang IN (?, ?)
			WHERE s.entry_id = ? AND ${IN_FORM}
			ORDER BY EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND (o.owner_type = 'el_lesson' OR (o.owner_type = 'word' AND o.n IS NULL))) DESC, s.teach DESC, s.ord`, [BASE, OTHER, e.id])).rows;
		const senses = new Map<string, any>();
		for (const r of rows) {
			const s = senses.get(r.id) ?? senses.set(r.id, { id: r.id, pos: r.pos, cefr: r.cefr, ipa: r.ipa_us || '', teach: r.teach, short: '', meaning: '', en: r.gloss_en || '', example: r.example_en || '', example_tr: '', topics: r.topics, daily: r.daily, lessons: r.lessons }).get(r.id);
			if (r.lang === BASE) { s.short = r.short; s.meaning = r.meaning; s.example_tr = r.example_tr || ''; }
			if (r.lang === OTHER) s.en = r.short;
		}
		const occurrences = database('lex_occurrences').where('entry_id', e.id).whereIn('owner_type', ['el_lesson', 'word']).whereNotNull('sense_id')
			.select('id', 'owner_type', 'owner_id', 'source_video_id', 'start_ms', 'end_ms', 'line_id');
		const wanted = String(req.query?.occurrence ?? '');
		if (UUID_RE.test(wanted)) occurrences.orderByRaw('(id = ?::uuid) DESC', [wanted]);
		const at: any[] = await occurrences.orderBy('id').limit(20);
		const ids = at.map((o) => o.id);
		const said = at.map((o) => o.line_id).filter(Boolean);
		const [english, subs] = await Promise.all([database('video_lines').whereIn('id', said).select('id', 'text'), subsOfLines(database, said, BASE, { stale: true })]);
		const asked = await wordQuestions(database, ids, BASE);
		const notes: any[] = await database('lex_notes').whereIn('occurrence_id', ids).whereIn('lang', [BASE, OTHER]);
		const videos = new Map<string, string>((await database('source_videos').whereIn('id', at.map((o) => o.source_video_id).filter(Boolean)).select('id', 'youtube_video_id')).map((v: any) => [v.id, v.youtube_video_id]));
		const titles = new Map<string, string>((await database('source_videos').whereIn('youtube_video_id', [...asked.values()].map((q) => q.video_id).filter(Boolean))
			.select('youtube_video_id', 'title')).map((v: any) => [v.youtube_video_id, v.title]));
		// A word outside the lessons can be given a real clip to be heard in (seconds in the form)
		const clipOf = (id: string) => { const o = at.find((x) => x.id === id); return o?.owner_type === 'word' ? { video: videos.get(o.source_video_id) ?? '', start: o.source_video_id ? o.start_ms / 1000 : '', end: o.source_video_id ? o.end_ms / 1000 : '', text: english.find((l: any) => l.id === o.line_id)?.text || '', tr: subs.get(o.line_id)?.text || '' } : null; };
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

	/** What a meaning still needs before the daily session may teach it (set_sense_daily) */
	const NEEDS: Record<string, string> = { sense: 'nghĩa này không còn', stopped: 'bỏ dấu “Ngừng dạy nghĩa này”', meaning: 'xem lại nghĩa rồi bấm Lưu để xác nhận', definition: 'nghĩa tiếng Anh', level: 'trình độ', example: 'câu ví dụ Anh và Việt (chưa bài Extensive đã duyệt nào có nghĩa này)' };
	router.put('/admin/words/senses/:sense/daily', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.sense)) || typeof req.body?.on !== 'boolean') return bad(res, 'Bad request');
		const lacks: string[] = (await database.raw('SELECT set_sense_daily(?::uuid, ?::boolean) AS lacks', [req.params.sense, req.body.on])).rows[0].lacks ?? [];
		if (lacks.length) return res.status(422).json({ success: false, message: `Chưa bật dạy được. Còn thiếu: ${lacks.map((k) => NEEDS[k] ?? k).join('; ')}` });
		return res.json({ success: true });
	}));

	/** The level a meaning is given here is a checked one; one that was not changed keeps where it came from */
	const senseLevel = async (trx: any, senseId: string, v: unknown) => {
		if (v === undefined) return;
		const cefr = SENSE_LEVELS.includes(String(v)) ? String(v) : null;
		await trx('lex_senses').where('id', senseId).whereRaw('cefr IS DISTINCT FROM ?', [cefr]).update({ cefr, cefr_source: cefr && 'admin', cefr_reviewed: !!cefr });
	};
	const saveMeaning = async (trx: any, senseId: string, s: any) => {
		if (Array.isArray(s.topics)) {
			await trx('lex_sense_topics').where('sense_id', senseId).delete();
			await trx.raw('INSERT INTO lex_sense_topics (sense_id, topic) SELECT ?, code FROM video_topics WHERE code = ANY(?::text[])', [senseId, s.topics.map(String)]);
			await trx('lex_senses').where('id', senseId).update({ topics_checked: true });
		}
		await senseLevel(trx, senseId, s.cefr);
		if (typeof s.teach === 'boolean') await trx('lex_senses').where('id', senseId).update({ teach: s.teach });
		if (s.ipa !== undefined) {
			const ipa = text(s.ipa, 60) || null;
			await trx('lex_senses').where('id', senseId).whereRaw('ipa_us IS DISTINCT FROM ?', [ipa]).update({ ipa_us: ipa, ipa_variants: [], ipa_source: ipa && 'admin' });
		}
		const short = text(s.short, 120);
		await trx('lex_sense_translations').where('sense_id', senseId).whereIn('lang', [BASE, OTHER]).delete();
		await trx('lex_sense_translations').insert({ sense_id: senseId, lang: BASE, short, meaning: text(s.meaning, 400) || short, example_tr: text(s.example_tr, 300) || null, source: 'admin', reviewed: true });
		// The English definition is the store's own (gloss_en), which every learner reads: never a second one beside it
		await trx('lex_senses').where('id', senseId).update({ gloss_en: text(s.en, 200) || null });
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
			SELECT l.id AS lesson, v.id AS line, v.start_ms AS start, v.end_ms AS "end"
			FROM video_lines v JOIN el_lessons l ON l.source_video_id = v.source_video_id AND v.start_ms < l.end_ms AND v.end_ms > l.start_ms
			JOIN source_videos sv ON sv.id = v.source_video_id AND sv.youtube_video_id IS NOT NULL
			WHERE v.kind = 'sentence' AND v.text ~* ? LIMIT 1`, [`\\m${word}\\M`])).rows[0];
		if (!found && !text(senses[0].example, 300)) return bad(res, 'Chưa video nào nói từ này. Nhập câu ví dụ để người học nghe.');
		const id = await database.transaction(async (trx: any) => {
			const [e] = await trx('lex_entries').insert({ lemma: word, norm: word, kind: word.includes(' ') ? 'phrase' : 'word', cefr: levelOf(b.level), ipa_us: text(b.ipa, 60) || null, source: 'admin', reviewed: true }).returning('id');
			const ids: string[] = [];
			for (const [i, s] of senses.entries()) ids.push(await addSense(trx, e.id, i + 1, s));
			await trx('lex_occurrences').insert(found
				? { entry_id: e.id, sense_id: ids[0], owner_type: 'el_lesson', owner_id: found.lesson, surface: word, start_ms: found.start, end_ms: found.end, line_id: found.line }
				: { entry_id: e.id, sense_id: ids[0], owner_type: 'word', owner_id: e.id, surface: word });
			await trx.raw('SELECT ensure_sense_places(?::uuid)', [e.id]);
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
		const shown: string[] = (await database.raw(`SELECT s.id FROM lex_senses s WHERE s.entry_id = ? AND ${IN_FORM}`, [e.id])).rows.map((x: any) => x.id);
		const kept = new Set(senses.map((s) => s.id));
		const gone = shown.filter((id) => !kept.has(id));
		// The place a second meaning was given (n not empty) goes with it, unless a session has used it
		const inUse = gone.length ? (await database.raw(`
			SELECT 1 FROM lex_occurrences o WHERE o.sense_id = ANY(?::uuid[]) AND NOT (o.owner_type = 'word' AND o.n IS NOT NULL AND NOT EXISTS (
				SELECT 1 FROM plan_sessions p CROSS JOIN LATERAL jsonb_array_elements(p.stages) st
				WHERE st->>'key' = 'words' AND (st->'items' @> to_jsonb(o.id::text) OR coalesce(st->'skipped', '[]'::jsonb) @> to_jsonb(o.id::text)))) LIMIT 1`, [gone])).rows.length : 0;
		if (inUse) return bad(res, 'Nghĩa này đang được hỏi trong bài học, không xoá được. Sửa nội dung, hoặc bấm “Ngừng dạy nghĩa này”.');
		if (gone.length && await database('lex_senses').whereIn('merged_into', gone).first('id')) return bad(res, 'Có nghĩa khác đã gộp vào nghĩa này, không xoá được. Bấm “Ngừng dạy nghĩa này”.');
		if (gone.length && await learnt(gone)) return res.status(409).json({ success: false, message: 'Đã có người học lưu nghĩa này, không xoá được. Sửa nội dung của nó.' });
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
				const start = Math.round(Number(clip.start) * 1000), end = Math.round(Number(clip.end) * 1000);
				const line = video ? await lineSaying(trx, video, start, end, text(clip.text, 300)) : null;
				await trx('lex_occurrences').where({ id, owner_type: 'word' }).update({ source_video_id: video, start_ms: video ? start : null, end_ms: video ? end : null, line_id: line });
				// The translation is the shared line's: written only when it was changed here
				const tr = text(clip.tr, 300);
				if (line && tr && tr !== (await subsOfLines(trx, [line], BASE, { stale: true })).get(line)?.text) await saveLineSubtitle(trx, line, { lang: BASE, text: tr });
			}
			for (const p of places) {
				if (!mine.has(p.id)) continue;
				for (const [lang, note, usage, pair, mark] of [[BASE, text(p.note, 400), usageOf(p.usage), pairOf(p.pair, p.pair_wrong, p.pair_tr), text(p.mark, 120)], [OTHER, text(p.note_en, 400), usageOf(p.usage_en), pairOf(p.pair, p.pair_wrong, p.pair_tr_en), text(p.mark_en, 120)]] as const) {
					await trx('lex_notes').where({ occurrence_id: p.id, lang }).delete();
					if (note || usage.length || pair || mark) await trx('lex_notes').insert({ occurrence_id: p.id, lang, note: note || null, usage: JSON.stringify(usage), pair: pair && JSON.stringify(pair), mark: mark || null });
				}
			}
			if (gone.length) {
				await trx('lex_occurrences').whereIn('sense_id', gone).delete();
				await trx('lex_senses').whereIn('id', gone).delete();
			}
			let ord = Number((await trx('lex_senses').where('entry_id', e.id).max('ord as n').first())?.n) || 0;
			const ipa = text(b.ipa, 60) || null;
			await trx('lex_entries').where('id', e.id).whereRaw('ipa_us IS DISTINCT FROM ?', [ipa]).update({ ipa_variants: [], ipa_source: ipa && 'admin' });
			await trx('lex_entries').where('id', e.id).update({ cefr: levelOf(b.level), ipa_us: ipa, reviewed: true, date_updated: trx.fn.now() });
			for (const s of senses) {
				if (!s.id) { await addSense(trx, e.id, ++ord, s); continue; }
				if (!own.has(s.id)) continue;
				await trx('lex_senses').where('id', s.id).update({ pos: posOf(s.pos), example_en: text(s.example, 300) || null });
				await saveMeaning(trx, s.id, s);
			}
			await trx.raw('SELECT ensure_sense_places(?::uuid)', [e.id]);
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
		if (taught || await learnt((await database('lex_senses').where('entry_id', e.id).select('id')).map((x: any) => x.id))) return res.status(409).json({ success: false, message: 'Đã có người học từ này. Bỏ trình độ (Không dạy) thay vì xoá.' });
		await database('lex_entries').where('id', e.id).delete();
		return res.json({ success: true, data: { id: e.id } });
	}));
}
