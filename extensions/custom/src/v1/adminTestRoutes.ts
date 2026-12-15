/**
 * Weekly-test questions for the team (/admin/library?tab=weekly): listen, approve or reject, add, edit, delete.
 * Claude loads batches with the web repo's docs/giao-trinh/tools/test_write.py; the same rules apply here.
 * Only approved questions (learn_items.state 'test') can be drawn into a test.
 * The same screen holds the practice questions of daily lessons (passage pool 'practice', state 'practice'):
 * they are live once loaded, can be edited, rejected or brought back, and never go into a test.
 *
 *   GET    /admin/test-questions               list ?status&family&for&q&page&limit (for = a learner Level's test), plus how full each Level is
 *   GET    /admin/test-questions/lines         ?youtube_video_id&start_ms&end_ms the sentences of the video in that stretch (cut from the transcript when not yet): the team ticks the ones that hold the answer
 *   POST   /admin/test-questions/check         { prompt, options, answer } -> { warnings } (length, opening and give-away of the choices; only warns)
 *   GET    /admin/test-questions/:id           one question with its translations and the ticked sentence ids (line_ids)
 *   POST   /admin/test-questions               add (pool test: starts as draft; pool practice: live)
 *   PUT    /admin/test-questions/:id           edit
 *   PUT    /admin/test-questions/:id/status    { status: draft | test | retired; practice questions: practice | retired }
 *   PUT    /admin/test-questions/:id/cover     { cover } hide the picture while it plays (answer shown on screen)
 *   DELETE /admin/test-questions/:id           delete one nobody has met (409 otherwise: reject it instead)
 *
 *   GET    /admin/level-issues                 problems learners reported in daily sessions ?status=new|done
 *   PUT    /admin/level-issues/:id             { status: new | done }
 */
import { randomUUID } from 'crypto';
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { sizeOf, stockOf } from '../lib/level/levelTest';
import { optionWarnings } from '../lib/optionCheck';

const STATUS = ['draft', 'trial', 'test', 'practice', 'retired'];
const BASE = 'vi-VN';
const LANGS = ['en-US'];

const norm = (t: string) => String(t).toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
const hasPhrase = (text: string, phrase: string) => ` ${text} `.includes(` ${norm(phrase)} `);
/** Two choices for a gap = a minimal pair (F8), the same rule as tools/test_write.py */
const formatOf = (family: string, q: { prompt: string; options: string }) =>
	family.startsWith('M') ? 'F4' : q.prompt.includes('___') && JSON.parse(q.options).length === 2 ? 'F8' : 'F2';
const list = (v: any): any[] => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

export function registerAdminTestRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try { return await h(req, res); } catch (e: any) {
			logger?.error?.(`[admin-test] ${req.method} ${req.path} failed: ${String(e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const bad = (res: any, message: string) => res.status(400).json({ success: false, message });

	router.get('/admin/level-issues', staff(async (req, res) => {
		const status = req.query?.status === 'done' ? 'done' : 'new';
		const items = await database('level_issues as i').leftJoin('directus_users as u', 'u.id', 'i.user_id')
			.select('i.*', 'u.email').where('i.status', status).orderBy('i.date_created', 'desc').limit(200);
		return res.json({ success: true, data: { items } });
	}));
	router.put('/admin/level-issues/:id', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.id))) return res.status(404).json({ success: false, message: 'Not found' });
		await database('level_issues').where({ id: req.params.id }).update({ status: req.body?.status === 'done' ? 'done' : 'new' });
		return res.json({ success: true });
	}));
	const missing = (res: any) => res.status(404).json({ success: false, message: 'Không có câu này' });

	const joined = () => database('test_questions as q')
		.join('learn_items as i', function (this: any) { this.on('i.source_id', 'q.id').andOnVal('i.source', 'test_question'); })
		.join('source_videos as sv', 'sv.id', 'q.source_video_id')
		.join('learn_passages as p', 'p.id', 'i.passage_id');
	const COLUMNS = ['p.pool', 'q.id', 'q.prompt', 'q.options', 'q.answer', 'q.explain', 'q.heard', 'q.start_ms', 'q.end_ms', 'q.batch', 'i.family', 'i.format', 'i.level', 'i.state', 'i.cover_video', 'sv.youtube_video_id', 'sv.title as video_title', 'sv.has_burned_subs'];

	router.get('/admin/test-questions', staff(async (req: any, res: any) => {
		const page = Math.max(1, Number(req.query.page) || 1);
		const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
		const where = (qb: any) => {
			if (STATUS.includes(String(req.query.status))) qb.where('i.state', String(req.query.status));
			if (req.query.family) qb.where('i.family', String(req.query.family));
			const forLevel = Number(req.query.for);
			// the same questions stockOf() counts for that Level's test
			if (forLevel) qb.whereIn('i.family', database('level_skills').where('level', forLevel).select('family')).whereBetween('i.level', [forLevel, Math.min(9, forLevel + 2)]);
			const q = String(req.query.q || '').trim();
			if (q) qb.where((w: any) => w.whereILike('q.prompt', `%${q}%`).orWhereILike('q.heard', `%${q}%`).orWhereILike('q.batch', `%${q}%`).orWhereILike('sv.title', `%${q}%`));
		};
		const total = Number((await joined().modify(where).count('* as n').first())?.n) || 0;
		const items = await joined().modify(where).select(COLUMNS).orderBy([{ column: 'q.batch' }, { column: 'i.family' }, { column: 'q.date_created' }, { column: 'q.id' }]).limit(limit).offset((page - 1) * limit);
		const families = (await database.raw(`SELECT g.code, coalesce(t.name, g.code) AS name FROM diag_groups g
			LEFT JOIN diag_group_translations t ON t.group_code = g.code AND t.lang = ? ORDER BY g.code`, [BASE])).rows;
		// A learner Level opens its test once enough approved questions fit it
		const learnerLevels = (await database.raw(`SELECT DISTINCT ls.level FROM level_skills ls
			WHERE EXISTS (SELECT 1 FROM learn_items i WHERE i.source = 'test_question' AND i.family = ls.family AND i.level BETWEEN ls.level AND ls.level + 2) ORDER BY ls.level`)).rows;
		const levels = [];
		for (const { level } of learnerLevels) levels.push({ level, ready: await stockOf(database, level), need: sizeOf(level) });
		return res.json({ success: true, data: { items, total, page, limit, families, levels } });
	}));

	/** The sentences of a stretch of a video, for the checklist of a question's answer */
	const linesIn = async (videoId: string, start: number, end: number) => {
		await database.raw('SELECT ensure_lines(?::uuid, ?::int, ?::int)', [videoId, start, end]);
		return database('video_lines').where({ source_video_id: videoId, kind: 'sentence' }).where('end_ms', '>', start).where('start_ms', '<', end)
			.orderBy('start_ms').select('id', 'start_ms', 'end_ms', 'text');
	};
	router.get('/admin/test-questions/lines', staff(async (req: any, res: any) => {
		const video = await database('source_videos').where('youtube_video_id', String(req.query.youtube_video_id || '').trim()).first('id');
		const start = Math.round(Number(req.query.start_ms)), end = Math.round(Number(req.query.end_ms));
		if (!video || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 180000) return res.json({ success: true, data: { lines: [] } });
		return res.json({ success: true, data: { lines: await linesIn(video.id, start, end) } });
	}));

	router.post('/admin/test-questions/check', staff(async (req: any, res: any) => {
		const options = list(req.body?.options).map((o) => String(o || '').trim()).filter(Boolean);
		return res.json({ success: true, data: { warnings: optionWarnings(String(req.body?.prompt || ''), options, Number(req.body?.answer)) } });
	}));

	router.get('/admin/test-questions/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const row = await joined().where('q.id', id).first(COLUMNS);
		if (!row) return missing(res);
		const tr: Record<string, any> = {};
		for (const t of await database('test_question_translations').where('question_id', id)) {
			const l = (tr[t.lang] ??= { prompt: '', explain: '', options: [] });
			if (/^o\d+$/.test(t.key)) l.options[Number(t.key.slice(1))] = t.text;
			else l[t.key] = t.text;
		}
		const line_ids = (await database('question_lines as k').join('video_lines as v', 'v.id', 'k.line_id').where({ 'k.source': 'test_question', 'k.source_id': id }).orderBy('v.start_ms').select('v.id')).map((x: any) => x.id);
		return res.json({ success: true, data: { ...row, tr, line_ids } });
	}));

	/** One set of rules for add and edit */
	const read = async (b: any, practice: boolean): Promise<{ error: string } | { question: any; family: string; level: number; lineIds: string[] | null }> => {
		const youtube = String(b.youtube_video_id || '').trim();
		const video = youtube ? await database('source_videos').where('youtube_video_id', youtube).first('id', 'transcript') : null;
		if (!video) return { error: 'Video này chưa có trong thư viện (nhập mã YouTube 11 ký tự)' };
		// practice may share a video with other practice, never with a test; a test needs a video nobody met
		const used = (await database.raw(practice ? `SELECT EXISTS (SELECT 1 FROM learn_passages WHERE source_video_id = :v AND pool = 'test') AS used` : `SELECT EXISTS (SELECT 1 FROM el_lessons WHERE source_video_id = :v) OR EXISTS (SELECT 1 FROM il_lessons WHERE source_video_id = :v)
			OR EXISTS (SELECT 1 FROM listening_clips WHERE source_video_id = :v) OR EXISTS (SELECT 1 FROM learn_passages WHERE source_video_id = :v AND pool = 'practice') AS used`, { v: video.id })).rows[0].used;
		if (used) return { error: practice ? 'Video này đang dùng cho bài test, không đưa vào bài luyện được' : 'Video này đã dùng cho bài luyện, người học có thể gặp trước khi thi' };
		const start = Math.round(Number(b.start_ms));
		const end = Math.round(Number(b.end_ms));
		if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end - start < 2000 || end - start > 180000) return { error: 'Đoạn nghe dài từ 2 giây đến 3 phút' };
		const prompt = String(b.prompt || '').trim();
		if (!prompt) return { error: 'Viết câu hỏi' };
		const options = list(b.options).map((o) => String(o || '').trim());
		if (options.length < 2 || options.length > 4 || options.some((o) => !o)) return { error: 'Cần 2 đến 4 lựa chọn, không để trống' };
		if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return { error: 'Có hai lựa chọn giống nhau' };
		const answer = Number(b.answer);
		if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return { error: 'Chọn đáp án đúng' };
		const family = String(b.family || '');
		if (!(await database('diag_groups').where('code', family).first('code'))) return { error: 'Chọn kỹ năng' };
		const level = Number(b.level);
		if (!Number.isInteger(level) || level < 1 || level > 9) return { error: 'Level đoạn nghe từ 1 đến 9' };
		// The answer sentences are ticked from the video's own sentences (line_ids); a script that still sends `heard` is matched by the database
		let lineIds: string[] | null = null;
		let heard = String(b.heard || '').trim();
		if (Array.isArray(b.line_ids)) {
			lineIds = [...new Set(b.line_ids.map(String))] as string[];
			if (!lineIds.length) return { error: 'Tick ít nhất một câu chứa đáp án' };
			const rows = lineIds.every((x) => UUID_RE.test(x)) ? await linesIn(video.id, start, end) : [];
			const picked = rows.filter((l: any) => lineIds!.includes(l.id));
			if (picked.length !== lineIds.length) return { error: 'Có câu không thuộc đoạn nghe này: tick lại các câu' };
			heard = picked.map((l: any) => l.text).join(' ');
		}
		if (!heard) return { error: 'Tick câu chứa đáp án' };
		const said = norm(list(video.transcript).filter((c: any) => c.end > start && c.start < end).map((c: any) => c.text).join(' '));
		if (!said.includes(norm(heard)) && !lineIds) return { error: 'Câu chứa đáp án không có trong transcript ở đoạn này (kiểm tra lại mốc giây)' };
		if (prompt.includes('___')) {
			const sentence = prompt.split('\n').pop()!.trim().replace(/^"|"$/g, '');
			const also = options.find((o, i) => i !== answer && hasPhrase(said, sentence.replace('___', o)));
			if (also) return { error: `Lựa chọn sai “${also}” cũng đúng với lời trong video` };
		}
		return { question: { source_video_id: video.id, start_ms: start, end_ms: end, prompt, options: JSON.stringify(options), answer, explain: String(b.explain || '').trim() || null, heard }, family, level, lineIds };
	};

	/** The question, its passage in the test pool, its place in the item index, its translations */
	const save = async (id: string, isNew: boolean, practice: boolean, b: any, r: { question: any; family: string; level: number; lineIds: string[] | null }) => database.transaction(async (trx: any) => {
		if (isNew) await trx('test_questions').insert({ id, ...r.question, batch: 'admin' });
		else await trx('test_questions').where('id', id).update({ ...r.question, date_updated: trx.fn.now() });
		if (r.lineIds) await trx.raw(`SELECT set_question_lines('test_question', ?::uuid, ARRAY(SELECT jsonb_array_elements_text(?::jsonb)::uuid), false)`, [id, JSON.stringify(r.lineIds)]);
		const { source_video_id, start_ms, end_ms } = r.question;
		const [passage] = await trx('learn_passages').insert({ source_video_id, start_ms, end_ms, level: r.level, pool: practice ? 'practice' : 'test' })
			.onConflict(['source_video_id', 'start_ms', 'end_ms']).merge(['level', 'pool']).returning('id');
		const item = { passage_id: passage.id ?? passage, family: r.family, format: formatOf(r.family, r.question), level: r.level, b: (r.level - 5) * 0.5 };
		await trx('learn_items').insert({ ...item, source: 'test_question', source_id: id, state: practice ? 'practice' : 'draft', reviewed: true })
			.onConflict(['source', 'source_id', 'source_key']).merge({ ...item, date_updated: trx.fn.now() });
		for (const lang of LANGS) {
			const t = b.tr?.[lang];
			if (!t) continue;
			await trx('test_question_translations').where({ question_id: id, lang }).delete();
			const rows = [['prompt', t.prompt], ['explain', t.explain], ...list(t.options ?? []).map((o, i) => [`o${i}`, o])]
				.map(([key, text]) => ({ question_id: id, lang, key, text: String(text || '').trim() })).filter((x) => x.text);
			if (rows.length) await trx('test_question_translations').insert(rows);
		}
	});

	router.post('/admin/test-questions', staff(async (req: any, res: any) => {
		const practice = req.body?.pool === 'practice';
		const r = await read(req.body || {}, practice);
		if ('error' in r) return bad(res, r.error);
		const id = randomUUID();
		await save(id, true, practice, req.body, r);
		return res.json({ success: true, data: { id } });
	}));

	router.put('/admin/test-questions/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id) || !(await database('test_questions').where('id', id).first('id'))) return missing(res);
		const practice = (await joined().where('q.id', id).first('p.pool'))?.pool === 'practice';
		const r = await read(req.body || {}, practice);
		if ('error' in r) return bad(res, r.error);
		await save(id, false, practice, req.body, r);
		return res.json({ success: true });
	}));

	router.put('/admin/test-questions/:id/status', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		const status = String(req.body?.status || '');
		if (!UUID_RE.test(id)) return missing(res);
		if (!STATUS.includes(status)) return bad(res, 'Trạng thái không hợp lệ');
		const pool = (await joined().where('q.id', id).first('p.pool'))?.pool;
		if (!pool) return missing(res);
		if (pool === 'practice' ? !['practice', 'retired'].includes(status) : status === 'practice') return bad(res, 'Câu luyện và câu test không đổi qua lại được');
		const n = await database('learn_items').where({ source: 'test_question', source_id: id }).update({ state: status, active: true, date_updated: database.fn.now() });
		return n ? res.json({ success: true }) : missing(res);
	}));

	router.put('/admin/test-questions/:id/cover', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const n = await database('learn_items').where({ source: 'test_question', source_id: id }).update({ cover_video: req.body?.cover === true, date_updated: database.fn.now() });
		return n ? res.json({ success: true }) : missing(res);
	}));

	router.delete('/admin/test-questions/:id', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const item = await database('learn_items').where({ source: 'test_question', source_id: id }).first('id');
		if (item) {
			const met = (await database.raw(`SELECT EXISTS (SELECT 1 FROM learn_item_seen WHERE item_id = :i)
				OR EXISTS (SELECT 1 FROM test_attempts WHERE items @> jsonb_build_array(jsonb_build_object('id', :i::text))) AS met`, { i: item.id })).rows[0].met;
			if (met) return res.status(409).json({ success: false, message: 'Câu đã có người thi: bấm Loại thay vì xoá' });
		}
		const gone = await database.transaction(async (trx: any) => {
			await trx('learn_items').where({ source: 'test_question', source_id: id }).delete();
			return trx('test_questions').where('id', id).delete();
		});
		return gone ? res.json({ success: true }) : missing(res);
	}));
}
