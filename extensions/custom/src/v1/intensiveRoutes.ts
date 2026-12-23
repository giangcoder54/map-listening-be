/**
 * Intensive Listening for learners (lib/intensive.ts says how a sentence is checked and labelled).
 *
 *   GET  /intensive/home                        passages (paged; level, focus, status todo|done, premium free, sort fit|popular|level; fit, the default, is "For you": my topics and one in four from another topic, lib/recommend.ts, guests send ?topics=a,b), Review cards due, what the learner's misses say
 *   GET  /intensive/lessons/:key                one passage to play: the video, the gist question, the sentences' times (never their text)
 *   POST /intensive/lessons/:key/start          a signed-in learner gets an attempt (guests play without one),
 *                                               or the unfinished one with what was typed (resume); { fresh: true } starts over
 *   POST /intensive/lessons/:key/unlock         buy a premium passage with Kim cương (kept for good; lib/gems/contentUnlocks.ts)
 *   POST /intensive/lessons/:key/gist           { choice, round?: 1|2, attempt_id? } -> saved (never marked: the answer is on the result)
 *   POST /intensive/ladder                      { sentence_id, typed, used, done[], avoid[] } -> the narrowing ladder for a content key word still missed: a clear line with a blank ({ before, after }; none: clip null)
 *   POST /intensive/ladder/clear                { sentence_id, typed, done[], heard } -> heard (typed the missing word)
 *   POST /intensive/ladder/know                 { sentence_id, typed, done[], knows? } -> the word (no knows), or the learner's answer saved (known / new) with the meaning of a new word
 *   POST /intensive/ladder/skip                     closed without answering
 *   POST /intensive/lessons/:key/feedback | /diag-vote   the result card (rating 1-3, tags, comment) | a thumb on one diagnosis *   GET  /intensive/lessons/:key/gist-answer    the answer, why, the sentences that hold it, key words by sentence
 *   GET  /intensive/lessons/:key/vocab          the words, phrases and structures worth learning (il_vocab), asked for on the result
 *   POST /intensive/marks                       { attempt_id, sentence_id, marks: [{ idx, kind, guess? }] } -> the learner's labels on the result
 *   POST /intensive/check                       { sentence_id, typed, round 1|2, listens, reveal?, slow_typed?, attempt_id? } -> the words right and
 *                                               wrong, the sentence, its traps with the real sound; round 1 also gives a first label per miss.
 *                                               reveal: false (round 1) returns only the score, the marks and a hint (the sentence up to the
 *                                               first word missed, the rest as stars); retry: true = a try after a hint, not saved
 *                                               (POST /intensive/slow takes `hinted`: word indices the hints gave away, never "speed")
 *   POST /intensive/slow                        { sentence_id, typed, slow_typed, slow_from?, unknown[], heard?, attempt_id? } -> the final labels;
 *                                               `confirm` = misses to ask "misheard or misspelt?" about, `heard` the answers
 *                                               (a word right only after the 0.75x play is "speed";
 *                                               slow_from = the try that play followed, absent = never played slow). Review cards are made per missed spot on the result (reviewRoutes.ts /daily-review/spots)
 *   POST /intensive/explain                     { sentences: [{ sentence_id, typed }], lang } -> per sentence and missed word: the IPA of it and of what
 *                                               was typed (dictionary), and the AI's one-line reason (diff, why). One AI call for the whole
 *                                               attempt; cached per sentence in il_explain when the AI answered (lib/ilExplain.ts)
 *   GET  /intensive/word-clips?word=&not=       the word (or a phrase of up to six words) said in other videos (subtitle lines, one per channel), to hear it more
 *   POST /intensive/attempts/:id/finish         -> the passage's result, the labels, XP
 *   GET  /intensive/review                      Review cards due: the sentence's video and times, never its text
 *   POST /intensive/review/answer               { sentence_id, typed, listens, slow? } -> checked, next review in days
 *
 * Guests can play free passages; nothing is saved for them.
 */
import { coverOf } from '../lib/burnedSubs';
import { applyEvidence, intensiveAnswers, intensiveEvidence } from '../lib/evidence';
import { recordAnswers } from '../lib/level/ability';
import { namedMoves } from '../lib/level/levelQuestions';
import { clientIp, isLimited } from '../lib/rateLimit';
import { dueReviews } from '../lib/reviewDue';
import { plainTr, subsOfLines } from '../lib/lines';
import type { GistPoint } from '../lib/ilNotes';
import { selfStateOf } from './intensiveSelfRoutes';
import { bindIlVersion, ilVersionOf, type IlDeliveredContent } from '../lib/ilAttemptContent';
import { sameAs } from '../lib/ilParts';
import { IL, FUNCTION_WORDS, LABELS, diffWords, hintOf, isRight, labelMisses, likelyUnknown, withChunks, rankOf, sameWord, toConfirm, type Heard, sentenceLabel, tokens, type Label, type Trap, labelCounts } from '../lib/intensive';
import { ilGoes, sharedCards } from '../lib/lessonCards';
import { cleanIpa, meaningFor } from '../lib/meanings';
import { wordKey } from '../lib/dict';
import { thumbOf } from '../lib/extensive';
import { TOPIC_JOINS, interestOf, lessonTopicSql, rankAll, topicsParam, nearestLevelFirst } from '../lib/recommend';
import { EL, levelRowOf } from '../lib/extensive';
import { searchLessonIds, searchWords } from '../lib/lessonSearch';
import { UUID_RE } from '../lib/lessons';
import { accessOf, type Access } from '../lib/gems/contentUnlocks';
import { COIN, CoinError, earnCoins, unlockContent, walletOf } from '../lib/gems/coins';
import { isStaff } from '../lib/staff';
import { MAX_FREEZES, recordPractice, vnDay } from '../lib/gems/xp';
import { touchStudy } from '../lib/studyTime';
import { aiConfigured } from '../lib/ai';
import { QUESTION_ISSUES } from '../lib/issueDelivery';
import { bareKey, explainBatch, missWords, type BatchSentence, type ExplainItem } from '../lib/ilExplain';

const KEY_RE = /^[a-z0-9]{8}$/;
/** A passage's readable key, from its title (il_lessons.slug): you-cant-unboil-an-egg */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const clean = (v: unknown, max = 600) => String(v ?? '').slice(0, max);

/** A user id put straight into SQL text: only a real UUID, anything else cannot reach the query */
const sqlUuid = (id: string) => {
	if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Bad user id');
	return id;
};

export function registerIntensiveRoutes(router: any, context: any) {
	const { database, logger } = context;
	const wrap = (what: string, handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			return await handler(req, res);
		} catch (error: any) {
			logger?.error?.(`[intensive] ${what} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const userOf = (req: any) => (req.accountability?.user as string | undefined) || null;
	const staffPreview = (req: any) => isStaff(req.accountability) && !!req.query?.preview;

	const findLesson = (key: string, db = database) => {
		if (!UUID_RE.test(key) && !KEY_RE.test(key) && !(key.length <= 120 && SLUG_RE.test(key))) return null;
		return db('il_lessons as l').join('source_videos as sv', 'sv.id', 'l.source_video_id')
			.select('l.*', 'sv.youtube_video_id', 'sv.channel_name', 'sv.thumbnail_url', 'sv.has_burned_subs', 'sv.burned_subs_band')
			.where((q: any) => (UUID_RE.test(key) ? q.where('l.id', key) : q.where('l.short_id', key).orWhere('l.slug', key))).first();
	};
	/** A sentence with its lesson, when the learner may play it: published (or an editor's preview), and open to them.
	 *  A premium passage locked for them stays closed, unless they already have a go at it (opened while Premium) */
	const sentenceOf = async (id: string, req: any) => {
		if (!UUID_RE.test(id)) return null;
		const attempt = await ownAttempt(req);
		if (attempt) {
			const content = await ilVersionOf(database, attempt.id);
			if (content) {
				const line = content.sentences.find((sentence) => sentence.id === id);
				return line ? { ...line, pinned: true } : null;
			}
		}
		const s = await database('il_sentences_v as s').join('il_lessons as l', 'l.id', 's.lesson_id')
			.select('s.*', 'l.status', 'l.is_premium').where('s.id', id).first();
		if (!s) return null;
		if (s.status !== 'published' && !isStaff(req.accountability)) return null;
		if (!(await mayRead(req, s.lesson_id, s.is_premium))) return null;
		return s;
	};
	const mayRead = async (req: any, lessonId: string, premium: boolean) => {
		if (!premium || req.accountability?.admin || isStaff(req.accountability)) return true;
		const userId = userOf(req);
		if (!(await accessOf(database, userId, 'il', logger, [lessonId])).locked({ id: lessonId, is_premium: premium })) return true;
		return !!userId && !!(await database('il_attempts').where({ user_id: userId, lesson_id: lessonId }).first('id'));
	};
	const ownAttempt = async (req: any, lessonId?: string) => {
		const userId = userOf(req);
		const id = String(req.params?.id || req.body?.attempt_id || req.query?.attempt_id || '');
		if (!userId || !UUID_RE.test(id)) return null;
		const a = await database('il_attempts').where({ id, user_id: userId }).first();
		return a && (!lessonId || a.lesson_id === lessonId) ? a : null;
	};
	/** Learner text in another language (the base, Vietnamese, is in the base columns): il_translations, keys
	 *  title | intro | explore | gist_prompt | gist_o<i> | gist_explain | s<n>:t<j>:note | s<n>:t<j>:real. A sentence's translation is its
	 *  line's (video_line_translations), added to the map as s<n>:sub */
	const trOf = async (lessonId: string, lang: string, db = database) => {
		if (lang === 'vi-VN') return null;
		const [rows, subs] = await Promise.all([
			db('il_translations').select('key', 'text').where({ lesson_id: lessonId, lang }).whereRaw("key !~ '^s[0-9]+:sub$'"),
			db('il_sentences_v as s').join('video_line_translations as t', 't.line_id', 's.line_id')
				.select('s.n', 't.text').where({ 's.lesson_id': lessonId, 't.languages_code': lang }).whereRaw('t.source_hash = md5(s.text)'),
		]);
		return new Map<string, string>([...rows.map((r: any) => [r.key, r.text] as [string, string]), ...subs.map((r: any) => [`s${r.n}:sub`, plainTr(r.text)] as [string, string])]);
	};
	const pickOr = (tr: Map<string, string> | null, key: string, base: string | null) => tr?.get(key) ?? base;
	const b64 = (t: string | null) => (t ? Buffer.from(String(t), 'utf8').toString('base64') : undefined);
	/** A sentence's traps, with the note and the real-sound text in the learner's language where there is one */
	const trapsOf = (s: any, tr: Map<string, string> | null = null): Trap[] => (Array.isArray(s.traps) ? s.traps : []).map((t: Trap, j: number) => ({
		...t, note: pickOr(tr, `s${s.n}:t${j}:note`, t.note ?? null) ?? undefined, real: pickOr(tr, `s${s.n}:t${j}:real`, t.real ?? null) ?? undefined,
	}));

	/** The shared chunks (il_chunks, edited in the admin), as traps. Few rows, read at most once a minute */
	let chunkCache: { at: number; rows: Trap[] } | null = null;
	const chunksOf = async (): Promise<Trap[]> => {
		if (chunkCache && Date.now() - chunkCache.at < 60_000) return chunkCache.rows;
		const rows = await database('il_chunks').where('active', true).select('text', 'kind', 'real', 'note', 'skill');
		chunkCache = { at: Date.now(), rows: rows.map((r: any) => ({ text: r.text, kind: r.kind, real: r.real ?? undefined, note: r.note ?? undefined, skill: r.skill ?? undefined })) };
		return chunkCache.rows;
	};

	// What a learner's misses say: a label named only after enough misses over enough passages
	const mainOf = async (userId: string) => {
		const rows: any[] = await labelCounts(database, userId);
		const main = rows.find((r: any) => r.misses >= IL.mainMisses && r.lessons >= IL.mainLessons) || null;
		return { counts: rows as { label: Label; misses: number; lessons: number }[], main: main as { label: Label; misses: number; lessons: number } | null };
	};

	// The topic is the passage's own, else its video's (lib/recommend.ts lessonTopicSql)
	const CARD_SQL = `
		SELECT l.id, l.short_id, l.slug, COALESCE(tt.text, l.title) AS title, coalesce(l.level9, l.level * 3 - 1) AS level, %TOPIC% AS topic, COALESCE(tn.name, vt.name) AS topic_name, l.focus, l.is_premium, l.start_ms, l.end_ms,
			sv.youtube_video_id, sv.thumbnail_url, sv.channel_name,
			(SELECT count(*)::int FROM il_sentences_v s WHERE s.lesson_id = l.id) AS sentences,
			l.plays, l.starts
			%DONE%
		FROM il_lessons l
		JOIN source_videos sv ON sv.id = l.source_video_id
		${TOPIC_JOINS}
		LEFT JOIN video_topics vt ON vt.code = %TOPIC%
		LEFT JOIN video_topic_translations tn ON tn.code = %TOPIC% AND tn.lang = '%LANG%'
		LEFT JOIN il_translations tt ON tt.lesson_id = l.id AND tt.lang = '%LANG%' AND tt.key = 'title'
		WHERE l.status = 'published'`;
	/** The learner's language (?lang=xx-XX); the topic name falls back to the base (Vietnamese) one */
	const langOf = (req: any) => (/^[a-z]{2}-[A-Z]{2}$/.test(String(req.query?.lang ?? req.body?.lang ?? '')) ? String(req.query?.lang ?? req.body?.lang) : 'vi-VN');
	const cardSql = (userId: string | null, lang = 'vi-VN') => CARD_SQL.replace(/%TOPIC%/g, lessonTopicSql('l')).replace(/%LANG%/g, lang).replace('%DONE%', userId
		? `, EXISTS (SELECT 1 FROM il_attempts a WHERE a.lesson_id = l.id AND a.user_id = '${sqlUuid(userId)}' AND a.finished_at IS NOT NULL) AS done,
			(SELECT count(*)::int FROM il_results r JOIN il_attempts a ON a.id = r.attempt_id WHERE a.lesson_id = l.id AND a.user_id = '${sqlUuid(userId)}' AND a.finished_at IS NULL AND r.round = 1) AS open_done,
			EXISTS (SELECT 1 FROM il_attempts a WHERE a.lesson_id = l.id AND a.user_id = '${sqlUuid(userId)}' AND a.finished_at IS NULL) AS open`
		: ', false AS done, 0 AS open_done, false AS open');
	const card = (r: any, acc: Access) => ({
		id: r.id, short_id: r.short_id, slug: r.slug, title: r.title, level: r.level, topic: r.topic, topic_name: r.topic_name, focus: r.focus, sentences: r.sentences,
		seconds: Math.round((r.end_ms - r.start_ms) / 1000), thumbnail: thumbOf(r), channel: r.channel_name,
		is_premium: !!r.is_premium, locked: acc.locked(r), price: r.is_premium ? acc.price : null, done: !!r.done,
		// Started and not finished: how many sentences are typed, for the "in progress" badge
		in_progress: !r.done && !!r.open, done_n: !r.done && r.open ? Number(r.open_done) || 0 : null,
	});

	router.get('/intensive/home', wrap('home', async (req, res) => {
		const userId = userOf(req);
		const acc = await accessOf(database, userId, 'il', logger);
		const page = Math.max(1, Number(req.query?.page) || 1);
		const limit = Math.min(48, Math.max(1, Number(req.query?.limit) || 12));
		const params: any[] = [];
		let where = '';
		const level = Number(req.query?.level) || 0;
		if (level >= 1 && level <= 9) { where += ' AND coalesce(l.level9, l.level * 3 - 1) = ?'; params.push(level); }
		const focus = String(req.query?.focus || '');
		if (focus) { where += ' AND l.focus = ?'; params.push(focus); }
		if (String(req.query?.premium) === 'free') where += ' AND l.is_premium = false';
		const words = searchWords(req.query?.q);
		if (words.length) { where += ' AND l.id = ANY(?::uuid[])'; params.push(await searchLessonIds(database, 'il', langOf(req), words)); }
		// Done or not: only a signed-in learner has a "done"
		const status = userId ? String(req.query?.status || '') : '';
		const outer = status === 'todo' ? ' WHERE x.done = false AND x.open = false' : status === 'done' ? ' WHERE x.done = true' : status === 'doing' ? ' WHERE x.done = false AND x.open = true' : '';
		const sort = String(req.query?.sort || 'fit');
		const order = sort === 'level' ? 'x.level, x.title' : sort === 'popular' ? 'x.plays DESC, x.title' : 'x.done, x.level, x.title';
		let rows: any[];
		let total: number;
		if (sort === 'fit') {
			// "For you": the whole filtered list ranked, as far as the page asked for. The day's random draw goes row by row,
			// so the rows come in a fixed order. The cards are shared between visitors, the learner's goes laid over them
			// (lib/lessonCards.ts), and filtered here as the SQL of the other sorts filters them
			const picks = topicsParam(req.query?.topics);
			const interest = await interestOf(database, userId, picks);
			const lang = langOf(req);
			const [cards, goes] = await Promise.all([
				sharedCards(`il:${lang}`, async () => (await database.raw(`SELECT * FROM (${cardSql(null, lang)}) x ORDER BY x.id`)).rows, isStaff(req.accountability)),
				userId ? ilGoes(database, userId) : null,
			]);
			const found = words.length ? new Set(params[params.length - 1] as string[]) : null;
			const all = cards.filter((r: any) => (!(level >= 1 && level <= 9) || r.level === level) && (!focus || r.focus === focus)
				&& (String(req.query?.premium) !== 'free' || r.is_premium === false) && (!found || found.has(r.id)))
				.map((r: any) => ({ ...r, ...goes?.get(r.id) }))
				.filter((r: any) => (status === 'todo' ? !r.done && !r.open : status === 'done' ? r.done : status === 'doing' ? !r.done && r.open : true));
			// My Level first, then the nearest one (not tested: Extensive's own Level, 3 for a new learner)
			const myLevel = userId ? (await levelRowOf(database, userId)).level : EL.defaultLevel;
			const ranked = rankAll(all.map((r: any) => ({ ...card(r, acc), starts: r.starts, plays: r.plays })), interest, () => 1,
				`${userId || 'guest'}:${new Date().toISOString().slice(0, 10)}:${picks.join(',')}`);
			total = all.length;
			rows = nearestLevelFirst(ranked, myLevel).slice((page - 1) * limit, page * limit).map(({ starts, plays, ...c }: any) => c);
		} else {
			const res2 = await database.raw(`SELECT *, count(*) OVER()::int AS full_count FROM (${cardSql(userId, langOf(req))}${where}) x${outer}
				ORDER BY ${order} LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
			total = res2.rows[0]?.full_count || 0;
			rows = res2.rows.map((r: any) => card(r, acc));
		}
		const due = userId ? await dueReviews(database, userId) : 0;
		const mine = userId ? await mainOf(userId) : { counts: [], main: null };
		return res.json({ success: true, data: { items: rows, total, page, limit, due, signed_in: !!userId, ...mine } });
	}));

	const playbackOf = (content: IlDeliveredContent) => {
		const { video_id, start, end, burned_subs, gist, sentences } = content;
		const same = sameAs(sentences);
		return { video_id, start, end, burned_subs, gist: { prompt: gist.prompt, options: gist.options },
			sentences: sentences.map((row, i) => ({
				id: row.id, n: row.n, start: row.start_ms, end: row.end_ms, words: tokens(row.text).length, part: row.part,
				same_as: same[i], k: b64(row.text), sk: b64(row.sub),
			})),
		};
	};

	const captureContent = async (trx: any, lesson: any, lang: string): Promise<IlDeliveredContent> => {
		const [rows, tr] = await Promise.all([
			trx('il_sentences_v as s')
				.leftJoin('video_line_translations as t', function (this: any) {
					this.on('t.line_id', 's.line_id').andOnVal('t.languages_code', lang)
						.andOn(trx.raw('t.source_hash = md5(s.text)'));
				})
				.where('s.lesson_id', lesson.id).orderBy('s.n')
				.select('s.id', 's.lesson_id', 's.n', 's.text', 's.start_ms', 's.end_ms', 's.part', 's.traps', 's.key_words', 's.wpm', 's.accent', 't.text as localized_sub'),
			trOf(lesson.id, lang, trx),
		]);
		return {
			video_id: lesson.youtube_video_id, start: lesson.start_ms, end: lesson.end_ms, burned_subs: coverOf(lesson),
			gist: {
				prompt: pickOr(tr, 'gist_prompt', lesson.gist_prompt),
				options: (lesson.gist_options ?? []).map((text: string, i: number) => pickOr(tr, `gist_o${i}`, text)),
				answer: lesson.gist_answer, explain: pickOr(tr, 'gist_explain', lesson.gist_explain), sentences: lesson.gist_sentences ?? [],
			},
			...(lesson.self_review && lesson.gist_points?.length ? { points: (lesson.gist_points as GistPoint[]).map((p) => ({ ...p, text: pickOr(tr, `gp:${p.id}`, p.text) ?? p.text })) } : {}),
			lesson: { accent: lesson.accent ?? null, level9: lesson.level9 ?? null },
			sentences: rows.map(({ localized_sub, ...row }: any) => ({
				...row, traps: trapsOf(row, tr), sub: localized_sub ? plainTr(localized_sub) : null,
			})),
		};
	};

	router.get('/intensive/lessons/:key', wrap('lesson', async (req, res) => {
		const userId = userOf(req);
		const l = await findLesson(String(req.params.key));
		if (!l) return res.status(404).json({ success: false, message: 'Not found' });
		const active = userId ? await database('il_attempts').where({ user_id: userId, lesson_id: l.id })
			.whereNull('finished_at').orderBy('date_created', 'desc').first('id') : null;
		const content = active ? await ilVersionOf(database, active.id) : null;
		if (!content && l.status !== 'published' && !staffPreview(req)) return res.status(404).json({ success: false, message: 'Not found' });
		const acc = await accessOf(database, userId, 'il', logger, [l.id]);
		const locked = !content && acc.locked(l) && !req.accountability?.admin;
		const sentences = locked || content ? [] : await database('il_sentences_v').select('id', 'n', 'start_ms', 'end_ms', 'text', 'part', 'sub').where('lesson_id', l.id).orderBy('n');
		const same = sameAs(sentences);
		const open = !!content || (!!active && !!(await database('il_results').where('attempt_id', active.id).first('attempt_id')));
		const tr = await trOf(l.id, langOf(req));
		// The learner's last finished go: the page opens its result instead of a fresh start
		const last = userId ? await database('il_attempts').where({ user_id: userId, lesson_id: l.id }).whereNotNull('finished_at').orderBy('finished_at', 'desc').first('seq') : null;
		return res.json({ success: true, data: {
			last_result: last?.seq ?? null,
			open: !!open,
			// Notes and self-review instead of the gist question; needs a saved go, so guests keep the usual flow
			self_review: !!userId && (content ? !!content.points : !!l.self_review && !!l.gist_points?.length),
			id: l.id, short_id: l.short_id, slug: l.slug, title: pickOr(tr, 'title', l.title), level: l.level9 ?? l.level * 3 - 1, intro: pickOr(tr, 'intro', l.intro), focus: l.focus, channel: l.channel_name,
			// "Khám phá": what the video teaches, shown on the result (not to a learner the passage is locked for)
			explore: locked ? null : pickOr(tr, 'explore', l.explore ?? null),
			video_id: l.youtube_video_id, start: l.start_ms, end: l.end_ms, is_premium: !!l.is_premium, locked, price: l.is_premium ? acc.price : null, status: l.status,
				// Subtitles drawn into the picture: the page covers the video until the words are shown
				burned_subs: coverOf(l),
			gist: { prompt: pickOr(tr, 'gist_prompt', l.gist_prompt), options: (l.gist_options as string[]).map((o, i) => pickOr(tr, `gist_o${i}`, o)) },
			// same_as: the first sentence with the same words (a repeated line is typed once)
			// k: the sentence text, base64, so the page checks each try itself (lib/ilGrade.ts, no request per check);
			// base64 only keeps it off the screen. Only a learner the passage is open to gets it (locked = no sentences)
			// sk: its translation in the learner's language, encoded the same way, so the answer shows with no wait
			sentences: sentences.map((s: any, i: number) => ({ id: s.id, n: s.n, start: s.start_ms, end: s.end_ms, words: tokens(s.text).length, part: s.part, same_as: same[i], k: b64(s.text), sk: b64(pickOr(tr, `s${s.n}:sub`, s.sub ?? null)) })),
			...(content ? playbackOf(content) : {}),
		} });
	}));

	router.post('/intensive/lessons/:key/start', wrap('start', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.json({ success: true, data: { attempt_id: null } });
		const issued = await database.transaction(async (trx: any) => {
			const key = String(req.params.key);
			await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`il-start:${userId}`]);
			const l = await findLesson(key, trx);
			if (!l) return { status: 404 };
			const where = { user_id: userId, lesson_id: l.id };
			const a = req.body?.fresh ? null : await trx('il_attempts').where(where).whereNull('finished_at').orderBy('date_created', 'desc').first();
			if (a && await ilVersionOf(trx, a.id)) return { attempt: a, continuing: true };
			if (l.status !== 'published' && !staffPreview(req)) return { status: 404 };
			if ((await accessOf(trx, userId, 'il', logger, [l.id])).locked(l)) return { status: 403 };
			if (a && await trx('il_results').where('attempt_id', a.id).first('attempt_id')) return { attempt: a, continuing: true };
			const content = await captureContent(trx, l, langOf(req));
			await trx('il_attempts').where(where).whereNull('finished_at').delete();
			const prev = await trx('il_attempts').where(where).max('seq as m').first();
			const [attempt] = await trx('il_attempts').insert({ ...where, seq: Number(prev?.m || 0) + 1 }).returning(['id', 'seq', 'lesson_id']);
			await bindIlVersion(trx, attempt.id, content);
			return { attempt };
		});
		if (issued.status === 404) return res.status(404).json({ success: false, message: 'Not found' });
		if (issued.status === 403) return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Locked' });
		const a = issued.attempt;
		const content = await ilVersionOf(database, a.id);
		const prior = issued.continuing ? await rowsOf(a, langOf(req), content) : null;
		const resume = prior?.rows.some(Boolean) ? { ...prior, gist_first: a.gist_choice ?? null } : undefined;
		return res.json({ success: true, data: {
			attempt_id: a.id, seq: a.seq, resume, playback: content ? playbackOf(content) : undefined, self: await selfStateOf(database, a, content),
		} });
	}));

	router.post('/intensive/lessons/:key/unlock', wrap('unlock', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const l = await findLesson(String(req.params.key));
		if (!l || l.status !== 'published') return res.status(404).json({ success: false, message: 'Not found' });
		if (!(await accessOf(database, userId, 'il', logger, [l.id])).locked(l)) return res.status(409).json({ success: false, code: 'NOT_LOCKED' });
		try {
			const paid = await unlockContent(database, userId, 'il', l.id);
			return res.json({ success: true, data: { price: paid.price, wallet: await walletOf(database, userId, MAX_FREEZES) } });
		} catch (e) {
			if (e instanceof CoinError) return res.status(e.code === 'NOT_ENOUGH' ? 402 : 409).json({ success: false, code: e.code });
			throw e;
		}
	}));

	/** The gist answer is only saved here, never marked: round 1 is asked before the sentences, round 2 after them, and the
	 *  learner sees right or wrong only on the result (GET .../gist-answer), so the two answers can be compared. */
	router.post('/intensive/lessons/:key/gist', wrap('gist', async (req, res) => {
		const l = await findLesson(String(req.params.key));
		const choice = Number(req.body?.choice);
		if (!l || !Number.isInteger(choice)) return res.status(404).json({ success: false, message: 'Not found' });
		const second = Number(req.body?.round) === 2;
		const a = await ownAttempt(req, l.id);
		const content = a ? await ilVersionOf(database, a.id) : null;
		const right = choice === (content ? content.gist.answer : l.gist_answer);
		if (a && !a.finished_at) {
			await database('il_attempts').where('id', a.id).update(second ? { gist_choice2: choice, gist_right2: right } : { gist_choice: choice, gist_right: right });
			await touchStudy(database, a.user_id);
		}
		return res.json({ success: true, data: { saved: !!a } });
	}));

	/** The answer to the gist question, with the sentences that hold it and each sentence's key words (lower case, no
	 *  apostrophe) by sentence n: the page matches them with the words the learner missed. Asked for on the result only. */
	router.get('/intensive/lessons/:key/gist-answer', wrap('gist-answer', async (req, res) => {
		const l = await findLesson(String(req.params.key));
		const a = l ? await ownAttempt(req, l.id) : null;
		const pinned = a ? await ilVersionOf(database, a.id) : null;
		const content = a?.finished_at || staffPreview(req) ? pinned : null;
		if (content) {
			const { answer, explain, sentences } = content.gist;
			const keys = Object.fromEntries(content.sentences.filter((line) => line.key_words?.length).map((line) => [String(line.n), line.key_words]));
			return res.json({ success: true, data: { answer, explain, sentences, keys } });
		}
		// A pinned attempt's answer is available only after it is finished.
		if (pinned && !a.finished_at) return res.status(404).json({ success: false, message: 'Not found' });
		if (!l || (l.status !== 'published' && !staffPreview(req))) return res.status(404).json({ success: false, message: 'Not found' });
		if (!(await mayRead(req, l.id, !!l.is_premium))) return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Locked' });
		const tr = await trOf(l.id, langOf(req));
		const keys: Record<string, string[]> = {};
		for (const s of await database('il_sentences_v').select('n', 'key_words').where('lesson_id', l.id)) if (s.key_words?.length) keys[String(s.n)] = s.key_words;
		return res.json({ success: true, data: { answer: l.gist_answer, explain: pickOr(tr, 'gist_explain', l.gist_explain), sentences: l.gist_sentences || [], keys } });
	}));

	/** The passage's vocabulary, each item with the sentence it is heard in. It shows sentences' text, so the page asks for
	 *  it on the result only */
	router.get('/intensive/lessons/:key/vocab', wrap('vocab', async (req, res) => {
		const l = await findLesson(String(req.params.key));
		if (!l || (l.status !== 'published' && !staffPreview(req))) return res.status(404).json({ success: false, message: 'Not found' });
		if (!(await mayRead(req, l.id, !!l.is_premium))) return res.status(403).json({ success: false, code: 'PREMIUM', message: 'Locked' });
		const tr = await trOf(l.id, langOf(req));
		const items = await database('il_vocab as v').join('il_sentences_v as s', function (this: any) { this.on('s.lesson_id', 'v.lesson_id').andOn('s.n', 'v.sentence_n'); })
			.select('v.id', 'v.term', 'v.forms', 'v.kind', 'v.meaning', database.raw('user_word_sense(lower(v.term), s.id, v.meaning) AS sense_id'), 's.id as sentence_id', 's.n', 's.text', 's.start_ms', 's.end_ms')
			.where('v.lesson_id', l.id).orderBy('s.n').orderBy('v.date_created');
		// A single word also shows how it sounds
		const words = items.map((v: any) => wordKey(v.term)).filter((w: string | null): w is string => !!w && !w.includes(' '));
		const ipa = new Map<string, string | null>((words.length ? await database('wiktionary_en').select('w', 'doc').whereIn('w', words) : []).map((r: any) => [r.w, cleanIpa(r.doc?.ipa)]));
		return res.json({ success: true, data: items.map((v: any) => ({
			id: v.id, term: v.term, forms: v.forms || [], kind: v.kind, meaning: pickOr(tr, `vocab:${v.id}`, v.meaning), ipa: ipa.get(wordKey(v.term) || '') ?? null, sense_id: v.sense_id,
			sentence_id: v.sentence_id, n: v.n, example: v.text, start: v.start_ms, end: v.end_ms,
		})) });
	}));

	// ── The narrowing ladder (before the answer is shown) ─────────────────────────────
	// A CONTENT key word (il_sentences.key_words, not a small word like but / not / can't) still missed after the retry at
	// 0.75x: 1. hear a line of another video where it is said clearly and type the missing word (the line is shown with a
	// blank: heard = only fast speech hides it); 2. if not, the word is shown and the learner says whether they know it
	// (knows = knows it written, not by ear; not = a new word, with its meaning). Small key words skip the ladder (their cause is known: they are reduced in fast
	// speech). Stateless: each call sends the sentence, the last typed try, and `done` (words
	// already diagnosed in this passage, never asked twice).
	const LADDER_MAX = 2;
	const keyOf = (w: string) => w.toLowerCase().replace(/['’]/g, '');
	const wordsArg = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, 20).map((w) => keyOf(clean(w, 40))).filter(Boolean) : []);
	/** The missed key word to diagnose: the first missed content word of the sentence that was not asked before */
	const ladderWord = (s: any, typed: string, done: string[] = []): string | null => {
		const keys = new Set<string>(s.key_words || []);
		if (!keys.size) return null;
		return diffWords(s.text, typed).words.find((x) => (x.status === 'wrong' || x.status === 'missing') && keys.has(keyOf(x.w)) && !FUNCTION_WORDS.has(keyOf(x.w)) && !done.includes(keyOf(x.w)))?.w ?? null;
	};
	type Cloze = { video_id: string; start: number; end: number; before: string; after: string };
	/** The part of a word the line index can look up: its longest run of letters ("don't" -> "don"); the lines found are then
	 *  checked against the whole word */
	const indexWord = (word: string) => (word.toLowerCase().match(/[a-z]+/g) || []).sort((x, y) => y.length - x.length)[0] || '';
	/** A line of another video with the word in the middle (never the first or last word, so a cut cannot clip it), shown
	 *  as before / after the blank, said slowly. `avoid`: lines already tried ("video:start"). */
	const clozeClip = async (word: string, notVideo: string, avoid: string[] = []): Promise<Cloze | null> => {
		const w = word.toLowerCase().replace(/[^a-z']/g, '').replace(/'/g, "['’]");
		const q = indexWord(word);
		if (!w || !q) return null;
		const target = keyOf(word);
		const re = `\\m${w}\\M`;
		// A key word's lines are picked ahead (il_clip_picks, same rules as below: migration 2027-01-19); no line there =
		// no video says it well enough. Only a word not looked up yet is searched live.
		const known = await database('il_clip_words').where('word', target).first('word');
		// transcript_lines (migration 2026-11-27): the published hand-made lines, kept by trigger; the GIN index finds the word
		const { rows } = known ? await database.raw(`
			SELECT video_id, start_ms AS start, end_ms AS "end", text FROM il_clip_picks
			WHERE word = ? AND text ~* ? AND video_id <> ? ORDER BY random()`, [target, re, notVideo])
			: await database.raw(`
			SELECT video_id, start_ms AS start, end_ms AS "end", text FROM transcript_lines
			WHERE tsv @@ to_tsquery('simple', ?) AND text ~* ? AND video_id <> ? AND end_ms - start_ms BETWEEN 1200 AND 7000
			ORDER BY random() LIMIT 60`, [q, re, notVideo]);
		const spoils = new Set<string>(await database('source_videos').where('has_burned_subs', true).pluck('youtube_video_id'));
		for (const r of rows) {
			if (spoils.has(r.video_id)) continue;
			const text = String(r.text || '').replace(/\s+/g, ' ').trim();
			if (/[\[\]♪]/.test(text) || avoid.includes(`${r.video_id}:${r.start}`)) continue;
			const toks = text.split(' ');
			if (toks.length < 4 || toks.length > 14) continue;
			if (toks.length / ((r.end - r.start) / 1000) > 3.0) continue;
			const at = toks.map((t, i) => (keyOf(t.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '')) === target ? i : -1)).filter((i) => i >= 0);
			if (at.length !== 1 || at[0]! < 1 || at[0]! > toks.length - 2) continue;
			const i = at[0]!;
			return { video_id: r.video_id, start: Number(r.start), end: Number(r.end), before: toks.slice(0, i).join(' '), after: toks.slice(i + 1).join(' ') };
		}
		return null;
	};
	const baseLang = (req: any) => langOf(req).slice(0, 2).toLowerCase();
	/** The word's meaning in the learner's language (none: null) */
	const meaningOfWord = (word: string, req: any) => meaningFor(database, keyOf(word), baseLang(req));
	const saveLadder = async (a: any, sentenceId: string, word: string, outcome: string) => {
		if (!a || a.finished_at) return;
		await database('il_results').where({ attempt_id: a.id, sentence_id: sentenceId, round: 1 }).update({ ladder: JSON.stringify({ word: keyOf(word), outcome }) });
	};
	const lessonVideo = async (lessonId: string) =>
		(await database('il_lessons as l').join('source_videos as sv', 'sv.id', 'l.source_video_id').where('l.id', lessonId).first('sv.youtube_video_id'))?.youtube_video_id || '';
	router.post('/intensive/ladder', wrap('ladder', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		const done = wordsArg(req.body?.done);
		const used = Math.max(0, Math.min(9, Number(req.body?.used) || 0));
		// Two turns a passage; the last one is kept for a sentence that holds the gist (if the passage says which they are)
		const lesson = await database('il_lessons').where('id', s.lesson_id).first('gist_sentences');
		const gist: number[] = (lesson?.gist_sentences || []).map(Number);
		if (used >= LADDER_MAX || (used === LADDER_MAX - 1 && gist.length && !gist.includes(Number(s.n)))) return res.json({ success: true, data: { available: false } });
		const word = ladderWord(s, clean(req.body?.typed), done);
		if (!word) return res.json({ success: true, data: { available: false } });
		const clip = await clozeClip(word, await lessonVideo(s.lesson_id), Array.isArray(req.body?.avoid) ? req.body.avoid.slice(0, 20).map((x: unknown) => clean(x, 60)) : []);
		return res.json({ success: true, data: { available: true, clip } });
	}));
	router.post('/intensive/ladder/clear', wrap('ladder-clear', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		const word = ladderWord(s, clean(req.body?.typed), wordsArg(req.body?.done));
		if (!word) return res.json({ success: true, data: { heard: false, word: null } });
		const heard = !!sameWord(word, clean(req.body?.heard, 40));
		// Not heard: the word is shown and the learner says whether they know it (ladder/know)
		if (heard) await saveLadder(await ownAttempt(req, s.lesson_id), s.id, word, 'clear');
		return res.json({ success: true, data: { heard, word } });
	}));
	router.post('/intensive/ladder/know', wrap('ladder-know', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		const word = ladderWord(s, clean(req.body?.typed), wordsArg(req.body?.done));
		const knows = req.body?.knows;
		if (!word || typeof knows !== 'boolean') return res.json({ success: true, data: { word, meaning: null } });
		await saveLadder(await ownAttempt(req, s.lesson_id), s.id, word, knows ? 'known' : 'new');
		// The meaning only for a word they do not know
		const meaning = knows ? null : (await meaningOfWord(word, req))?.short || null;
		return res.json({ success: true, data: { word, meaning } });
	}));
	/** The learner closed the drawer without answering: kept as skipped (no diagnosis, nothing asked again) */
	router.post('/intensive/ladder/skip', wrap('ladder-skip', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		const word = ladderWord(s, clean(req.body?.typed), wordsArg(req.body?.done));
		if (word) await saveLadder(await ownAttempt(req, s.lesson_id), s.id, word, 'skipped');
		return res.json({ success: true });
	}));
	// ── Why a learner missed words: the AI's reason per missed word, cached by sentence + typed answer + language ──
	/** The AI is paid for: a few calls per learner (or address) per day in Vietnam time, IL_EXPLAIN_AI_PER_DAY (default 3).
	 *  One call covers a whole passage; a cached answer costs nothing and is never counted */
	const AI_PER_DAY = Math.max(0, Number(process.env.IL_EXPLAIN_AI_PER_DAY ?? 3) || 0);
	const explainAllowed = async (key: string) => !(await isLimited(database, 'il-explain', `${key}:${vnDay()}`, AI_PER_DAY, 86_400_000));
	/** { sentences: [{ sentence_id, typed (the first try) }], lang } -> { available, results: { <sentence_id>: [{ word, heard, ipa_word, ipa_heard, diff, why }] } }.
	 *  A whole attempt in one request: the sentences already explained for the same typed answer come from il_explain, and all the
	 *  others go to the AI together, in ONE call */
	/** The learner's label for each missed spot of a finished passage (the result's "Từ mới / Nghe sót / Nghe nhầm / Gõ sai").
	 *  `guess`: the label the page had picked for them (AI or rules), kept to measure how often the guess is right. */
	router.post('/intensive/marks', wrap('marks', async (req, res) => {
		const userId = userOf(req);
		const aid = String(req.body?.attempt_id || '');
		const sid = String(req.body?.sentence_id || '');
		if (!userId || !UUID_RE.test(aid) || !UUID_RE.test(sid)) return res.status(400).json({ success: false, message: 'Bad request' });
		const a = await database('il_attempts').where({ id: aid, user_id: userId }).first('id');
		if (!a) return res.status(404).json({ success: false, message: 'Not found' });
		const KINDS = ['new', 'blur', 'other', 'spell'];
		const marks = (Array.isArray(req.body?.marks) ? req.body.marks : []).slice(0, 40)
			.map((m: any) => ({ idx: (Array.isArray(m?.idx) ? m.idx : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n < 200).slice(0, 12), kind: String(m?.kind), ...(KINDS.includes(String(m?.guess)) ? { guess: String(m.guess) } : {}) }))
			.filter((m: any) => m.idx.length && KINDS.includes(m.kind));
		const n = await database('il_results').where({ attempt_id: aid, sentence_id: sid, round: 1 }).update({ marks: JSON.stringify(marks) });
		return res.json({ success: true, data: { saved: n > 0 } });
	}));

	router.post('/intensive/explain', wrap('explain', async (req, res) => {
		// rules: the label the page's check gave each missed word ({ word: label }); only known labels are kept
		const rulesOf = (v: any): Record<string, string> => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).slice(0, 40)
			.filter(([, l]) => typeof l === 'string' && (LABELS as readonly string[]).includes(l)).map(([w, l]) => [bareKey(w), l as string]));
		const list = (Array.isArray(req.body?.sentences) ? req.body.sentences : []).slice(0, 40)
			.map((x: any) => ({ id: String(x?.sentence_id || ''), typed: clean(x?.typed), rules: rulesOf(x?.rules) }))
			.filter((x: { id: string; typed: string }) => UUID_RE.test(x.id) && x.typed.trim());
		if (!list.length) return res.status(422).json({ success: false, message: 'Bad request' });
		const lang = langOf(req);
		const ids: string[] = [...new Set<string>(list.map((x: { id: string }) => x.id))];
		const staff = isStaff(req.accountability);
		const chunks = await chunksOf();
		const rows = new Map<string, any>((await database('il_sentences_v as s').join('il_lessons as l', 'l.id', 's.lesson_id')
			.select('s.id', 's.text', 's.traps', 's.lesson_id', 'l.status', 'l.is_premium').whereIn('s.id', ids)).filter((r: any) => r.status === 'published' || staff).map((r: any) => [r.id, r]));
		// Sentences of a passage locked for this learner are left out
		const open = new Map<string, boolean>();
		for (const r of [...rows.values()]) {
			if (!open.has(r.lesson_id)) open.set(r.lesson_id, await mayRead(req, r.lesson_id, !!r.is_premium));
			if (!open.get(r.lesson_id)) rows.delete(r.id);
		}
		const text = new Map<string, string>([...rows.values()].map((r: any) => [r.id, r.text]));
		const saved = new Map<string, ExplainItem[]>((await database('il_explain').whereIn('sentence_id', ids).where({ lang }))
			.map((r: any) => [`${r.sentence_id}|${r.typed_key}`, r.items]));
		const results: Record<string, ExplainItem[]> = {};
		const todo: (BatchSentence & { key: string })[] = [];
		for (const x of list) {
			const t = text.get(x.id);
			if (!t) continue;
			const words = missWords(t, x.typed, x.rules);
			if (!words.length) { results[x.id] = []; continue; }
			const key = tokens(x.typed).join(' ').slice(0, 600);
			const hit = saved.get(`${x.id}|${key}`);
			if (hit) results[x.id] = hit;
			else todo.push({ id: x.id, text: t, typed: x.typed, traps: withChunks(trapsOf(rows.get(x.id)), chunks), words, key });
		}
		if (todo.length) {
			// Without the AI (off, or this learner asked too often) the items still carry the IPA; they are not kept, so the AI is tried again
			// The AI is paid for: it stays off unless the server says so (IL_EXPLAIN_AI=on). Off, the items still carry the IPA, for free
			const useAi = process.env.IL_EXPLAIN_AI === 'on' && aiConfigured() && await explainAllowed(userOf(req) || clientIp(req));
			const done = await explainBatch(database, { sentences: todo, lang, useAi, logger });
			for (const s of todo) {
				const r = done.get(s.id)!;
				results[s.id] = r.items;
				if (r.ai) await database.raw(`INSERT INTO il_explain (sentence_id, typed_key, lang, items) VALUES (?, ?, ?, ?::jsonb) ON CONFLICT (sentence_id, lang, typed_key) DO NOTHING`, [s.id, s.key, lang, JSON.stringify(r.items)]);
			}
		}
		return res.json({ success: true, data: { available: true, results } });
	}));

	// ── Feedback on the flow: a card on the result, and a thumb on each diagnosis ──────────────
	const ANON_RE = /^[A-Za-z0-9-]{16,64}$/;
	const IL_TAGS = ['too_long', 'too_hard', 'too_easy', 'retry_annoying', 'diagnosis_wrong', 'wrong_answer'];
	const who = (req: any) => {
		const userId = userOf(req);
		const anon = String(req.body?.anonymous_id || '');
		return userId ? { user_id: userId, anonymous_id: null } : ANON_RE.test(anon) ? { user_id: null, anonymous_id: anon } : null;
	};
	router.post('/intensive/lessons/:key/feedback', wrap('feedback', async (req, res) => {
		const l = await findLesson(String(req.params.key));
		const w = who(req);
		const rating = Number(req.body?.rating);
		if (!l || !w || ![1, 2, 3].includes(rating)) return res.status(422).json({ success: false, message: 'Bad request' });
		const tags = (Array.isArray(req.body?.tags) ? req.body.tags : []).filter((t: unknown) => IL_TAGS.includes(String(t))).slice(0, 6);
		const comment = clean(req.body?.comment, 1000).trim() || null;
		const row = { lesson_id: l.id, ...w, rating, tags, comment, locale: clean(req.body?.locale, 10) || null };
		const target = w.user_id ? '(lesson_id, user_id) WHERE user_id IS NOT NULL' : '(lesson_id, anonymous_id) WHERE user_id IS NULL';
		await database.raw(`INSERT INTO il_feedback (lesson_id, user_id, anonymous_id, rating, tags, comment, locale) VALUES (?, ?, ?, ?, ?::text[], ?, ?)
			ON CONFLICT ${target} DO UPDATE SET rating = EXCLUDED.rating, tags = EXCLUDED.tags, comment = EXCLUDED.comment, locale = EXCLUDED.locale, date_created = now()`,
		[row.lesson_id, row.user_id, row.anonymous_id, rating, `{${tags.join(',')}}`, comment, row.locale]);
		return res.json({ success: true });
	}));
	/** A thumb on one diagnosis: { sentence (n), word, outcome, vote 1 | -1 } */
	router.post('/intensive/lessons/:key/diag-vote', wrap('diag-vote', async (req, res) => {
		const l = await findLesson(String(req.params.key));
		const w = who(req);
		const vote = Number(req.body?.vote);
		const n = Number(req.body?.sentence);
		const outcome = String(req.body?.outcome || '');
		const word = keyOf(clean(req.body?.word, 40));
		if (!l || !w || ![1, -1].includes(vote) || !Number.isInteger(n) || n < 1 || n > 99 || !word || !['clear', 'known', 'new', 'unclear'].includes(outcome)) return res.status(422).json({ success: false, message: 'Bad request' });
		const target = w.user_id ? '(lesson_id, user_id, sentence_n, word) WHERE user_id IS NOT NULL' : '(lesson_id, anonymous_id, sentence_n, word) WHERE user_id IS NULL';
		await database.raw(`INSERT INTO il_diag_votes (lesson_id, user_id, anonymous_id, sentence_n, word, outcome, vote) VALUES (?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT ${target} DO UPDATE SET vote = EXCLUDED.vote, outcome = EXCLUDED.outcome, date_created = now()`, [l.id, w.user_id, w.anonymous_id, n, word, outcome, vote]);
		return res.json({ success: true });
	}));

	/** A sentence's translation in the learner's language, else the base (il_sentences_v.sub); a stale one is not shown.
	 *  `s` is the row sentenceOf() read, so Vietnamese needs no second query */
	const subOfSentence = async (s: { sub: string | null; line_id: string | null }, lang: string): Promise<string | null> => {
		const other = lang !== 'vi-VN' ? (await subsOfLines(database, [s.line_id], lang)).get(s.line_id as string) : null;
		return other?.text ?? s.sub ?? null;
	};
	router.post('/intensive/check', wrap('check', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		const round = Number(req.body?.round) === 2 ? 2 : 1;
		const typed = clean(req.body?.typed);
		const listens = Math.max(1, Math.min(9, Math.round(Number(req.body?.listens) || 1)));
		const d = diffWords(s.text, typed);
		// All words right: nothing left to hold back, so the whole check goes out at once (no second request)
		const allRight = d.total > 0 && d.right === d.total;
		const scoreOnly = round === 1 && req.body?.reveal === false && !allRight;
		// A retry that only gets its score is neither saved nor shown labels: they are not worked out
		const bare = scoreOnly && !!req.body?.retry;
		const traps = bare ? [] : trapsOf(s, s.pinned ? null : await trOf(s.lesson_id, langOf(req)));
		const labels = round === 1 && !bare ? labelMisses(s.text, withChunks(traps, await chunksOf()), d.words, [], null, typed) : [];
		const slowTyped = clean(req.body?.slow_typed);
		const a = await ownAttempt(req, s.lesson_id);
		if (a && !a.finished_at) await touchStudy(database, a.user_id);
		// A retry after a hint is not saved: round 1 keeps the first try
		if (a && !a.finished_at && !req.body?.retry) {
			await database.raw(`INSERT INTO il_results (attempt_id, sentence_id, round, typed, words_total, words_right, listens, labels)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?::jsonb)
				ON CONFLICT (attempt_id, sentence_id, round) DO UPDATE SET typed = EXCLUDED.typed, words_total = EXCLUDED.words_total,
					words_right = EXCLUDED.words_right, listens = EXCLUDED.listens, labels = EXCLUDED.labels`,
			[a.id, s.id, round, typed, d.total, d.right, listens, JSON.stringify(labels)]);
		}
		// reveal: false holds the sentence back (the learner is about to try again blind at 0.75x): only the score goes out
		// (with marks on what was typed: which words are wrong and where words are missing, never which words they should be)
		if (scoreOnly) return res.json({ success: true, data: { right: d.right, total: d.total, ok: isRight(d), marks: d.marks, tail_gap: d.tailGap, hint: hintOf(s.text, d.words) } });
		const slow = slowTyped ? diffWords(s.text, slowTyped) : null;
		// with_slow { unknown?, heard?, slow_from? }: the final labels (POST /intensive/slow) in the same request, when words were missed
		const w = req.body?.with_slow;
		const slowResult = round === 1 && w && typeof w === 'object' && d.right < d.total
			? await slowOf(req, s, { ...w, typed: req.body?.typed, slow_typed: req.body?.slow_typed }, false) : undefined;
		return res.json({ success: true, data: {
			right: d.right, total: d.total, ok: isRight(d), words: d.words, marks: d.marks, tail_gap: d.tailGap, text: s.text, labels,
			sub: s.pinned ? s.sub : await subOfSentence(s, langOf(req)),
			traps: round === 1 ? traps : [],
			slow: slow ? { right: slow.right, total: slow.total, words: slow.words, marks: slow.marks, tail_gap: slow.tailGap } : null,
			...(slowResult ? { slow_result: slowResult } : {}),
		} });
	}));

	/** "Report a problem" on the sentence on screen: POST /intensive/lessons/:key/issue { issue, comment?, sentence?, typed? } */
	router.post('/intensive/lessons/:key/issue', wrap('issue', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Login first' });
		const lesson = await findLesson(String(req.params?.key || ''));
		if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });
		const issue = String(req.body?.issue || '');
		if (!QUESTION_ISSUES.includes(issue)) return res.status(422).json({ success: false, message: 'Invalid issue' });
		const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) || null : null);
		const n = Number(req.body?.sentence);
		const sentenceN = Number.isInteger(n) && n > 0 && n < 500 ? n : null;
		// What the learner was given: read from the attempt's pinned version, never from the client. A report that names
		// someone else's attempt (or another lesson's) is kept without it
		let delivery: Record<string, unknown> | null = null;
		const attempt = await ownAttempt(req, lesson.id);
		const pinned = attempt ? await ilVersionOf(database, attempt.id) : null;
		if (attempt && pinned) {
			const s = sentenceN ? pinned.sentences.find((x) => x.n === sentenceN) : null;
			delivery = {
				attempt_id: attempt.id, seq: attempt.seq, video_id: pinned.video_id,
				...(s ? { sentence: { id: s.id, n: s.n, text: s.text, start_ms: s.start_ms, end_ms: s.end_ms, sub: s.sub, key_words: s.key_words, ...(issue === 'wrong_explanation' ? { traps: s.traps } : {}) } } : {}),
				...(issue === 'wrong_answer' ? { gist: { prompt: pinned.gist.prompt, options: pinned.gist.options, answer: pinned.gist.answer } } : {}),
			};
		}
		await database('il_issues').insert({ lesson_id: lesson.id, sentence_n: sentenceN, user_id: userId, issue, comment: str(req.body?.comment, 2000), typed: str(req.body?.typed, 300), delivery: delivery ? JSON.stringify(delivery) : null });
		return res.json({ success: true });
	}));
	router.post('/intensive/slow', wrap('slow', async (req, res) => {
		const s = await sentenceOf(String(req.body?.sentence_id || ''), req);
		if (!s) return res.status(404).json({ success: false, message: 'Not found' });
		return res.json({ success: true, data: await slowOf(req, s, req.body || {}) });
	}));
	/** The final labels of a sentence (POST /intensive/slow, or /intensive/check with `with_slow`). `touch`: count study time
	 *  (the check that carries it has already counted it) */
	async function slowOf(req: any, s: any, b: any, touch = true) {
		const typed = clean(b?.typed);
		const slowTyped = clean(b?.slow_typed);
		const first = diffWords(s.text, typed);
		// Words the learner said are new, plus rare words they did not mark as anything else (they may not mark at all)
		const words40 = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, 40).map((w: unknown) => clean(w, 40)).filter(Boolean) : []);
		const bareOf = (w: string) => w.toLowerCase().replace(/['’]/g, '');
		const known = new Set(words40(b?.known).map(bareOf));
		const unknown: string[] = [...new Set([...words40(b?.unknown), ...likelyUnknown(first.words).filter((w) => !known.has(bareOf(w)))])];
		const slow = slowTyped ? diffWords(s.text, slowTyped) : null;
		// "speed" needs a real slow listen: `slow_from` is the try after which the sentence was first played at 0.75x. Without
		// it the retry says nothing about speed; a word already right in that try was heard before the slow play
		const slowFrom = typeof b?.slow_from === 'string' ? clean(b.slow_from) : null;
		const heardSlow = slowFrom === null ? null : slow?.words ?? null;
		const hinted: number[] = (Array.isArray(b?.hinted) ? b.hinted : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 0).slice(0, 80);
		if (slowFrom !== null) diffWords(s.text, slowFrom).words.forEach((w, i) => { if (w.status === 'ok' || w.status === 'typo') hinted.push(i); });
		// The learner's answers to "misheard or misspelt?": { word: 'spelling' | 'misheard' }
		const heard: Record<string, Heard> = {};
		for (const [w, h] of Object.entries(b?.heard && typeof b.heard === 'object' ? b.heard : {}).slice(0, 40)) {
			if (h === 'spelling' || h === 'misheard') heard[clean(w, 40).toLowerCase().replace(/['’]/g, '')] = h;
		}
		const traps = trapsOf(s, s.pinned ? null : await trOf(s.lesson_id, langOf(req)));
		const marked = withChunks(traps, await chunksOf());
		const confirm = toConfirm(labelMisses(s.text, marked, first.words, unknown, heardSlow, typed, hinted));
		const raw = labelMisses(s.text, marked, first.words, unknown, heardSlow, typed, hinted, heard);
		// The skill each miss points to: its name and how many lessons it has (only skills that are published)
		const slugs = [...new Set(raw.map((m) => m.skill).filter((x): x is string => !!x))];
		const skills: any[] = slugs.length ? (await database.raw(`
			SELECT k.slug, k.name, (SELECT count(*)::int FROM listening_lessons l WHERE l.skill_id = k.id AND l.status = 'published') AS lessons
			FROM listening_skills k WHERE k.status = 'published' AND k.slug = ANY(?)`, [slugs])).rows : [];
		// Words typed right that the learner marks as not really heard (a lucky guess): kept as misses of their own kind,
		// so they reach the result and Review; the score is not changed. kind: new | blur | other
		const GUESS: Record<string, Label> = { new: 'vocab', blur: 'sound', other: 'confusable' };
		for (const g of (Array.isArray(b?.guessed) ? b.guessed : []).slice(0, 40)) {
			const w = first.words[Number(g?.i)];
			const label = GUESS[String(g?.kind)];
			if (w && label && (w.status === 'ok' || w.status === 'typo') && !raw.some((m) => m.guessAt === Number(g.i))) raw.push({ word: w.w, label, guessAt: Number(g.i) });
		}
		const misses = raw.map(({ skill, ...m }) => ({ ...m, ...(skill && skills.find((k) => k.slug === skill) ? { skill: skills.find((k) => k.slug === skill) } : {}) }));
		const label = sentenceLabel(misses);
		const userId = userOf(req);
		const a = await ownAttempt(req, s.lesson_id);
		if (touch && a && !a.finished_at) await touchStudy(database, a.user_id);
		if (a && !a.finished_at) {
			// The learner's own marks (phrases and why), so a result opened again shows what they said
			const marks = (Array.isArray(b?.marks) ? b.marks : []).slice(0, 40)
				.map((m: any) => ({ idx: (Array.isArray(m?.idx) ? m.idx : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n < first.words.length).slice(0, 12), kind: String(m?.kind) }))
				.filter((m: any) => m.idx.length && ['new', 'blur', 'other', 'spell'].includes(m.kind));
			await database('il_results').where({ attempt_id: a.id, sentence_id: s.id, round: 1 })
				.update({ unknown: JSON.stringify(unknown), slow_typed: slowTyped || null, labels: JSON.stringify(misses), marks: JSON.stringify(marks) });
		}
		// The words worth asking "do you know it?" about: not linking / speed / weak / spelling misses (the word is known, only
		// its sound was lost), not function words, not the 2,000 commonest words of the library
		const ask = [...new Set(misses
			.filter((m) => !['linking', 'speed', 'weak', 'spelling'].includes(m.label))
			.map((m) => m.word)
			.filter((w) => !FUNCTION_WORDS.has(w.replace(/'/g, '')) && rankOf(w) > 2000))];
		return { misses, label, unknown, ask, confirm, slow_right: slow?.right ?? null, slow_total: slow?.total ?? null };
	}

	/** A word heard in other videos of the library (other speakers): up to 5 subtitle lines, one per channel */
	router.get('/intensive/word-clips', wrap('word-clips', async (req, res) => {
		const word = String(req.query?.word || '').toLowerCase().replace(/[‘’]/g, "'").trim();
		if (!/^[a-z][a-z']*( [a-z][a-z']*){0,5}$/.test(word) || word.length < 2 || word.length > 60) return res.status(400).json({ success: false, message: 'Bad word' });
		const not = String(req.query?.not || '');
		const phrase = word.includes(' ');
		// A common word: drawn from the lines picked ahead (word_clip_picks), not sorted out of tens of thousands
		const picked = await database.raw(`
			SELECT video_id, channel, start_ms AS start, end_ms AS "end", text FROM word_clip_picks
			WHERE word = ? AND video_id <> ? ORDER BY random() LIMIT 5`, [word, not]);
		if (picked.rows.length) return res.json({ success: true, data: { word, items: picked.rows } });
		const re = `\\m${word.replace(/'/g, "['’]")}\\M`;
		// An Intensive key word: its lines picked ahead, one per channel
		const key = await database.raw(`
			SELECT * FROM (
				SELECT DISTINCT ON (channel) video_id, channel, start_ms AS start, end_ms AS "end", text FROM il_clip_picks
				WHERE word = ? AND text ~* ? AND video_id <> ? ORDER BY channel, random()
			) x ORDER BY random() LIMIT 5`, [keyOf(word), re, not]);
		if (key.rows.length) return res.json({ success: true, data: { word, items: key.rows } });
		const { rows } = await database.raw(`
			SELECT * FROM (
				SELECT DISTINCT ON (sv.channel_name) tl.video_id, sv.channel_name AS channel, tl.start_ms AS start, tl.end_ms AS "end", tl.text
				FROM transcript_lines tl JOIN source_videos sv ON sv.youtube_video_id = tl.video_id
				WHERE tl.tsv @@ ${phrase ? 'phraseto_tsquery' : 'to_tsquery'}('simple', ?) AND tl.text ~* ? AND tl.video_id <> ?
					AND tl.end_ms - tl.start_ms BETWEEN 800 AND 9000
				ORDER BY sv.channel_name, length(tl.text)
			) x ORDER BY random() LIMIT 5`, [phrase ? word : indexWord(word), re, not]);
		return res.json({ success: true, data: { word, items: rows } });
	}));

	router.post('/intensive/attempts/:id/finish', wrap('finish', async (req, res) => {
		const userId = userOf(req);
		const a = await ownAttempt(req);
		if (!userId || !a) return res.status(404).json({ success: false, message: 'Not found' });
		const content = await ilVersionOf(database, a.id);
		// Self-review: finishing opens the points, so both notes come first
		if (content?.points && !(await database('il_notes').where({ attempt_id: a.id, round: 2 }).first('round'))) return res.status(409).json({ success: false, message: 'Notes missing' });
		const rows = content
			? await database('il_results').where('attempt_id', a.id).select('sentence_id', 'round', 'words_right', 'words_total', 'labels')
			: await database('il_results as r').join('il_sentences_v as s', 's.id', 'r.sentence_id')
				.select('s.n', 'r.round', 'r.words_right', 'r.words_total', 'r.labels').where('r.attempt_id', a.id).orderBy('s.n');
		if (content) {
			const positions = new Map(content.sentences.map((line) => [line.id, line.n]));
			for (const row of rows) row.n = positions.get(row.sentence_id);
			rows.sort((left: any, right: any) => (left.n ?? 0) - (right.n ?? 0));
		}
		const sentences = new Map<number, { n: number; total: number; r1: number | null; r2: number | null }>();
		const labels: Record<string, number> = {};
		for (const r of rows) {
			if (r.n == null) continue;
			const e = sentences.get(r.n) || { n: r.n, total: r.words_total, r1: null, r2: null };
			if (r.round === 1) {
				e.r1 = r.words_right; e.total = r.words_total;
				for (const m of r.labels || []) labels[m.label] = (labels[m.label] || 0) + 1;
			} else e.r2 = r.words_right;
			sentences.set(r.n, e);
		}
		let xp = 0;
		let gems = 0;
		let firstTime = false;
		/** The skills this passage moved: "Nối âm 62% → 65%" on the result */
		let skills: any[] = [];
		// Only the request that closes the attempt counts it (a double click sends several)
		if (!a.finished_at && (await database('il_attempts').where('id', a.id).whereNull('finished_at').update({ finished_at: database.fn.now() }))) {
			const first = !(await database('il_attempts').where({ user_id: userId, lesson_id: a.lesson_id }).whereNotNull('finished_at').whereNot('id', a.id).first());
			firstTime = first;
			// What the passage showed about this learner's ear (profile_evidence); a failure here never blocks finishing
			try { await applyEvidence(database, userId, 'il', a.id, await intensiveEvidence(database, a.id, a.lesson_id)); } catch (e: any) { logger?.error?.(`[diag] il evidence: ${e?.message}`); }
			try { skills = await namedMoves(database, (await recordAnswers(database, userId, await intensiveAnswers(database, a.id, a.lesson_id), { practice: true })).moves, langOf(req)); } catch (e: any) { logger?.error?.(`[level] il answers: ${e?.message}`); }
			const won = await recordPractice(database, userId, {
				attempts: sentences.size,
				xp: first
					? { reason: 'intensive', dedupe: `intensive:${a.lesson_id}`, lessonId: null }
					: { reason: 'intensive', dedupe: `intensive:${a.lesson_id}:${vnDay()}`, lessonId: null, amount: IL.xpAgain },
			});
			xp = won.xp;
			// Kim cương: the first finish of a passage (COIN.earn.intensive), more when most sentences were heard at the first check
			// Paid only when most of the passage's sentences were checked: finishing an untouched passage pays nothing
			const inLesson = content?.sentences.length ?? (Number((await database('il_sentences_v').where('lesson_id', a.lesson_id).count('* as n').first())?.n) || 0);
			if (first && inLesson > 0 && sentences.size * 100 >= inLesson * 80) {
				const list = [...sentences.values()];
				const heard = list.filter((s) => s.r1 != null && s.total > 0 && s.r1 / s.total >= IL.rightRatio).length;
				const good = list.length > 0 && heard * 100 >= list.length * 80;
				const base = await earnCoins(database, userId, { reason: 'intensive', amount: COIN.earn.intensive, dedupe: `intensive:${a.lesson_id}`, meta: { attempt_id: a.id } });
				const extra = good ? await earnCoins(database, userId, { reason: 'intensive', amount: COIN.earn.intensiveGood, dedupe: `intensive_good:${a.lesson_id}`, meta: { attempt_id: a.id } }) : { added: 0 };
				gems = base.added + extra.added;
			}
		}
		// Each sentence's translation (the line's, video_line_translations): a missing or stale one in the learner's language
		// falls back to the base
		const subs: Record<string, string> = {};
		const subtitleRows = content?.sentences ?? await database('il_sentences_v').select('n', 'sub').where('lesson_id', a.lesson_id);
		for (const s of subtitleRows) if (s.sub) subs[String(s.n)] = s.sub;
		const tr = content ? null : await trOf(a.lesson_id, langOf(req));
		if (tr) for (const [k, v] of tr) if (/^s\d+:sub$/.test(k)) subs[k.slice(1, -4)] = v;
		return res.json({ success: true, data: { gist_right: a.gist_right, gist: { first: a.gist_choice ?? null, second: a.gist_choice2 ?? null }, sentences: [...sentences.values()], labels, xp, gems, skills, first: firstTime, subs, ...(await mainOf(userId)) } });
	}));

	/** A finished go opened again (the result page, /listening-lab/intensive/<key>?result=<id>): each sentence as the
	 *  result screen had it (what was typed, the check, the labels, the learner's marks), the time spent, the translations */
	const rowsOf = async (a: any, lang: string, content: IlDeliveredContent | null) => {
		const tr = content ? null : await trOf(a.lesson_id, lang);
		const sentences = content?.sentences ?? await database('il_sentences_v').where('lesson_id', a.lesson_id).orderBy('n');
		const results = await database('il_results').where({ attempt_id: a.id, round: 1 });
		const byId = new Map(results.map((r: any) => [r.sentence_id, r]));
		const subs: Record<string, string> = {};
		const rows = sentences.map((s: any) => {
			const r: any = byId.get(s.id);
			const sub = pickOr(tr, `s${s.n}:sub`, s.sub ?? null);
			if (sub) subs[String(s.n)] = sub;
			if (!r) return null;
			// Checked against the sentence as it was when typed (answer_text), not one edited since
			const answer: string = content ? s.text : r.answer_text || s.text;
			const d = diffWords(answer, r.typed);
			const slow = r.slow_typed ? diffWords(answer, r.slow_typed) : null;
			const traps = trapsOf(s, tr).filter((t: Trap) => answer.toLowerCase().includes(String(t.text || '').toLowerCase()));
			// Labels saved by /slow carry the skill as an object; the first check's ones only as a slug (dropped)
			const misses = (r.labels || []).map((m: any) => (m && typeof m.skill === 'string' ? (({ skill, ...x }: any) => x)(m) : m));
			return {
				typed: r.typed, slow_typed: r.slow_typed || '', listens: r.listens, marks: r.marks || [], ladder: r.ladder || null,
				check: { right: d.right, total: d.total, ok: isRight(d), words: d.words, marks: d.marks, tail_gap: d.tailGap, text: answer, labels: misses, sub, traps,
					slow: slow ? { right: slow.right, total: slow.total, words: slow.words, marks: slow.marks, tail_gap: slow.tailGap } : null },
				slow: d.right < d.total || misses.length ? { misses, label: sentenceLabel(misses), unknown: r.unknown || [], ask: [], confirm: [], slow_right: slow?.right ?? null, slow_total: slow?.total ?? null } : null,
			};
		});
		return { rows, subs };
	};
	const attemptResult = async (req: any, res: any, a: any) => {
		const userId = userOf(req);
		if (!userId || !a || !a.finished_at) return res.status(404).json({ success: false, message: 'Not found' });
		const content = await ilVersionOf(database, a.id);
		const { rows, subs } = await rowsOf(a, langOf(req), content);
		const span = Math.max(1, Math.round((new Date(a.finished_at).getTime() - new Date(a.date_created).getTime()) / 60000));
		// A whole video may be done over several days: never more than two minutes a sentence typed
		const minutes = Math.min(span, Math.max(1, rows.filter(Boolean).length * 2));
		return res.json({ success: true, data: { id: a.id, seq: a.seq, lesson_id: a.lesson_id, finished_at: a.finished_at, minutes, playback: content ? playbackOf(content) : undefined, self: await selfStateOf(database, a, content), gist_right: a.gist_right, gist: { first: a.gist_choice ?? null, second: a.gist_choice2 ?? null }, rows, subs, ...(await mainOf(userId!)) } });
	};
	router.get('/intensive/attempts/:id', wrap('attempt', async (req, res) => attemptResult(req, res, await ownAttempt(req))));
	/** The same by the learner's go number at the passage: /intensive/lessons/you-cant-unboil-an-egg/results/3 */
	router.get('/intensive/lessons/:key/results/:seq', wrap('result', async (req, res) => {
		const userId = userOf(req);
		const l = userId ? await findLesson(String(req.params.key)) : null;
		const seq = Number(req.params.seq);
		if (!l || !Number.isInteger(seq) || seq < 1) return res.status(404).json({ success: false, message: 'Not found' });
		return attemptResult(req, res, await database('il_attempts').where({ user_id: userId, lesson_id: l.id, seq }).first());
	}));
}
