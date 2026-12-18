/**
 * Runs and Xu (lib/runs.ts, lib/review.ts, lib/gems/coins.ts, database/migrations/2026-11-02_rule_flow.sql).
 *
 *   POST /listening-lab/lessons/:key/runs     start or resume a lesson   body: { anonymous_id?, restart? }
 *   POST /listening-lab/lessons/:key/test     skip-ahead test of one lesson (signed in)
 *   POST /listening-lab/skills/:slug/test     the rule's test: skip it (Premium), or its final test
 *                                             once every lesson is done. One go a day, then Xu.
 *                                             body: { pay? }
 *   GET  /listening-lab/review                forms due for review, what is left today
 *   POST /listening-lab/review/runs           start or resume a review
 *   GET  /listening-lab/runs/:id              a run as the page plays it
 *   POST /listening-lab/runs/:id/answer       answer the current item: the server checks it
 *                                             body: { position, answer, listens, slow, hint, time_ms, anonymous_id? }
 *   POST /listening-lab/runs/:id/finish       every item answered: progress, review cards, XP and Xu
 *   GET  /listening-lab/wallet                Xu, freezes, unlocks left this week, prices
 *   POST /listening-lab/lessons/:key/unlock   buy a locked lesson with Xu (kept for good)
 *   POST /listening-lab/wallet/freeze         buy a streak freeze with Xu
 *
 * Tests and reviews are drawn for each learner and each go from the pools the team wrote:
 * different items, the same rules (lib/runs.ts drawTest, drawReview). Guests play lessons
 * only (learner key a:<anonymous_id>); tests and reviews keep progress, so they need an account.
 */
import { UUID_RE, answerOf, type LessonGraph, type LessonRow } from '../lib/lessons';
import {
	MAX_LISTENS, choicesFor, focusFits, triesFor, maskForAsk, practiceOf, targetOf,
	tilesFor, type PoolClip, type RunItem,
} from '../lib/runs';
import { COIN, CoinError } from '../lib/gems/coins';
import { mixUps } from '../lib/mixups';
import { loadChallenges, type ChallengeRow } from '../lib/gems/challenges';
import { bankWrong } from '../lib/bank';
import { STAR_MODES, STAR_PHASES, starStakes, starsUsed } from '../lib/gems/stars';
import { clipOut, readClips, wrongOf } from './lessonRoutes';
import { applyBankChannelVersion, matchingBankRevision, type BankChannelVersion } from '../lib/bankQuestionRevision';

export const ANON_ID_RE = /^[A-Za-z0-9-]{16,64}$/;
export const badKey = (key: string) => !key || key.length > 64;
export type Mode = 'learn' | 'lesson_test' | 'skill_test' | 'review' | 'challenge' | 'bank';

export function learnerOf(req: any) {
	const userId: string | null = req.accountability?.user ?? null;
	const raw = req.body?.anonymous_id ?? req.query?.anonymous_id;
	const anonymousId = typeof raw === 'string' && ANON_ID_RE.test(raw) ? raw : null;
	const key = userId ? `u:${userId}` : anonymousId ? `a:${anonymousId}` : null;
	return { userId, anonymousId, key };
}

/** A lesson's clips as drawing sees them, and the payload the page plays */
export async function poolOf(database: any, g: LessonGraph, lesson: LessonRow, answerMode?: 'per_clip' | 'one_answer', fallbackWrong: (target: string) => string[] = mixUps, bankVersion?: BankChannelVersion) {
	// A challenge round is not on the path (not in the graph): its group's answer mode is passed in
	const rows = await readClips(database, [lesson.id]);
	return poolFromRows(rows.map((row: any) => row.id === bankVersion?.clip_id ? applyBankChannelVersion(row, bankVersion) : row),
		lesson, answerMode ?? g.groupOf(lesson).answer_mode, fallbackWrong);
}

function poolFromRows(rows: any[], lesson: LessonRow, answerMode: 'per_clip' | 'one_answer', fallbackWrong: (target: string) => string[]) {
	const byId = new Map<string, { row: any; clip: PoolClip }>();
	rows.forEach((r: any) => {
		const answer = answerOf(r, lesson.text, answerMode);
		const focus = String(r.focus_text || '').trim() || null;
		// The clip's own wrong answers, else ones made from the words heard one for another
		const own = wrongOf(r);
		const wrong = own.length ? own : fallbackWrong(targetOf({ answer, focus }));
		byId.set(r.id, {
			row: r,
			clip: {
				id: r.id, role: r.role, answer, focus,
				difficulty: r.difficulty ?? null,
				forced: r.answer_format || null,
				hasChoices: wrong.length > 0,
				wrong,
			},
		});
	});
	const payload = (item: RunItem, index: number) => {
		const hit = byId.get(item.clip_id);
		if (!hit) return null;
		const { row, clip } = hit;
		const base = clipOut(row, lesson.text, answerMode, true);
		// A step the team wrote brings its own wrong choices / tiles; else the clip's
		const wrong = item.wrong?.length ? item.wrong : clip.wrong || [];
		const choices = item.format === 'choice' ? choicesFor(clip, wrong) : null;
		// A choice with nothing to choose from (a run drawn when choices were borrowed from other
		// clips, or wrong choices removed since): typed instead. The check asks for the same words.
		const format = item.format === 'choice' && !choices ? (focusFits(clip) ? 'gap' : 'type') : item.format;
		// Until it is answered the page gets the words to type or pick masked, and no explanation (lib/runs.ts maskForAsk)
		const shown = {
			...base,
			format,
			choices,
			tiles: format === 'bank' ? tilesFor(clip, wrong) : null,
			focus: clip.focus,
		};
		// A listening question: nothing said is shown before the answer, only the question and the choices
		const hidden = row.questions
			? { ...shown, answer: null, focus: null, transcript: null, cues: null, lines: null }
			: maskForAsk(shown, format);
		const asked = item.result ? shown : { ...hidden, translations: null, sounds_like: null, media: null };
		return {
			index,
			phase: item.phase,
			format,
			result: item.result || null,
			tries: item.tries || 0,
			clip: asked,
			questions: (row.questions || null) as Record<string, string> | null,
			// Ngôi sao: what the question is worth, and whether it can take a star now (lib/gems/stars.ts)
			// A star only on the clips the team marked (listening_clips.star_on); value = won when right, lose = lost when wrong
			...(() => { const s = starStakes(row, format); return { value: s.win, lose: s.lose }; })(),
			star_ok: !!row.star_on && STAR_PHASES.includes(item.phase) && !item.result && !((Number(item.tries) || 0) > 0),
		};
	};
	return { lesson, byId, clips: [...byId.values()].map((x) => x.clip), payload };
}
export type Pool = Awaited<ReturnType<typeof poolOf>>;

export async function bankPoolOf(db: any, lessonId: string, clipId: string) {
	const found = await challengeLessonOf(db, lessonId);
	if (!found) return null;
	const version = await db('bank_question_channel_heads as h')
		.join('bank_question_revisions as v', function (this: any) {
			this.on('h.clip_id', '=', 'v.clip_id').andOn('h.revision', '=', 'v.revision');
		}).where({ 'h.clip_id': clipId, 'h.channel': 'bank' }).first('h.clip_id', 'h.revision', 'v.content');
	const pool = await poolOf(db, null as any, found.lesson, found.answerMode, bankWrong, version);
	const hit = pool.byId.get(clipId);
	if (!hit) return null;
	const saved = version ?? (hit.row.questions ? await db('bank_question_revisions').where('clip_id', clipId).orderBy('revision', 'desc').first('revision', 'content') : null);
	return { pool, hit, answerMode: found.answerMode, revision: matchingBankRevision(hit.row, saved) };
}

export function bankIssueQuestion(pool: Pool, item: RunItem, lang: string) {
	const hit = pool.byId.get(item.clip_id);
	const shown = pool.payload(item, 0);
	if (!hit || !shown) return null;
	const questions = shown.questions ?? {};
	const questionLang = [lang, 'vi-VN', ...Object.keys(questions)].find((key) => questions[key]) ?? lang;
	const answer = shown.format === 'type' ? hit.clip.answer : targetOf(hit.clip);
	return {
		question: questions[questionLang] ?? '', lang: questionLang, answer,
		options: (shown.clip.choices ?? []).map((text, i) => ({ id: `o${i}`, text })),
		row: hit.row,
	};
}

/**
 * What an answered item shows that the page did not have while it was asked (lib/runs.ts
 * maskForAsk): the full answer and transcript, the subtitle lines, the explanations. Sent with
 * the answer, so reading the run before answering never gives them away.
 */
export async function revealedClip(database: any, clipId: string, lessonId: string, lessonText: string, answerMode: any, snapshot?: RunItem['bank_snapshot']) {
	const row = snapshot?.row ?? (await readClips(database, [lessonId])).find((r: any) => r.id === clipId);
	if (!row) return null;
	const c = clipOut(row, snapshot?.lesson.text ?? lessonText, snapshot?.answer_mode ?? answerMode, true) as any;
	return { answer: c.answer, transcript: c.transcript, cues: c.cues, lines: c.lines, translations: c.translations, sounds_like: c.sounds_like, media: c.media };
}

/** Pools of several lessons (tests of a rule, reviews), loaded once each */
export async function poolsOf(database: any, g: LessonGraph, lessonIds: string[]) {
	const out = new Map<string, Pool>();
	for (const id of new Set(lessonIds)) {
		const lesson = g.lessonById.get(id);
		if (lesson) out.set(id, await poolOf(database, g, lesson));
	}
	return out;
}

/**
 * A clip to hear next to the one just answered, from the same lesson: after a trap, the rule
 * itself (the core clip first); after a missed item, one of the lesson's traps. Hearing the two
 * one after the other shows the difference better than any words. null when there is none,
 * and never a clip the run still has to ask (`upcoming`).
 */
export async function contrastOf(database: any, clipRow: any, trap: boolean, upcoming: string[] = []) {
	const row = await database('listening_clips as c')
		.join('source_videos as sv', 'sv.id', 'c.source_video_id')
		.select('c.id', 'c.role', 'c.transcript', 'c.start_time', 'c.end_time', 'c.playback_rate', 'sv.youtube_video_id', 'sv.thumbnail_url')
		.where({ 'c.lesson_id': clipRow.lesson_id, 'c.status': 'published' })
		.whereIn('c.role', trap ? ['core', 'pool'] : ['trap'])
		.whereNot('c.id', clipRow.id)
		// A clip still to come in this run would be heard, and read, before it is asked
		.whereNotIn('c.id', upcoming)
		.whereNotNull('c.start_time').whereNotNull('c.end_time').whereNotNull('sv.youtube_video_id')
		.orderByRaw(`CASE c.role WHEN 'core' THEN 0 ELSE 1 END, random()`)
		.first();
	if (!row) return null;
	const transcript = String(row.transcript || '').replace(/\s+/g, ' ').trim();
	return {
		id: row.id,
		trap: row.role === 'trap',
		/** The line said, the part with the rule in [brackets] */
		transcript: transcript || null,
		start_time: Number(row.start_time),
		end_time: Number(row.end_time),
		rate: Number(row.playback_rate) || null,
		video: { youtube_video_id: row.youtube_video_id, thumbnail_url: row.thumbnail_url },
	};
}

/** A challenge round's lesson, read directly (it is off the path), and its group's answer mode */
export async function challengeLessonOf(database: any, lessonId: string) {
	const row = await database('listening_lessons as l')
		.join('listening_skills as s', 's.id', 'l.skill_id')
		.join('listening_groups as gr', 'gr.id', 's.group_id')
		.select('l.id', 'l.skill_id', 'l.short_id', 'l.text', 'l.difficulty', 'l.is_premium', 'l.sort', 'l.kind', 'gr.answer_mode')
		.where('l.id', lessonId).first();
	if (!row) return null;
	const { answer_mode, ...lesson } = row;
	return { lesson: lesson as LessonRow, answerMode: (answer_mode === 'per_clip' ? 'per_clip' : 'one_answer') as 'per_clip' | 'one_answer' };
}

/**
 * Pools of the lessons the items of a challenge or a bank run come from (their clips may be
 * from any lesson, a past challenge's included, so the path's graph is not used)
 */
export async function pickedPools(database: any, g: LessonGraph, items: RunItem[], fallbackLessonId?: string | null) {
	const out = new Map<string, Pool>();
	// A bank run has one clip. Render it from the same projection captured at issue.
	const snapshot = items.length === 1 ? items[0]?.bank_snapshot : undefined;
	if (snapshot) {
		out.set(snapshot.lesson.id, poolFromRows([snapshot.row], snapshot.lesson, snapshot.answer_mode, bankWrong));
		return out;
	}
	for (const id of new Set(items.map((it) => it.lesson_id || fallbackLessonId).filter(Boolean) as string[])) {
		const found = await challengeLessonOf(database, id);
		if (found) out.set(id, await poolOf(database, g, found.lesson, found.answerMode, bankWrong));
	}
	return out;
}

/** Every item of a finished challenge or bank run, now with its answer; `pct`: how many others got it right */
export function reviewOfRun(items: RunItem[], pools: Map<string, Pool>, fallbackLessonId: string | null, stats: Record<string, number> = {}) {
	return items.flatMap((it, i) => {
		const pool = pools.get(it.lesson_id || fallbackLessonId || '');
		const shown = pool?.payload(it, i);
		const hit = pool?.byId.get(it.clip_id);
		if (!shown || !hit) return [];
		return [{
			index: i, format: it.format, correct: !!it.result?.correct, given: it.result?.answer ?? '',
			expected: it.format === 'type' ? hit.clip.answer : targetOf(hit.clip),
			pct: stats[it.clip_id] ?? null, clip: shown.clip,
		}];
	});
}

/** Clips this learner has answered (or looked at the answer of) before, among `clipIds` */
export async function answeredClips(db: any, userId: string, clipIds: string[]) {
	const ids = [...new Set(clipIds)];
	if (!ids.length) return new Set<string>();
	const rows = await db('listening_attempts').distinct('clip_id').where('user_id', userId).whereIn('clip_id', ids);
	return new Set<string>(rows.map((r: any) => String(r.clip_id)));
}

/** The run as the page plays it. Every item keeps its index, whatever the page skips. */
export async function runOut(database: any, g: LessonGraph, run: any, starsOn = false) {
	const items: RunItem[] = run.items || [];
	let pools: Map<string, Pool>;
	let challenge: ChallengeRow | null = null;
	let video: { short_id: string; title: string } | null = null;
	if (run.mode === 'challenge' || run.mode === 'bank') {
		pools = await pickedPools(database, g, items, run.lesson_id);
		if (run.mode === 'challenge') challenge = run.challenge_id ? (await loadChallenges(database, { id: run.challenge_id }))[0] || null : null;
		else {
			const p = run.practice_id ? await database('practice_videos').select('short_id', 'title').where('id', run.practice_id).first() : null;
			video = p ? { short_id: p.short_id, title: p.title } : null;
		}
	} else pools = await poolsOf(database, g, items.map((it) => it.lesson_id || run.lesson_id));
	// Ngôi sao left in this run; null = no stars here (feature off, a guest, or a run that says nothing until its end)
	let stars: { per_run: number; used: number; left: number; items: { shield: number; gold_star: number } } | null = null;
	if (starsOn && run.user_id && STAR_MODES.includes(run.mode)) {
		const used = await starsUsed(database, run.id);
		const perRun = COIN.star.perRun + (Number(run.extra_stars) || 0);
		// What the learner holds that goes with a star (Khien, Ngoi sao vang, Them 1 Ngoi sao)
		const held = await database('user_items').select('item_code').count('* as n').where('user_id', run.user_id).whereNull('used_at')
			.whereIn('item_code', ['shield', 'gold_star']).where((q: any) => q.whereNull('expires_at').orWhere('expires_at', '>', database.fn.now())).groupBy('item_code');
		const n = (code: string) => Number(held.find((h: any) => h.item_code === code)?.n) || 0;
		stars = { per_run: perRun, used, left: Math.max(0, perRun - used), items: { shield: n('shield'), gold_star: n('gold_star') } };
	}
	// A question answered before (this run or another, the answer then shown) cannot take a star: the bet would be sure
	const seen = stars ? await answeredClips(database, run.user_id, items.map((it) => it.clip_id)) : null;
	const lesson = run.lesson_id ? g.lessonById.get(run.lesson_id) : null;
	const skill = run.skill_id ? g.skillById.get(run.skill_id) : null;
	// A lesson's practice steps may carry their own question: read live, so an edit shows at once
	const prompts = new Map<string, string>();
	if (run.mode === 'learn' && run.lesson_id) {
		const written = await database('listening_lessons').select('practice').where('id', run.lesson_id).first();
		for (const s of practiceOf(written?.practice)) if (s.prompt) prompts.set(s.clip_id, s.prompt);
	}
	return {
		id: run.id,
		mode: run.mode as Mode,
		status: run.status,
		position: Number(run.position) || 0,
		max_listens: challenge ? challenge.max_listens : MAX_LISTENS[run.mode] || 3,
		stars,
		bank: video,
		challenge: challenge ? { short_id: challenge.short_id, week: challenge.week, title: { vi: challenge.title_vi, en: challenge.title_en } } : null,
		lesson: lesson ? { short_id: lesson.short_id, number: g.numberOf(lesson) } : null,
		skill: skill ? { slug: skill.slug, name: skill.name } : null,
		items: items.map((it, i) => {
			const out = pools.get(it.lesson_id || run.lesson_id)?.payload(it, i);
			if (out && seen?.has(it.clip_id)) out.star_ok = false;
			// lesson_id: where a "report a problem" on the item is filed (reviews and tests mix lessons)
			// The question of a practice step, and of its retry (same clip)
			const prompt = it.phase === 'practice' || it.phase === 'retry' ? prompts.get(it.clip_id) || null : null;
			// A challenge keeps right / wrong for the end
			if (out && run.mode === 'challenge' && run.status === 'active') {
				if (out.result) out.result = { answered: true } as any;
				// The explanations and "sounds like" give the answers away: sent with the result
				Object.assign(out.clip, { translations: null, sounds_like: null });
			}
			return out ? { ...out, lesson_id: it.lesson_id || run.lesson_id, hearts: triesFor(run.mode, out.format, it.phase), prompt } : null;
		}).filter(Boolean),
	};
}

/** What every run route shares: error replies, the run lookup and the run opener */
export function makeRunKit(context: any) {
	const { database, logger } = context;
	const fail = (res: any, what: string, error: any) => {
		logger?.error?.(`[runs] ${what} failed: ${String(error)}`);
		return res.status(500).json({ success: false, message: 'Server error' });
	};
	const coinFail = (res: any, e: CoinError) => {
		const status = e.code === 'NOT_ENOUGH' || e.code === 'MAX_FREEZES' ? 402 : 409;
		return res.status(status).json({ success: false, code: e.code });
	};

	/** The run, locked for this transaction; null when it is not this learner's */
	async function loadRun(req: any, trx: any = database) {
		const id = String(req.params.id || '');
		// The full id, or its first 8 hex characters (the short ?result= address): only ever among this learner's own runs
		const short = /^[0-9a-f]{8}$/i.test(id);
		if (!short && !UUID_RE.test(id)) return null;
		const { key } = learnerOf(req);
		if (!key) return null;
		const q = trx('listening_runs').where('learner_key', key);
		const run = await (short ? q.whereRaw('id::text like ?', [`${id.toLowerCase()}%`]) : q.where('id', id)).forUpdate().first();
		if (!run || !key || run.learner_key !== key) return null;
		return run;
	}

	/** Clips this learner answered before, among `ids` (drawing puts them last) */
	async function metOf(userId: string | null, ids: string[]) {
		const met = new Set<string>();
		if (!userId || !ids.length) return met;
		const rows = await database('listening_attempts').distinct('clip_id').where('user_id', userId).whereIn('clip_id', ids);
		for (const r of rows) met.add(r.clip_id);
		return met;
	}

	/** The active run of this learner for a mode and lesson / rule, or a new one with `draw()` items */
	async function openRun(
		learner: ReturnType<typeof learnerOf>,
		mode: Mode,
		where: { lesson_id?: string | null; skill_id?: string | null },
		draw: (trx: any) => RunItem[] | Promise<RunItem[]>,
		opts: { restart?: boolean; valid?: (items: RunItem[]) => boolean; extra?: Record<string, unknown>; match?: Record<string, unknown> } = {},
	) {
		return database.transaction(async (trx: any) => {
			const q = trx('listening_runs').where({ learner_key: learner.key, mode, status: 'active' });
			if (where.lesson_id !== undefined) q.where('lesson_id', where.lesson_id);
			if (where.skill_id !== undefined) q.where('skill_id', where.skill_id);
			if (opts.match) q.where(opts.match);
			const active = await q.orderBy('started_at', 'desc').forUpdate().first();
			const stale = active && opts.valid && !opts.valid(active.items || []);
			if (active && !opts.restart && !stale) return active;
			if (active) await trx('listening_runs').where('id', active.id).update({ status: 'abandoned', date_updated: trx.fn.now() });
			const items = await draw(trx);
			if (!items.length) return null;
			const [row] = await trx('listening_runs').insert({
				user_id: learner.userId, learner_key: learner.key, mode,
				skill_id: where.skill_id ?? null, lesson_id: where.lesson_id ?? null, items: JSON.stringify(items), ...(opts.extra || {}),
			}).returning('*');
			return row;
		});
	}

	return { fail, coinFail, loadRun, metOf, openRun };
}
