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
 *   GET    /admin/reports/count                how many reports wait in each box (the red number in the admin menu)
 *   GET    /admin/level-issues                 problems learners reported in daily sessions ?status=new|done
 *   GET    /admin/level-issues/:id             preview range, answer lines and link to the source editor
 *   PUT    /admin/level-issues/:id             { status, resolution? } or { hidden } (report stays open)
 */
import { randomUUID } from 'crypto';
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { sizeOf, stockOf } from '../lib/level/levelTest';
import { optionWarnings } from '../lib/optionCheck';
import { answerLines, proofLines, type Proof } from '../lib/answerLines';
import { questionsOf } from '../lib/level/levelQuestions';
import { reviewItem } from '../lib/level/itemReview';
import { adjustmentPlan, applyAdjustment, decidePass } from '../lib/level/adjust';
import { isDeepStrictEqual } from 'node:util';
import type { IssueDelivery } from '../lib/issueDelivery';
import type { BankRevisionRef } from '../lib/bankQuestionRevision';
import { bankIssueQuestion, bankPoolOf } from './runKit';

const STATUS = ['draft', 'trial', 'test', 'practice', 'retired'];
const BASE = 'vi-VN';
const LANGS = ['en-US'];

const norm = (t: string) => String(t).toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
const hasPhrase = (text: string, phrase: string) => ` ${text} `.includes(` ${norm(phrase)} `);
/** Two choices for a gap = a minimal pair (F8), the same rule as tools/test_write.py */
const formatOf = (family: string, q: { prompt: string; options: string }) =>
	family.startsWith('M') ? 'F4' : q.prompt.includes('___') && JSON.parse(q.options).length === 2 ? 'F8' : 'F2';
const list = (v: any): any[] => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

async function issueSource(db: any, issue: { item_id: string; source: string | null }, item?: { source: string; source_id: string }) {
	if (!item) {
		if (issue.source !== 'word') return null;
		const o = await db('lex_occurrences').where('id', issue.item_id).first('entry_id');
		return o ? { path: '/admin/library', query: { tab: 'words', word: o.entry_id, occurrence: issue.item_id } } : null;
	}
	const id = item.source_id;
	switch (item.source) {
		case 'test_question': return { path: '/admin/library', query: { tab: 'weekly', question: id } };
		case 'el_question': {
			const q = await db('el_questions').where({ id }).first('lesson_id');
			return q ? { path: '/admin/library', query: { tab: 'extensive', el: q.lesson_id, question: id } } : null;
		}
		case 'il_gist': return { path: '/admin/library', query: { tab: 'intensive', il: id, gist: '1' } };
		case 'il_trap': {
			const s = await db('il_sentences').where({ id }).first('lesson_id');
			return s ? { path: '/admin/library', query: { tab: 'intensive', il: s.lesson_id, sentence: id } } : null;
		}
		case 'clip': {
			const clip = await db('listening_clips as c').join('listening_lessons as l', 'l.id', 'c.lesson_id')
				.leftJoin('practice_videos as p', 'p.source_video_id', 'c.source_video_id')
				.where('c.id', id).first('c.lesson_id', 'l.kind', 'p.id as practice_id');
			if (!clip) return null;
			return clip.kind === 'bank' && clip.practice_id
				? { path: '/admin/practice', query: { bankVideo: clip.practice_id, clip: id } }
				: { path: `/admin/lessons/${clip.lesson_id}`, query: { clip: id } };
		}
		default: return null;
	}
}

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
	const missing = (res: any) => res.status(404).json({ success: false, message: 'Không có câu này' });

	router.get('/admin/level-issues', staff(async (req, res) => {
		const status = req.query?.status === 'done' ? 'done' : 'new';
		const items = await database('level_issues as i').leftJoin('directus_users as u', 'u.id', 'i.user_id')
			.leftJoin('learn_items as question', 'question.id', 'i.item_id')
			.select('i.id', 'i.item_id', 'i.issue', 'i.comment', 'i.typed', 'i.status', 'i.source', 'i.question',
				'i.answer', 'i.video_id', 'i.start_ms', 'i.resolution', 'i.date_created', 'u.email',
				database.raw("CASE WHEN i.delivery->>'channel' IN ('bank', 'sense', 'review') THEN false ELSE question.hidden_at IS NOT NULL END AS hidden"),
				database.raw("coalesce(i.delivery->>'channel', 'daily') AS channel"))
			.where('i.status', status).orderBy('i.date_created', 'desc').limit(200);
		return res.json({ success: true, data: { items } });
	}));
	/** How many reports wait, for the red number in the admin menu: three cheap counts, no rows. */
	router.get('/admin/reports/count', staff(async (_req, res) => {
		const row = (await database.raw(`SELECT
			(SELECT count(*) FROM level_issues WHERE status = 'new')::int AS question,
			(SELECT count(*) FROM il_issues WHERE status = 'new')::int AS intensive,
			(SELECT count(*) FROM el_issues WHERE status = 'new')::int AS extensive`)).rows[0];
		return res.json({ success: true, data: { question: row.question, intensive: row.intensive, extensive: row.extensive, total: row.question + row.intensive + row.extensive } });
	}));
	/** One list over the three report boxes (level_issues by the screen reported from, il_issues, el_issues), newest first, with how many
	 *  of each wait. Read only: handling a report stays in its own detail screen. ?status=new|done &box=all|daily|bank|sense|review|test|intensive|extensive */
	router.get('/admin/reports', staff(async (req, res) => {
		const status = req.query?.status === 'done' ? 'done' : 'new';
		const box = String(req.query?.box || 'all');
		const channel = "coalesce(i.delivery->>'channel', 'daily')";
		const [counts, level, il, el] = await Promise.all([
			database.raw(`SELECT c AS box, sum(n)::int AS n FROM (
					SELECT coalesce(delivery->>'channel', 'daily') AS c, count(*) AS n FROM level_issues WHERE status = ? GROUP BY 1
					UNION ALL SELECT 'intensive', count(*) FROM il_issues WHERE status = ?
					UNION ALL SELECT 'extensive', count(*) FROM el_issues WHERE status = ?) x GROUP BY c`, [status, status, status]),
			['intensive', 'extensive'].includes(box) ? [] : database('level_issues as i').leftJoin('directus_users as u', 'u.id', 'i.user_id')
				.where('i.status', status).modify((q: any) => { if (box !== 'all') q.whereRaw(`${channel} = ?`, [box]); })
				.select('i.id', 'i.issue', 'i.comment', 'i.source', 'i.question as what', 'i.date_created', 'u.email', database.raw(`${channel} AS channel`))
				.orderBy('i.date_created', 'desc').limit(200),
			box === 'all' || box === 'intensive' ? database('il_issues as i').join('il_lessons as l', 'l.id', 'i.lesson_id').leftJoin('directus_users as u', 'u.id', 'i.user_id')
				.where('i.status', status).select('i.id', 'i.issue', 'i.comment', 'i.sentence_n', 'l.title as lesson', 'i.date_created', 'u.email').orderBy('i.date_created', 'desc').limit(200) : [],
			box === 'all' || box === 'extensive' ? database('el_issues as i').join('el_lessons as l', 'l.id', 'i.lesson_id').leftJoin('directus_users as u', 'u.id', 'i.user_id')
				.where('i.status', status).select('i.id', 'i.issue', 'i.comment', 'i.delivery', 'l.title as lesson', 'i.date_created', 'u.email').orderBy('i.date_created', 'desc').limit(200) : [],
		]);
		const items = [
			...level.map((r: any) => ({ key: `question:${r.id}`, id: r.id, box: 'question', channel: r.channel, issue: r.issue, comment: r.comment, source: r.source, what: r.what, email: r.email, date_created: r.date_created })),
			...il.map((r: any) => ({ key: `intensive:${r.id}`, id: r.id, box: 'intensive', channel: 'intensive', issue: r.issue, comment: r.comment, lesson: r.lesson, sentence_n: r.sentence_n, email: r.email, date_created: r.date_created })),
			...el.map((r: any) => ({ key: `extensive:${r.id}`, id: r.id, box: 'extensive', channel: 'extensive', issue: r.issue, comment: r.comment, lesson: r.lesson, what: r.delivery?.question?.prompt ?? null, email: r.email, date_created: r.date_created })),
		].sort((x, y) => +new Date(y.date_created) - +new Date(x.date_created)).slice(0, 200);
		return res.json({ success: true, data: { items, counts: Object.fromEntries(counts.rows.map((r: any) => [r.box, Number(r.n)])) } });
	}));

	router.get('/admin/level-issues/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const issue = await database('level_issues').where({ id }).first();
		if (!issue) return missing(res);
		const delivery: IssueDelivery | null = issue.delivery ?? null;
		const fromBank = delivery?.channel === 'bank' || delivery?.channel === 'sense' || delivery?.channel === 'review';
		const item = fromBank ? null : await database('learn_items').where('id', issue.item_id).first('source', 'source_id', 'state', 'active', 'hidden_at');
		const bankRevisions = new Map<string, BankRevisionRef>();
		const sameSource = !delivery?.source || (delivery.source.type === item?.source && delivery.source.id === item?.source_id);
		const q = !fromBank && sameSource ? (await questionsOf(database, [issue.item_id], delivery?.lang ?? BASE, bankRevisions)).get(issue.item_id) : null;
		const video = issue.video_id ? await database('source_videos').where('youtube_video_id', issue.video_id).first('title') : null;
		const current = q?.video_id && q.video_id === issue.video_id ? q : null;
		const reportedEnd = issue.end_ms > issue.start_ms ? Number(issue.end_ms) : null;
		const currentEnd = current && Math.round(current.start) === issue.start_ms && current.end > issue.start_ms ? Number(current.end) : null;
		const end = reportedEnd ?? currentEnd ?? (issue.video_id ? Number(issue.start_ms) + 12_000 : null);
		let lines: Proof[] = delivery?.lines ?? [];
		if (!delivery && current) {
			const said = await answerLines(database, [current], BASE);
			lines = (await proofLines(database, [current], said, BASE)).get(current.id) ?? said.get(current.id)?.lines ?? [];
			lines = lines.filter((l) => l.end > issue.start_ms && l.start < (end ?? 0));
		}
		const link = await issueSource(database, issue, delivery?.source ? { source: delivery.source.type, source_id: delivery.source.id } : item);
		let currentQuestion = q && delivery ? {
			question: q.word || q.prompt || (q.typed ? `${q.typed.before}___${q.typed.after}` : ''),
			answer: q.typed?.answer ?? q.options.find((o) => o.id === q.answer_id)?.text ?? '',
			options: q.options,
			bank_revision: bankRevisions.get(issue.item_id) ?? null,
		} : null;
		if (fromBank && delivery?.pinned && delivery.source && delivery.format) {
			const clipId = delivery.source.id;
			const clip = await database('listening_clips').where('id', clipId).first('lesson_id');
			const found = clip?.lesson_id ? await bankPoolOf(database, clip.lesson_id, clipId) : null;
			const currentBank = found ? bankIssueQuestion(found.pool, { clip_id: clipId, phase: 'practice', format: delivery.format }, delivery.lang) : null;
			if (currentBank) currentQuestion = {
				question: currentBank.question, answer: currentBank.answer, options: currentBank.options,
				bank_revision: found?.revision == null ? null : { clip_id: clipId, revision: found.revision },
			};
		}
		const changed = currentQuestion && (!isDeepStrictEqual(currentQuestion.bank_revision, delivery?.bank_revision)
			|| !isDeepStrictEqual(currentQuestion.options, delivery?.options)
			|| currentQuestion.question !== issue.question || currentQuestion.answer !== issue.answer);
		return res.json({ success: true, data: {
			title: video?.title ?? null, link, end_ms: end, range: reportedEnd ? 'reported' : currentEnd ? 'current' : 'approximate',
			lines, line_id: lines.length === 1 ? lines[0]?.line_id ?? null : null,
			delivery: delivery && delivery.pinned !== false ? {
				lang: delivery.lang, version_hash: delivery.version_hash, bank_revision: delivery.bank_revision,
				options: delivery.options, answer_id: delivery.answer_id, submitted_option_id: delivery.submitted_option_id,
			} : null,
			current_question: changed ? currentQuestion : null,
			hideable: !!item?.active && (item.state === 'practice' || item.state === 'test' || !!item.hidden_at),
			hidden: !!item?.hidden_at,
		} });
	}));
	/** R8: what confirming this report would change, written down nowhere. ?until=ISO (default now: the moment the question was put right) */
	router.get('/admin/level-issues/:id/adjust', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const until = req.query?.until ? new Date(String(req.query.until)) : new Date();
		if (Number.isNaN(+until)) return bad(res, 'Ngày không hợp lệ');
		const plan = await adjustmentPlan(database, id, until);
		const log = await database('result_adjustments as r').leftJoin('directus_users as u', 'u.id', 'r.user_id').where('r.issue_id', id)
			.orderBy('r.date_created', 'desc').limit(200).select('r.id', 'r.scope', 'r.ref', 'r.before', 'r.after', 'r.status', 'r.note', 'r.date_created', 'u.email');
		const emails = new Map((await database('directus_users').whereIn('id', [...new Set([...plan.tests.map((t) => t.user_id), ...plan.skills.map((x) => x.user_id), ...plan.mistakes.map((m) => m.user_id)])]).select('id', 'email')).map((u: any) => [u.id, u.email]));
		return res.json({ success: true, data: {
			reason: plan.reason, done: plan.done,
			tests: plan.tests.map((t) => ({ email: emails.get(t.user_id) ?? null, before: t.before.pct, after: t.after.pct, flips: t.flips })),
			skills: plan.skills.length, mistakes: plan.mistakes.length,
			flips: plan.tests.filter((t) => t.flips).length,
			log,
		} });
	}));
	/** R8: apply. Changes scores, ability and the review list as the plan showed, each row written to result_adjustments */
	router.post('/admin/level-issues/:id/adjust', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const note = String(req.body?.note ?? '').trim().slice(0, 500) || null;
		const counts = await applyAdjustment(database, id, req.accountability?.user ?? null, note);
		return res.json({ success: true, data: counts });
	}));
	/** A test that would now pass: staff approve (it counts as passed, level and gems follow) or reject (it stays) */
	router.put('/admin/adjustments/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		try { await decidePass(database, id, req.body?.approve === true, req.accountability?.user ?? null); }
		catch (e: any) { if (String(e?.message) === 'NOT_PENDING') return bad(res, 'Điều chỉnh này không còn chờ duyệt'); throw e; }
		return res.json({ success: true });
	}));

	router.put('/admin/level-issues/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const { hidden, status, resolution } = req.body ?? {};
		if (typeof hidden === 'boolean') {
			const result = await database.transaction(async (trx: any) => {
				const issue = await trx('level_issues').where({ id }).forUpdate().first('item_id', 'status', 'delivery');
				if (!issue || issue.delivery?.channel === 'bank' || issue.delivery?.channel === 'sense' || issue.delivery?.channel === 'review') return false;
				const item = await trx('learn_items').where('id', issue.item_id).forUpdate().first('active', 'state', 'hidden_at');
				if (!item?.active || (hidden && issue.status !== 'new') || (!item.hidden_at && !['practice', 'test'].includes(item.state))) return false;
				await reviewItem(trx, issue.item_id, { hidden });
				return true;
			});
			return result ? res.json({ success: true }) : bad(res, 'Không đổi được trạng thái ẩn của câu này');
		}
		if (status !== 'done' && status !== 'new') return bad(res, 'Trạng thái không hợp lệ');
		const note = String(resolution ?? '').trim().slice(0, 1000);
		if (status === 'done' && !note) return bad(res, 'Ghi kết quả xử lý trước khi đóng báo lỗi');
		const updated = await database('level_issues').where({ id }).update({ status, ...(status === 'done' ? { resolution: note } : {}) });
		return updated ? res.json({ success: true }) : missing(res);
	}));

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

	/** How a question fared as a trial one (or at all): who met it, who answered, what they picked. Each learner counts once,
	 *  by their first go (a later go is a repeat, not a fresh answer). From the delivered papers, so an edit does not rewrite it. */
	router.get('/admin/test-questions/:id/trial', staff(async (req: any, res: any) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return missing(res);
		const item = await database('learn_items').where({ source: 'test_question', source_id: id }).first('id', 'state');
		if (!item) return missing(res);
		const rows = (await database.raw(`SELECT DISTINCT ON (a.user_id) a.user_id, a.answers, a.items, p.paper
			FROM test_attempts a LEFT JOIN test_attempt_papers p ON p.attempt_id = a.id
			WHERE a.items @> jsonb_build_array(jsonb_build_object('id', :i::text)) AND a.user_id IS NOT NULL
			ORDER BY a.user_id, a.date_created`, { i: item.id })).rows;
		const picks = new Map<string, number>();
		const texts = new Map<string, string>();
		let answered = 0;
		let right = 0;
		let asTrial = 0;
		let correct: string | null = null;
		for (const r of rows) {
			const paper = typeof r.paper === 'string' ? JSON.parse(r.paper) : r.paper;
			const entry = (paper?.items ?? (typeof r.items === 'string' ? JSON.parse(r.items) : r.items)).find((x: any) => x.id === item.id);
			if (entry?.trial) asTrial++;
			for (const o of entry?.question?.options ?? []) texts.set(o.id, o.text);
			if (entry?.question?.answer_id) correct = entry.question.answer_id;
			const answers = typeof r.answers === 'string' ? JSON.parse(r.answers) : r.answers;
			const pick = answers?.[item.id]?.option;
			if (!pick) continue;
			answered++;
			picks.set(pick, (picks.get(pick) ?? 0) + 1);
			if (correct && pick === entry?.question?.answer_id) right++;
		}
		const reports = Number((await database('level_issues').where({ item_id: item.id }).whereRaw("delivery->>'channel' = 'test'").count('* as n').first())?.n) || 0;
		return res.json({ success: true, data: {
			state: item.state, met: rows.length, as_trial: asTrial, answered, skipped: rows.length - answered,
			right_pct: answered ? Math.round((100 * right) / answered) : null, reports,
			options: [...picks.entries()].map(([option, n]) => ({ id: option, text: texts.get(option) ?? null, n, correct: option === correct })).sort((x, y) => y.n - x.n),
			enough: answered >= 30,
		} });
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
