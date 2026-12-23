/**
 * Extensive Listening for learners (lib/extensive.ts says how a lesson goes and how the Level moves).
 *
 *   GET  /extensive/home?topic=               my Level, minutes this week, lessons around my Level
 *   GET  /extensive/lessons?level&topic&page  every published lesson, paged (sort=fit, the default, is "For you": my topics near my Level
 *                                             and one in four from another topic, lib/recommend.ts; guests send ?topics=a,b)
 *   GET  /extensive/lessons/:key              one lesson to play (answers stay on the server)
 *   POST /extensive/lessons/:key/start        { mode?: 'resume' | 'restart' } -> { attempt_id, part } (signed in; guests play without one).
 *                                             A lesson already finished starts a 'redo': minutes only, no XP, no Level move
 *   POST /extensive/attempts/:id/progress     { part } the part reached, to resume
 *   GET  /extensive/lessons/:key/after        summary, vocabulary, notes, bilingual lines, "did you know" (?lang=vi-VN)
 *   POST /extensive/vocab/:id/save            { saved } keep a word for review
 *   POST /extensive/answer                    { question_id, choice, attempt_id? } -> right, answer, the line
 *   POST /extensive/attempts/:id/event        { type: 'replay' | 'subs' }
 *   POST /extensive/attempts/:id/finish       { listened_s } -> score, Level move, XP, next
 *   POST /extensive/intro-seen                the intro cards were read
 *   POST /extensive/lessons/:key/unlock       buy a premium lesson with Kim cương (kept for good)
 *
 * Guests can play free lessons; nothing is saved for them. A premium lesson needs Premium or Kim cương (lib/gems/contentUnlocks.ts).
 */
import { coverOf } from '../lib/burnedSubs';
import { createHash } from 'node:crypto';
import { searchLessonIds, searchWords } from '../lib/lessonSearch';
import { linesOf, plainTr, subsOfLines } from '../lib/lines';
import { BASE_LANG, EL, RESUME_DAYS, isGood, langOf, levelRowOf, moveAfter, testedLevelOf, thumbOf } from '../lib/extensive';
import { UUID_RE } from '../lib/lessons';
import { wordKey } from '../lib/dict';
import { cleanIpa } from '../lib/meanings';
import { accessOf, type Access } from '../lib/gems/contentUnlocks';
import { COIN, CoinError, earnCoins, unlockContent, walletOf } from '../lib/gems/coins';
import { isStaff } from '../lib/staff';
import { MAX_FREEZES, recordPractice, vnDay } from '../lib/gems/xp';
import { addStudySeconds } from '../lib/studyTime';
import { interestOf, rankAll, topicsParam, nearestLevelFirst } from '../lib/recommend';
import { elGoes, sharedCards } from '../lib/lessonCards';
import { applyEvidence } from '../lib/evidence';
import { recordAnswers } from '../lib/level/ability';
import { QUESTION_ISSUES } from '../lib/issueDelivery';
import { namedMoves } from '../lib/level/levelQuestions';

const KEY_RE = /^[a-z0-9]{8}$/;

/** A user id put straight into SQL text: only a real UUID, anything else cannot reach the query */
const sqlUuid = (id: string) => {
	if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Bad user id');
	return id;
};

type Cue = { id: string; start: number; end: number; text: string };
type IssuedQuestion = {
	id: string; prompt: string | null; options: (string | null)[]; kind: string;
	key: { answer: number; explain: string | null } & ReturnType<typeof answerIn>;
};
/** The lines that hold a question's answer, each with its translation: what the answer box lists. `own`: its rows of
 *  question_lines; a question without any (not worked out yet) takes the lines its answer times touch.
 *  `line` is the same as one piece, for app versions from before `lines` */
export function answerIn(q: { answer_start: number | null; answer_end: number | null }, own: Cue[], all: Cue[], subs: Map<string, { text: string }>) {
	const from = q.answer_start;
	const to = q.answer_end ?? (from ?? 0) + 1;
	const lines = (own.length ? own : from == null ? [] : all.filter((c) => c.end > from && c.start < to))
		.map((c) => ({ start: c.start, end: c.end, text: c.text, tr: subs.get(c.id)?.text ? plainTr(subs.get(c.id)!.text) : null }));
	return {
		lines,
		line: lines.length ? { start: Math.min(...lines.map((c) => c.start)), end: Math.max(...lines.map((c) => c.end)), text: lines.map((c) => c.text).join(' ') } : null,
	};
}

export function registerExtensiveRoutes(router: any, context: any) {
	const { database, logger } = context;
	const wrap = (what: string, handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			return await handler(req, res);
		} catch (error: any) {
			logger?.error?.(`[extensive] ${what} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const userOf = (req: any) => (req.accountability?.user as string | undefined) || null;
	/** The lines that hold the answer of each of these questions (question_lines), in time order */
	const ownLines = async (ids: string[], db = database): Promise<(Cue & { qid: string })[]> => !ids.length ? [] : db('question_lines as k').join('video_lines as v', 'v.id', 'k.line_id')
		.where('k.source', 'el_question').whereIn('k.source_id', ids).orderBy('v.start_ms').select('k.source_id as qid', 'v.id', 'v.start_ms as start', 'v.end_ms as end', 'v.text');
	/** Learner text in another language (Vietnamese is in the base columns) */
	const trOf = async (lessonId: string, lang: string, db = database) => {
		if (lang === BASE_LANG) return null;
		const rows = await db('el_translations').select('key', 'text').where({ lesson_id: lessonId, lang });
		return new Map<string, string>(rows.map((r: any) => [r.key, r.text]));
	};
	const pick = (tr: Map<string, string> | null, key: string, base: string | null) => (tr ? tr.get(key) ?? null : base);

	const CARD_SQL = `
		SELECT l.id, l.short_id, COALESCE(tt.text, l.title) AS title, LEAST(l.level, 9) AS level, l.topic, COALESCE(tn.name, t.name) AS topic_name, l.is_premium, l.start_ms, l.end_ms,
			sv.youtube_video_id, sv.thumbnail_url, sv.channel_name,
			(SELECT count(*)::int FROM el_segments s WHERE s.lesson_id = l.id) AS parts,
			l.plays, l.starts
			%DONE%
		FROM el_lessons l
		JOIN source_videos sv ON sv.id = l.source_video_id
		LEFT JOIN video_topics t ON t.code = l.topic
		LEFT JOIN video_topic_translations tn ON tn.code = l.topic AND tn.lang = '%LANG%'
		LEFT JOIN el_translations tt ON tt.lesson_id = l.id AND tt.lang = '%LANG%' AND tt.key = 'title'
		WHERE l.status = 'published'`;
	// Title and topic name in the learner's language, the base (Vietnamese) text where a translation is missing.
	// `lang` is already checked by langOf (xx-XX), so it is safe in the SQL text.
	const cardSql = (userId: string | null, lang: string) => CARD_SQL.replace(/%LANG%/g, lang).replace('%DONE%', userId
		? `, EXISTS (SELECT 1 FROM el_attempts a WHERE a.lesson_id = l.id AND a.user_id = '${sqlUuid(userId)}' AND a.finished_at IS NOT NULL) AS done,
			(SELECT a.part + 1 FROM el_attempts a WHERE a.lesson_id = l.id AND a.user_id = '${sqlUuid(userId)}' AND a.finished_at IS NULL AND a.date_created > now() - interval '${RESUME_DAYS} days' ORDER BY a.part DESC LIMIT 1) AS open_part`
		: ', false AS done, NULL::int AS open_part');
	/** The learner's language: ?lang= on a GET, `lang` in the body of a POST */
	const reqLang = (req: any) => langOf(req.query?.lang ?? req.body?.lang);
	/** Like pick, but a missing translation falls back to the base text (for text that must always show) */
	const pickOr = (tr: Map<string, string> | null, key: string, base: string | null) => tr?.get(key) ?? base;
	const card = (r: any, acc: Access) => ({
		id: r.id, short_id: r.short_id, title: r.title, level: r.level, topic: r.topic, topic_name: r.topic_name,
		channel: r.channel_name, minutes: Math.max(1, Math.round((r.end_ms - r.start_ms) / 60000)), parts: r.parts, plays: r.plays,
		thumbnail: thumbOf(r), is_premium: !!r.is_premium, locked: acc.locked(r), price: r.is_premium ? acc.price : null, done: !!r.done,
		// Started and not finished: the part the learner is on (1-based), for the "in progress" badge
		in_progress: !r.done && r.open_part != null, part_at: !r.done && r.open_part != null ? Math.min(r.parts || 1, Number(r.open_part)) : null,
	});

	/**
	 * A series: the lessons cut from the same video, in the video's order (this one included). Empty for a lesson that is
	 * alone on its video. `drafts`: the editors' preview, where the other parts are usually drafts too.
	 */
	const seriesOf = async (l: { id: string; source_video_id: string }, userId: string | null, lang: string, drafts: boolean) => {
		let sql = cardSql(userId, lang);
		if (drafts) sql = sql.replace("WHERE l.status = 'published'", "WHERE l.status IN ('published', 'draft')");
		const { rows } = await database.raw(`${sql} AND l.source_video_id = ? ORDER BY l.start_ms`, [l.source_video_id]);
		if (rows.length < 2 || !rows.some((r: any) => r.id === l.id)) return [];
		const acc = await accessOf(database, userId, 'el', logger, rows.map((r: any) => r.id));
		return rows.map((r: any) => card(r, acc));
	};

	const weekSeconds = async (userId: string) => {
		const r = await database.raw(`SELECT coalesce(sum(listened_s), 0)::int AS s, count(*)::int AS n FROM el_attempts
			WHERE user_id = ? AND finished_at IS NOT NULL AND finished_at >= date_trunc('week', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh'`, [userId]);
		return r.rows[0];
	};
	const meOf = async (userId: string | null) => {
		if (!userId) return null;
		const [row, week, all] = await Promise.all([
			levelRowOf(database, userId),
			weekSeconds(userId),
			database.raw(`SELECT coalesce(sum(listened_s), 0)::int AS s, count(*)::int AS n FROM el_attempts WHERE user_id = ? AND finished_at IS NOT NULL`, [userId]),
		]);
		return { level: row.level, source: row.source, intro_seen: !!row.intro_seen, week_s: week.s, week_n: week.n, total_s: all.rows[0].s, total_n: all.rows[0].n };
	};

	router.get('/extensive/home', wrap('home', async (req, res) => {
		const userId = userOf(req);
		const me = await meOf(userId);
		const level = me?.level ?? EL.defaultLevel;
		const topic = String(req.query?.topic || '');
		const params: any[] = [level - 1, level + 1];
		let where = ' AND l.level BETWEEN ? AND ?';
		if (topic) { where += ' AND l.topic = ?'; params.push(topic); }
		const lang = reqLang(req);
		const acc = await accessOf(database, userId, 'el', logger);
		const { rows } = await database.raw(`SELECT * FROM (${cardSql(userId, lang)}${where}) x
			ORDER BY x.done, abs(x.level - ${Number(level)}), x.is_premium, random() LIMIT ${EL.suggest}`, params);
		const topics = await database.raw(`SELECT t.code, COALESCE(tn.name, t.name) AS name, count(*)::int AS n FROM el_lessons l JOIN video_topics t ON t.code = l.topic
			LEFT JOIN video_topic_translations tn ON tn.code = t.code AND tn.lang = ?
			WHERE l.status = 'published' GROUP BY t.code, tn.name, t.name, t.sort ORDER BY t.sort`, [lang]);
		const total = await database('el_lessons').where('status', 'published').count('* as n').first();
		return res.json({ success: true, data: { me, level, topics: topics.rows, total: Number(total?.n || 0), suggested: rows.map((r: any) => card(r, acc)) } });
	}));

	router.get('/extensive/lessons', wrap('list', async (req, res) => {
		const userId = userOf(req);
		const acc = await accessOf(database, userId, 'el', logger);
		const page = Math.max(1, Number(req.query?.page) || 1);
		const limit = Math.min(48, Math.max(1, Number(req.query?.limit) || 24));
		const params: any[] = [];
		let where = '';
		const level = Number(req.query?.level) || 0;
		if (level >= 1 && level <= 9) { where += ' AND LEAST(l.level, 9) = ?'; params.push(level); }
		if (req.query?.topic) { where += ' AND l.topic = ?'; params.push(String(req.query.topic)); }
		const words = searchWords(req.query?.q);
		if (words.length) { where += ' AND l.id = ANY(?::uuid[])'; params.push(await searchLessonIds(database, 'el', reqLang(req), words)); }
		// Filters on the finished card (done is computed inside the subquery): not heard / heard, free only
		const status = String(req.query?.status || '');
		const outer: string[] = [];
		if (userId && status === 'todo') outer.push('(NOT x.done AND x.open_part IS NULL)');
		if (userId && status === 'done') outer.push('x.done');
		if (userId && status === 'doing') outer.push('(NOT x.done AND x.open_part IS NOT NULL)');
		if (req.query?.premium === 'free') outer.push('NOT x.is_premium');
		// Order: fit (not heard first, nearest my Level, least listened first so late lessons are not buried: the default), popular (most finished), level
		const sort = String(req.query?.sort || 'fit');
		const myLevel = userId ? (await levelRowOf(database, userId)).level : EL.defaultLevel;
		const order = sort === 'popular' ? 'x.plays DESC, x.title'
			: sort === 'level' ? 'x.level, x.title'
				: `x.done, abs(x.level - ${Number(myLevel)}), x.plays, x.title`;
		if (sort === 'fit') {
			// "For you": the whole filtered list ranked, as far as the page asked for. The cards are shared between visitors,
			// the learner's goes laid over them (lib/lessonCards.ts), and filtered here as the SQL below filters them. The day's
			// random draw goes row by row: a fixed order, else a go started elsewhere (it rewrites the lesson row) reshuffles pages
			const picks = topicsParam(req.query?.topics);
			const interest = await interestOf(database, userId, picks);
			const cardLang = reqLang(req);
			const [cards, goes] = await Promise.all([
				sharedCards(`el:${cardLang}`, async () => (await database.raw(`SELECT * FROM (${cardSql(null, cardLang)}) x ORDER BY x.id`)).rows, isStaff(req.accountability)),
				userId ? elGoes(database, userId) : null,
			]);
			const found = words.length ? new Set(params[params.length - 1] as string[]) : null;
			const rows = cards.filter((r: any) => (!(level >= 1 && level <= 9) || r.level === level) && (!req.query?.topic || r.topic === String(req.query.topic)) && (!found || found.has(r.id)))
				.map((r: any) => ({ ...r, ...goes?.get(r.id) }))
				.filter((r: any) => (!(userId && status === 'todo') || (!r.done && r.open_part == null)) && (!(userId && status === 'done') || r.done)
					&& (!(userId && status === 'doing') || (!r.done && r.open_part != null)) && (req.query?.premium !== 'free' || r.is_premium === false));
			// My Level first, then the nearest one; topics and chance only order lessons of the same Level
			const fit = (r: any) => { const d = Number(r.level) - myLevel; return Math.max(0.05, d < 0 ? 1 + 0.25 * d : 1 - 0.4 * d); };
			const ranked = rankAll(rows.map((r: any) => ({ ...card(r, acc), starts: r.starts })), interest, fit, `${userId || 'guest'}:${new Date().toISOString().slice(0, 10)}:${picks.join(',')}`);
			const items = nearestLevelFirst(ranked, myLevel).slice((page - 1) * limit, page * limit).map(({ starts, ...c }: any) => c);
			return res.json({ success: true, data: { items, total: rows.length, page, limit } });
		}
		const { rows } = await database.raw(`SELECT *, count(*) OVER()::int AS full_count FROM (${cardSql(userId, reqLang(req))}${where}) x
			${outer.length ? `WHERE ${outer.join(' AND ')}` : ''}
			ORDER BY ${order} LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
		return res.json({ success: true, data: { items: rows.map((r: any) => card(r, acc)), total: rows[0]?.full_count || 0, page, limit } });
	}));

	const findLesson = (key: string, db = database) => {
		if (!KEY_RE.test(key) && !UUID_RE.test(key)) return null;
		return db('el_lessons as l').join('source_videos as sv', 'sv.id', 'l.source_video_id')
			.select('l.*', 'sv.youtube_video_id', 'sv.channel_name', 'sv.title as video_title', 'sv.has_burned_subs', 'sv.burned_subs_band')
			.where(UUID_RE.test(key) ? 'l.id' : 'l.short_id', key).first();
	};

	// The same content projection powers the public lesson and the version assigned to an attempt.
	const playbackOf = async (db: any, l: any, lang: string, tr: Map<string, string> | null, locked: boolean) => {
		const [segments, questions, lines] = await Promise.all([
			db('el_segments').where('lesson_id', l.id).orderBy('n'),
			locked ? [] : db('el_questions').select('id', 'segment_id', 'n', 'prompt', 'options', 'kind', 'answer', 'explain', 'answer_start', 'answer_end').where('lesson_id', l.id).orderBy('n'),
			locked ? [] : linesOf(db, l.source_video_id, l.start_ms, l.end_ms),
		]);
		const own = await ownLines(questions.map((x: any) => x.id), db);
		const subs = await subsOfLines(db, [...lines, ...own].map((c) => c.id), lang);
		const q = (x: any): IssuedQuestion => ({
			id: x.id as string, prompt: pickOr(tr, `q:${x.id}:prompt`, x.prompt),
			options: (x.options as string[]).map((o, i) => pickOr(tr, `q:${x.id}:o${i}`, o)), kind: x.kind,
			key: {
				answer: x.answer as number, explain: pickOr(tr, `q:${x.id}:explain`, x.explain),
				...answerIn(x, own.filter((r) => r.qid === x.id), lines, subs),
			},
		});
		const final = questions.find((x: any) => !x.segment_id);
		return {
			video_id: l.youtube_video_id, start: l.start_ms, end: l.end_ms, preview_questions: !!l.preview_questions,
			// Only when there is one: a lesson without keeps the version its attempts already point at
			...(l.has_burned_subs ? { burned_subs: coverOf(l) } : {}),
			segments: (segments as { id: string; n: number; start_ms: number; end_ms: number }[]).map((s) => ({ n: s.n, start: s.start_ms, end: s.end_ms, questions: questions.filter((x: any) => x.segment_id === s.id).map(q) })),
			final: final ? q(final) : null,
			lines: lines.map(({ id, ...cue }) => ({ ...cue, tr: subs.get(id)?.text ?? null })),
		};
	};
	type Playback = Awaited<ReturnType<typeof playbackOf>>;
	const versionOf = async (db: any, id: string): Promise<Playback | null> =>
		(await db('el_attempt_versions as av').join('el_delivered_versions as v', 'v.hash', 'av.version_hash')
			.where('av.attempt_id', id).first('v.content'))?.content ?? null;
	const openOf = (db: any, userId: string, lessonId: string) => db('el_attempts').select('id', 'part')
		.where({ user_id: userId, lesson_id: lessonId }).whereNull('finished_at')
		.where('date_created', '>', db.raw(`now() - interval '${RESUME_DAYS} days'`)).orderBy('date_created', 'desc').first();
	const questionsOfPlayback = (p: Playback): IssuedQuestion[] => [...p.segments.flatMap((segment) => segment.questions), ...(p.final ? [p.final] : [])];
	const pinnedMissed = (version: Playback, answers: Record<string, { right: boolean }>) =>
		questionsOfPlayback(version).filter((q) => answers[q.id] && !answers[q.id].right)
			.map((q) => ({ question_id: q.id, answer: q.key.answer, line: q.key.line, lines: q.key.lines }));

	router.get('/extensive/lessons/:key', wrap('lesson', async (req, res) => {
		const userId = userOf(req);
		const l = await findLesson(String(req.params.key));
		if (!l) return res.status(404).json({ success: false, message: 'Not found' });
		const open = userId ? await openOf(database, userId, l.id) : null;
		const version = open ? await versionOf(database, open.id) : null;
		const staff = isStaff(req.accountability);
		if (!version && l.status !== 'published' && !(staff && req.query?.preview)) return res.status(404).json({ success: false, message: 'Not found' });
		const acc = await accessOf(database, userId, 'el', logger, [l.id]);
		const locked = !version && acc.locked(l) && !req.accountability?.admin;
		const lang = langOf(req.query?.lang);
		const [me, vocab, notes, tr, finished] = await Promise.all([
			meOf(userId),
			database('el_vocab').select('id', 'term', 'forms').where('lesson_id', l.id),
			database('el_notes').select('id', 'n', 'term', 'forms', 'kind', 'explain', 'before').where('lesson_id', l.id).orderBy('n'),
			trOf(l.id, lang),
			userId ? database('el_attempts').select('id').where({ user_id: userId, lesson_id: l.id }).whereNotNull('finished_at').orderBy('finished_at', 'desc').first() : null,
		]);
		const playback = version ?? await playbackOf(database, l, lang, tr, locked);
		return res.json({ success: true, data: {
			id: l.id, short_id: l.short_id, title: pickOr(tr, 'title', l.title), level: Math.min(9, l.level), topic: l.topic, intro: pickOr(tr, 'intro', l.intro), listen_for: pickOr(tr, 'listen_for', l.listen_for),
			channel: l.channel_name, video_title: l.video_title, ...playback,
			is_premium: !!l.is_premium, locked, price: l.is_premium ? acc.price : null, status: l.status,
			marks: [...vocab.map((v: any) => ({ k: 'v', id: v.id, forms: [v.term, ...(v.forms || [])] })), ...notes.map((n: any) => ({ k: 'n', id: n.id, forms: [n.term, ...(n.forms || [])] }))],
			notes_before: locked ? [] : notes.filter((n: any) => n.before).map((n: any) => ({ id: n.id, term: n.term, kind: n.kind, explain: pickOr(tr, `note:${n.n}`, n.explain) })).filter((n: any) => n.explain),
			progress: { unfinished: open ? { attempt_id: open.id, part: open.part } : null, finished: !!finished, last_id: finished?.id ?? null },
			me,
		} });
	}));

	router.post('/extensive/lessons/:key/start', wrap('start', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.json({ success: true, data: { attempt_id: null, part: 0 } });
		const issued = await database.transaction(async (trx: any) => {
			await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`el-start:${userId}`]);
			const l = await findLesson(String(req.params.key), trx);
			if (!l) return { status: 404 };
			const where = { user_id: userId, lesson_id: l.id };
			const open = req.body?.mode === 'restart' ? null : await openOf(trx, userId, l.id);
			const playback = open ? await versionOf(trx, open.id) : null;
			if (playback) return { data: { attempt_id: open.id, part: open.part, playback } };
			if (l.status !== 'published') return { status: 404 };
			if ((await accessOf(trx, userId, 'el', logger, [l.id])).locked(l)) return { status: 403 };
			if (open && req.body?.mode === 'resume') return { data: { attempt_id: open.id, part: open.part } };
			const lang = reqLang(req);
			const content = await playbackOf(trx, l, lang, await trOf(l.id, lang, trx), false);
			await trx('el_attempts').where(where).whereNull('finished_at').delete();
			const finished = await trx('el_attempts').select('id').where(where).whereNotNull('finished_at').first();
			const [row] = await trx('el_attempts').insert({ ...where, level: l.level, total: questionsOfPlayback(content).length, kind: finished ? 'redo' : 'first' }).returning('id');
			const serialized = JSON.stringify(content);
			const hash = createHash('sha256').update(serialized).digest('hex');
			await trx('el_delivered_versions').insert({ hash, content: serialized }).onConflict('hash').ignore();
			await trx('el_attempt_versions').insert({ attempt_id: row.id, version_hash: hash });
			return { data: { attempt_id: row.id, part: 0, playback: content } };
		});
		if (issued.status === 404) return res.status(404).json({ success: false, message: 'Not found' });
		if (issued.status === 403) return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Locked' });
		return res.json({ success: true, data: issued.data });
	}));

	const ownAttempt = async (req: any) => {
		const userId = userOf(req);
		const id = String(req.params?.id || req.body?.attempt_id || req.query?.attempt_id || '');
		if (!userId || !UUID_RE.test(id)) return null;
		return database('el_attempts').where({ id, user_id: userId }).first();
	};

	router.post('/extensive/answer', wrap('answer', async (req, res) => {
		const id = String(req.body?.question_id || '');
		const choice = Number(req.body?.choice);
		if (!UUID_RE.test(id) || !Number.isInteger(choice)) return res.status(400).json({ success: false, message: 'Bad answer' });
		const attempt = await ownAttempt(req);
		const version = attempt ? await versionOf(database, attempt.id) : null;
		if (version) {
			const question = questionsOfPlayback(version).find((item) => item.id === id);
			if (!question) return res.status(404).json({ success: false, message: 'Not found' });
			if (choice < 0 || choice >= question.options.length) return res.status(400).json({ success: false, message: 'Bad answer' });
			const right = choice === question.key.answer;
			if (!attempt.finished_at) {
				await database.raw(`UPDATE el_attempts SET answers = answers || jsonb_build_object(?::text, jsonb_build_object('choice', ?::int, 'right', ?::boolean, 'at', now()))
					WHERE id = ? AND finished_at IS NULL AND NOT jsonb_exists(answers, ?)`, [id, choice, right, attempt.id, id]);
			}
			return res.json({ success: true, data: { right, ...question.key } });
		}
		const q = await database('el_questions as q').join('el_lessons as l', 'l.id', 'q.lesson_id').join('source_videos as sv', 'sv.id', 'l.source_video_id')
			.select('q.*', 'l.is_premium', 'l.status', 'l.source_video_id').where('q.id', id).first();
		if (!q || (q.status !== 'published' && !isStaff(req.accountability))) return res.status(404).json({ success: false, message: 'Not found' });
		// The answer, why and the subtitle line are the lesson's content: only for a learner the lesson is open to
		if (!req.accountability?.admin && (await accessOf(database, userOf(req), 'el', logger, [q.lesson_id])).locked({ id: q.lesson_id, is_premium: q.is_premium })) {
			return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Locked' });
		}
		const right = choice === q.answer;
		if (attempt && attempt.lesson_id === q.lesson_id && !attempt.finished_at) {
			// The first answer counts
			await database.raw(`UPDATE el_attempts SET answers = answers || jsonb_build_object(?::text, jsonb_build_object('choice', ?::int, 'right', ?::boolean, 'at', now()))
				WHERE id = ? AND finished_at IS NULL AND NOT jsonb_exists(answers, ?)`, [id, choice, right, attempt.id, id]);
		}
		return res.json({ success: true, data: {
			right, answer: q.answer, explain: pickOr(await trOf(q.lesson_id, reqLang(req)), `q:${id}:explain`, q.explain),
			...(await answerOf(q, reqLang(req))),
		} });
	}));

	router.post('/extensive/attempts/:id/event', wrap('event', async (req, res) => {
		const a = await ownAttempt(req);
		if (!a || a.finished_at) return res.json({ success: true, data: null });
		if (req.body?.type === 'replay') await database('el_attempts').where('id', a.id).increment('replays', 1);
		if (req.body?.type === 'subs') await database('el_attempts').where('id', a.id).update({ subs_used: true });
		return res.json({ success: true, data: null });
	}));

	router.post('/extensive/attempts/:id/progress', wrap('progress', async (req, res) => {
		const a = await ownAttempt(req);
		const part = Math.max(0, Math.min(50, Math.round(Number(req.body?.part) || 0)));
		if (a && !a.finished_at) await database('el_attempts').where('id', a.id).update({ part });
		return res.json({ success: true, data: null });
	}));

	/** The same for one question alone, its lines read here */
	const answerOf = async (q: any, lang: string) => {
		const own = await ownLines([q.id]);
		const lines = !own.length && q.answer_start != null ? await linesOf(database, q.source_video_id, q.answer_start, q.answer_end ?? q.answer_start + 1) : [];
		return answerIn(q, own, lines, await subsOfLines(database, [...own, ...lines].map((c) => c.id), lang));
	};
	/** The questions answered wrong in one go: the result lists them even after a reload */
	const missedOf = async (answers: Record<string, any>, lessonId: string, lang: string) => {
		const ids = Object.keys(answers).filter((id) => !answers[id]?.right);
		if (!ids.length) return [];
		const rows = await database('el_questions as q').join('el_lessons as l', 'l.id', 'q.lesson_id').join('source_videos as sv', 'sv.id', 'l.source_video_id')
			.select('q.id', 'q.answer', 'q.answer_start', 'q.answer_end', 'l.source_video_id').where('q.lesson_id', lessonId).whereIn('q.id', ids);
		return Promise.all(rows.map(async (q: any) => ({ question_id: q.id, answer: q.answer, ...(await answerOf(q, lang)) })));
	};

	router.get('/extensive/attempts/:id', wrap('attempt', async (req, res) => {
		const a = await ownAttempt(req);
		if (!a?.finished_at) return res.status(404).json({ success: false, message: 'Not found' });
		const version = await versionOf(database, a.id);
		const answers = a.answers || {};
		const missed = version ? pinnedMissed(version, answers) : await missedOf(answers, a.lesson_id, reqLang(req));
		return res.json({ success: true, data: {
			lesson_id: a.lesson_id, right: a.right_count ?? 0, total: a.total ?? 0, move: a.move ?? 0,
			level_before: null, level_after: null, xp: 0, week_s: 0, next: [], missed, redo: a.kind === 'redo',
			playback: version ?? undefined,
		} });
	}));

	router.post('/extensive/attempts/:id/finish', wrap('finish', async (req, res) => {
		const userId = userOf(req)!;
		const a = await ownAttempt(req);
		if (!a) return res.status(404).json({ success: false, message: 'Not found' });
		const lesson = await database('el_lessons').select('id', 'end_ms', 'start_ms', 'level', 'topic').where('id', a.lesson_id).first();
		const version = await versionOf(database, a.id);
		const maxS = Math.round(((version?.end ?? lesson.end_ms) - (version?.start ?? lesson.start_ms)) / 1000) * 3;
		const listened = Math.max(0, Math.min(maxS, Math.round(Number(req.body?.listened_s) || 0)));
		const answers = a.answers || {};
		const right = Object.values(answers).filter((x: any) => x?.right).length;
		const total = version ? questionsOfPlayback(version).length : a.total || Object.keys(answers).length;
		const missed = version
			? pinnedMissed(version, answers)
			: await missedOf(answers, a.lesson_id, reqLang(req));

		// A redo counts the minutes only: no XP, no Level move
		if (a.kind === 'redo' && !a.finished_at) {
			// Only the request that closes the attempt counts it (a double click sends several)
			const claimed = await database('el_attempts').where('id', a.id).whereNull('finished_at').update({ right_count: right, total, listened_s: listened, finished_at: database.fn.now(), move: 0 });
			if (claimed) {
				await recordPractice(database, userId, { attempts: total, noTime: true });
				await addStudySeconds(database, userId, listened);
			}
			const w = await weekSeconds(userId);
			return res.json({ success: true, data: { right, total, move: 0, level_before: null, level_after: null, xp: 0, week_s: w.s, next: [], redo: true, missed } });
		}
		const result = await database.transaction(async (trx: any) => {
			if (a.finished_at) return { move: a.move || 0, before: null, after: null, again: true, tested: false };
			// Claim it: a second request sent at the same time waits here, finds it finished and moves nothing
			const claimed = await trx('el_attempts').where('id', a.id).whereNull('finished_at').update({ right_count: right, total, listened_s: listened, finished_at: trx.fn.now() });
			if (!claimed) return { move: 0, before: null, after: null, again: true, tested: false };
			await levelRowOf(trx, userId);
			const row = await trx('el_levels').where('user_id', userId).forUpdate().first();
			// A tested learner has one Level, moved by the weekly test only; a lesson moves Extensive's own one before the test
			const tested = await testedLevelOf(trx, userId);
			const move = tested ? 0 : await moveAfter(trx, userId, row.level, { id: a.id, level: a.level, ratio: total ? right / total : 0 });
			const before = tested ?? row.level;
			const after = Math.min(9, Math.max(1, before + move));
			await trx('el_attempts').where('id', a.id).update({ move });
			// Each question answered is one place of "understanding": right or wrong (MEANING), at the lesson's level on the 1-9 scale
			const places = Object.values(answers).map((x: any) => ({ group: 'MEANING', family: 'M1' as string | null, value: (x?.right ? 1 : 0) as 0 | 1, itemLevel: Math.min(9, (version ? a.level : lesson.level) || 1), wpm: null, accent: 'us' }));
			if (places.length) await trx.transaction((t: any) => applyEvidence(t, userId, 'el', a.id, places)).catch(() => null); // a savepoint: a failure here never undoes the finish
			if (move) {
				const history = [...(row.history || []), { at: new Date().toISOString(), from: row.level, to: after, attempt: a.id }].slice(-50);
				await trx('el_levels').where('user_id', userId).update({ level: after, source: 'moved', history: JSON.stringify(history), date_updated: trx.fn.now() });
			}
			return { move, before, after, again: false, tested: !!tested };
		});

		let xp = 0;
		let gems = 0;
		/** The skills this lesson moved: "Nối âm 62% → 65%" on the result */
		let skills: any[] = [];
		if (!result.again) {
			// Level system: each question is a place of the shared index; a failure here never blocks finishing
			const rec = await recordAnswers(database, userId, Object.entries(answers).map(([id, x]: [string, any]) => ({ item: { source: 'el_question' as const, sourceId: id }, right: !!x?.right, assisted: !!a.subs_used })), { practice: true })
				.catch((e: any) => { logger?.error?.(`[level] el answers: ${e?.message}`); return null; });
			skills = await namedMoves(database, rec?.moves, reqLang(req)).catch(() => []);
			const first = !(await database('el_attempts').where({ user_id: userId, lesson_id: a.lesson_id }).whereNotNull('finished_at').whereNot('id', a.id).first());
			await addStudySeconds(database, userId, listened);
			const won = await recordPractice(database, userId, {
				attempts: total,
				noTime: true,
				xp: first
					? { reason: 'extensive', dedupe: `extensive:${a.lesson_id}`, lessonId: null }
					: { reason: 'extensive', dedupe: `extensive:${a.lesson_id}:${vnDay()}`, lessonId: null, amount: EL.xpAgain },
			});
			xp = won.xp;
			// Kim cương: the first finish of a lesson, by result and not by minutes (COIN.earn.extensive*)
			// ... and only when most of its questions were answered: finishing an untouched lesson pays nothing
			const worked = total > 0 && Object.keys(answers).length * 100 >= total * 80;
			if (first && worked) {
				const good = isGood(total ? right / total : 0);
				const base = await earnCoins(database, userId, { reason: 'extensive', amount: COIN.earn.extensive, dedupe: `extensive:${a.lesson_id}`, meta: { attempt_id: a.id } });
				const extra = good ? await earnCoins(database, userId, { reason: 'extensive', amount: COIN.earn.extensiveGood, dedupe: `extensive_good:${a.lesson_id}`, meta: { attempt_id: a.id } }) : { added: 0 };
				gems += base.added + extra.added;
			}
			if (result.move > 0) {
				const up = await earnCoins(database, userId, { reason: 'extensive', amount: COIN.earn.extensiveLevel, dedupe: `extensive_level:${result.after}:${a.id}`, meta: { attempt_id: a.id, level: result.after } });
				gems += up.added;
			}
		}

		// Next: a lesson at the new Level not heard yet, same topic first. Parts of the same video are not here: they come
		// with /after as the series
		const level = result.after ?? a.level;
		const { rows } = await database.raw(`SELECT * FROM (${cardSql(userId, reqLang(req))} AND l.id <> ? AND l.source_video_id <> (SELECT source_video_id FROM el_lessons WHERE id = ?) AND l.level BETWEEN ? AND ?) x
			ORDER BY x.done, abs(x.level - ?), (x.topic IS NOT DISTINCT FROM ?) DESC, random() LIMIT 3`, [a.lesson_id, a.lesson_id, level - 1, level + 1, level, lesson.topic]);
		const acc = await accessOf(database, userId, 'el', logger, rows.map((r: any) => r.id));
		const week = await weekSeconds(userId);
		return res.json({ success: true, data: { right, total, move: result.tested ? null : result.move, level_before: result.before, level_after: result.after, xp, gems, skills, week_s: week.s, next: rows.map((r: any) => card(r, acc)), missed } });
	}));

	router.post('/extensive/lessons/:key/unlock', wrap('unlock', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const l = await findLesson(String(req.params.key));
		if (!l || l.status !== 'published') return res.status(404).json({ success: false, message: 'Not found' });
		if (!(await accessOf(database, userId, 'el', logger, [l.id])).locked(l)) return res.status(409).json({ success: false, code: 'NOT_LOCKED' });
		try {
			const paid = await unlockContent(database, userId, 'el', l.id);
			return res.json({ success: true, data: { price: paid.price, wallet: await walletOf(database, userId, MAX_FREEZES) } });
		} catch (e) {
			if (e instanceof CoinError) return res.status(e.code === 'NOT_ENOUGH' ? 402 : 409).json({ success: false, code: e.code });
			throw e;
		}
	}));

	/** The dictionary's IPA of each term (word key -> IPA); a term the dictionary does not have is left out */
	const ipaOf = async (terms: string[]) => {
		const keys = [...new Set(terms.map((t) => wordKey(t)).filter((k): k is string => !!k))];
		const out = new Map<string, string>();
		if (!keys.length) return out;
		const rows = await database('wiktionary_en').select('w', database.raw("doc->>'ipa' AS ipa")).whereIn('w', keys);
		for (const r of rows) { const ipa = cleanIpa(r.ipa); if (ipa) out.set(r.w, ipa); }
		return out;
	};

	router.get('/extensive/lessons/:key/after', wrap('after', async (req, res) => {
		const userId = userOf(req);
		const l = await findLesson(String(req.params.key));
		const staff = isStaff(req.accountability);
		const attempt = l && req.query?.attempt_id ? await ownAttempt(req) : null;
		const version = attempt && attempt.lesson_id === l?.id ? await versionOf(database, attempt.id) : null;
		if (!l || (!version && (l.status !== 'published' && !(staff && req.query?.preview)))) return res.status(404).json({ success: false, message: 'Not found' });
		if (!version && (await accessOf(database, userId, 'el', logger, [l.id])).locked(l) && !req.accountability?.admin) return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Premium only' });
		const lang = langOf(req.query?.lang);
		const [vocab, notes, tr, saved] = await Promise.all([
			database('el_vocab').where('lesson_id', l.id).orderBy('n'),
			database('el_notes').where('lesson_id', l.id).orderBy('n'),
			trOf(l.id, lang),
			userId ? savedVocab(userId, l.id) : new Set<string>(),
		]);
		const ipaMap = await ipaOf(vocab.filter((v: any) => v.kind !== 'grammar').map((v: any) => v.term));
		// The whole video's lines once: the range, and the vocabulary examples cut from it
		const all = await linesOf(database, l.source_video_id, Math.min(l.start_ms, ...vocab.map((v: any) => v.at_start ?? l.start_ms)), Math.max(l.end_ms, ...vocab.map((v: any) => v.at_end ?? (v.at_start ?? 0) + 1)));
		const within = (from: number, to: number) => all.filter((c) => c.end > from && c.start < to);
		const range = within(l.start_ms, l.end_ms);
		// Each line's translation in the learner's language (video_line_translations; a stale one stays hidden)
		const subOf = version ? new Map() : await subsOfLines(database, range.map((c) => c.id), lang);
		const exploreList: string[] = (l.explore || []).map((t: string, i: number) => pick(tr, `explore:${i}`, t)).filter(Boolean);
		const series = await seriesOf(l, userId, lang, staff && !!req.query?.preview);
		return res.json({ success: true, data: {
			lang, series, summary: pick(tr, 'summary', l.summary), explore: exploreList,
			vocab: vocab.map((v: any) => {
				const eg = v.at_start != null ? within(v.at_start, v.at_end ?? v.at_start + 1) : [];
				return { id: v.id, term: v.term, forms: v.forms || [], kind: v.kind, ipa: ipaMap.get(wordKey(v.term) || '') ?? null, meaning: pick(tr, `vocab:${v.n}`, v.meaning),
					example: eg.map((c) => c.text).join(' ') || null, at: eg.length ? { start: Math.min(...eg.map((c) => c.start)), end: Math.max(...eg.map((c) => c.end)) } : null, saved: saved.has(v.id) };
			}).filter((v: any) => v.meaning),
			notes: notes.map((n: any) => ({ id: n.id, term: n.term, forms: n.forms || [], kind: n.kind, explain: pick(tr, `note:${n.n}`, n.explain), extra: pick(tr, `note_extra:${n.n}`, n.extra) })).filter((n: any) => n.explain),
			// The transcript with its translation; `tr` is null when this language has none yet
			lines: version?.lines ?? range.map(({ id, ...c }) => ({ ...c, tr: subOf.get(id)?.text ?? null })),
		} });
	}));

	/** "Report a problem" on the lesson on screen: POST /extensive/lessons/:key/issue { issue, comment? } */
	router.post('/extensive/lessons/:key/issue', wrap('issue', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Login first' });
		const l = await findLesson(String(req.params.key));
		if (!l) return res.status(404).json({ success: false, message: 'Lesson not found' });
		const issue = String(req.body?.issue || '');
		if (!QUESTION_ISSUES.includes(issue)) return res.status(422).json({ success: false, message: 'Invalid issue' });
		const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 2000) || null : null;
		// What the learner was given: read from the attempt's pinned version (own attempt of this lesson only), never from the client
		let delivery: Record<string, unknown> | null = null;
		const attempt = await ownAttempt(req);
		const version = attempt && attempt.lesson_id === l.id ? await versionOf(database, attempt.id) : null;
		if (attempt && version) {
			const qid = String(req.body?.question_id || '');
			const q = UUID_RE.test(qid) ? questionsOfPlayback(version).find((x) => x.id === qid) : null;
			delivery = { attempt_id: attempt.id, video_id: version.video_id, ...(q ? { question: { id: q.id, prompt: q.prompt, options: q.options, answer: q.key.answer, explain: q.key.explain } } : {}) };
		}
		await database('el_issues').insert({ lesson_id: l.id, user_id: userId, issue, comment, delivery: delivery ? JSON.stringify(delivery) : null });
		return res.json({ success: true });
	}));

	/** The lesson's words the learner has saved, by the meaning they have in this lesson */
	const savedVocab = async (userId: string, lessonId: string): Promise<Set<string>> => {
		const vocab: any[] = await database('el_vocab').where('lesson_id', lessonId).select('id', 'term', 'meaning');
		const { rows } = await database.raw(`SELECT v.id FROM unnest(?::uuid[], ?::text[], ?::text[]) AS v(id, word, meaning)
			JOIN user_words u ON u.user_id = ? AND u.word = v.word AND kept_sense(u.sense_id) IS NOT DISTINCT FROM user_word_sense(v.word, v.id, v.meaning)`,
		[vocab.map((v) => v.id), vocab.map((v) => wordKey(v.term) || ''), vocab.map((v) => v.meaning), userId]);
		return new Set(rows.map((r: any) => r.id));
	};

	router.post('/extensive/vocab/:id/save', wrap('save', async (req, res) => {
		const userId = userOf(req);
		const id = String(req.params.id);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		if (!UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad id' });
		// Saved into "Từ của tôi" (user_words, v1/wordsRoutes.ts), the one store every feature shares
		const v = await database('el_vocab as v').join('el_lessons as l', 'l.id', 'v.lesson_id').join('source_videos as sv', 'sv.id', 'l.source_video_id')
			.select('v.*', 'sv.youtube_video_id', 'l.source_video_id').where('v.id', id).first();
		const word = v ? wordKey(v.term) : null;
		if (!v || !word) return res.status(404).json({ success: false, message: 'Not found' });
		if (req.body?.saved === false) {
			// Only the meaning of this lesson: another meaning of the word keeps its card
			const [{ sense }] = (await database.raw('SELECT user_word_sense(?, ?, ?) AS sense', [word, v.id, v.meaning])).rows;
			await database('user_words').where({ user_id: userId, word }).whereRaw('kept_sense(sense_id) IS NOT DISTINCT FROM ?::uuid', [sense]).delete();
		}
		else {
			const eg = v.at_start != null ? await linesOf(database, v.source_video_id, v.at_start, v.at_end ?? v.at_start + 1) : [];
			const ipa = v.kind === 'grammar' ? null : (await ipaOf([v.term])).get(word) ?? null;
			await database('user_words').insert({
				user_id: userId, word, shown: v.term, forms: v.forms || [], meaning: v.meaning, ipa, source: 'extensive', source_id: v.id,
				video_id: v.youtube_video_id, start_ms: eg.length ? Math.min(...eg.map((c) => c.start)) : v.at_start, end_ms: eg.length ? Math.max(...eg.map((c) => c.end)) : v.at_end,
				example: eg.map((c) => c.text).join(' ') || null,
			}).onConflict().ignore();
		}
		return res.json({ success: true, data: null });
	}));

	router.post('/extensive/intro-seen', wrap('intro', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.json({ success: true, data: null });
		await levelRowOf(database, userId);
		await database('el_levels').where('user_id', userId).update({ intro_seen: true });
		return res.json({ success: true, data: null });
	}));
}
