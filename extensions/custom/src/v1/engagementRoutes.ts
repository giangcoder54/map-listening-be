/**
 * Daily goal, XP, streak, leaderboard and spaced review.
 *
 *   GET   /me/engagement          XP today / this week, daily goal, streak, level, freezes,
 *                                 goal days in a row, rewards not shown yet, reviews due, phrases due
 *   POST  /me/rewards/seen        { ids } the rewards were shown to the learner
 *   GET   /me/settings            daily goal, hidden from the leaderboard, learning goal,
 *                                 practice (how steps 2 and 3 are played, lib/lessons.ts PRACTICE)
 *   PATCH /me/settings            (learning goal: the one-question survey after sign-in)
 *   GET   /leaderboard            ?period=week|month: top learners by XP (+ my rank). 404 while LEADERBOARD_ON is off
 *   GET   /review/due             clips to review now (answer hidden)
 *   POST  /review/:clipId         { answer } -> right or wrong, next date
 *
 * XP, streak, freezes and rewards: lib/xp.ts (rules, the ledger, the reads). Days are Vietnam days.
 */
import { PRACTICE, UUID_RE, acceptOf, answerOf, practicePrefsOf } from '../lib/lessons';
import { reviewPrompt } from '../lib/reviewDue';
import { freeBeta } from '../lib/growthConfig';
import { DEFAULT_GOAL, TZ, XP, engagementOf, recordPractice } from '../lib/xp';

export { TZ, XP };
/** Days until the next review, by box (0 = just missed) */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30];
/** Why they practise, one or more, no skip (2026-10-21_learning_goal.sql) */
export const LEARNING_GOALS = ['exam', 'movies', 'work', 'general', 'other'];
/** How well they understand spoken English, in their own view: one answer (2026-10-30_listening_level.sql) */
export const LISTENING_LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];
/** Where they first heard of us: one answer (2026-11-13_heard_from.sql) */
export const HEARD_FROM = ['facebook', 'tiktok', 'youtube', 'threads', 'google', 'friend', 'other'];

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
	'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** 0–99 in words ("2" → "two", "21" → "twenty one"); bigger numbers stay digits */
const numberWords = (n: number) => (n < 20 ? ONES[n]! : TENS[Math.floor(n / 10)]! + (n % 10 ? ` ${ONES[n % 10]}` : ''));

/**
 * How typed answers are compared: case, punctuation and curly quotes do not count, a hyphen
 * splits words ("twenty-one" = "twenty one") and a small number typed in digits is its words
 * ("2" = "two"): the learner heard it right either way.
 */
export const normalizeAnswer = (text: string) =>
	String(text || '').toLowerCase()
		.replace(/[’‘`]/g, "'")
		.replace(/[-–—/]/g, ' ')
		.replace(/[^\w\s']/g, '')
		.replace(/\b\d{1,2}\b/g, (d) => numberWords(Number(d)))
		.replace(/\s+/g, ' ').trim();

const periodStart = (unit: 'week' | 'month') => `date_trunc('${unit}', now() AT TIME ZONE '${TZ}')::date`;

/**
 * The public board of a period, with the learners' names, built once and kept 2 minutes: it is read far more than it
 * changes, and reading every learner's row on each visit cost more than ranking them. The learner who asks is read
 * fresh and put in their place.
 */
const LEADERBOARD_TTL_MS = 120_000;
type Ranked = { user_id: string; xp: number; seconds: number; u?: any };
/** Same switch as GAMIFICATION on the web (src/utils/features.ts): off = nobody can read the board. XP is still counted */
const LEADERBOARD_ON: boolean = false;
const leaderboardCache = new Map<string, { at: number; rows: Promise<Ranked[]> }>();
const BOARD_USER = ['id', 'first_name', 'last_name', 'avatar', 'avatar_url', 'leaderboard_hidden', 'status'];
/** How many rows (sorted, most XP first) have more than `xp`, or at least `xp` with `orEqual` */
const countAbove = (rows: Ranked[], xp: number, orEqual = false) => {
	let lo = 0, hi = rows.length;
	while (lo < hi) { const mid = (lo + hi) >> 1; if (rows[mid]!.xp > xp || (orEqual && rows[mid]!.xp === xp)) lo = mid + 1; else hi = mid; }
	return lo;
};

/** First name + initial of the last name: what other learners see */
/** Name on the leaderboard: first and last name in full ("Giang Nguyễn Thế Trường") */
export const publicName = (first?: string | null, last?: string | null) =>
	[first, last].map((p) => String(p || '').trim()).filter(Boolean).join(' ') || 'Learner';

/**
 * A missed clip goes (back) to the review queue, due tomorrow. Called by the lesson
 * player's attempts (wrong check or "show answer").
 */
export async function scheduleReview(database: any, userId: string, clipId: string, lessonId: string | null) {
	await database.raw(`
		INSERT INTO listening_reviews (user_id, clip_id, lesson_id, box, due_at, lapses)
		VALUES (?, ?, ?, 0, now() + interval '${REVIEW_INTERVALS[0]} day', 0)
		ON CONFLICT (user_id, clip_id) DO UPDATE SET box = 0, due_at = EXCLUDED.due_at, lapses = listening_reviews.lapses + 1
	`, [userId, clipId, lessonId]);
}

export function registerEngagementRoutes(router: any, context: any) {
	const { database, logger, services } = context;
	const fail = (res: any, what: string, error: any) => {
		logger?.error?.(`[engagement] ${what} failed: ${String(error)}`);
		return res.status(500).json({ success: false, message: 'Server error' });
	};
	const needUser = (req: any, res: any) => {
		const userId = req.accountability?.user ?? null;
		if (!userId) res.status(401).json({ success: false, message: 'Unauthorized' });
		return userId as string | null;
	};

	router.get('/me/engagement', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		try {
			// The daily review popup's question rides along (lib/reviewDue.ts), so the popup needs no request of its own
			const [engagement, { due, review }, phrasesDue] = await Promise.all([
				engagementOf(database, userId),
				reviewPrompt(database, userId),
				database('phrase_progress').where('user_id', userId).where('due', '<=', database.fn.now()).count('* as n').first(),
			]);
			return res.json({ success: true, data: { ...engagement, user_id: userId, reviews_due: due, review, phrases_due: Number(phrasesDue?.n) || 0 } });
		} catch (error) {
			return fail(res, 'Load engagement', error);
		}
	});

	router.post('/me/rewards/seen', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger).slice(0, 50) : [];
		if (!ids.length) return res.status(400).json({ success: false, message: 'Which rewards?' });
		try {
			await database('user_rewards').where('user_id', userId).whereIn('id', ids).whereNull('seen_at').update({ seen_at: database.fn.now() });
			return res.json({ success: true });
		} catch (error) {
			return fail(res, 'Save rewards seen', error);
		}
	});

	router.get('/me/settings', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		try {
			const row = await database('directus_users').select('daily_goal', 'leaderboard_hidden', 'learning_goals', 'listening_level', 'heard_from', 'practice_prefs').where('id', userId).first();
			return res.json({
				success: true,
				data: {
					daily_goal: Number(row?.daily_goal) || DEFAULT_GOAL,
					leaderboard_hidden: !!row?.leaderboard_hidden,
					learning_goals: Array.isArray(row?.learning_goals) ? row.learning_goals : null,
					listening_level: row?.listening_level || null,
					heard_from: row?.heard_from || null,
					/** null: never set, the page keeps what this browser has */
					practice: row?.practice_prefs ? practicePrefsOf(row.practice_prefs) : null,
				},
			});
		} catch (error) {
			return fail(res, 'Load settings', error);
		}
	});

	// body: { daily_goal?: 20..500, leaderboard_hidden?: boolean, learning_goals?: LEARNING_GOALS[] (1+), learning_goal_other?: string,
	//         listening_level?: LISTENING_LEVELS, practice?: { voice?: 'type' | 'listen', challenge?: 'easy' | 'medium' | 'hard' } }
	router.patch('/me/settings', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		const body = req.body || {};
		const patch: Record<string, any> = {};
		/** Survey answers: read from users/me, so written through the users service (below) */
		let goals: Record<string, any> | null = null;
		if (body.daily_goal !== undefined) {
			const goal = Math.round(Number(body.daily_goal));
			if (!Number.isFinite(goal) || goal < 20 || goal > 500) return res.status(400).json({ success: false, message: 'Daily goal must be 20-500 XP' });
			patch.daily_goal = goal;
		}
		if (body.leaderboard_hidden !== undefined) patch.leaderboard_hidden = body.leaderboard_hidden === true;
		if (body.practice !== undefined) {
			const p = body.practice || {};
			if ((p.voice !== undefined && !(PRACTICE.voice as readonly string[]).includes(p.voice))
				|| (p.challenge !== undefined && !(PRACTICE.challenge as readonly string[]).includes(p.challenge))) {
				return res.status(400).json({ success: false, message: 'Invalid practice settings' });
			}
			// One field at a time: the other one keeps what was saved
			const row = await database('directus_users').select('practice_prefs').where('id', userId).first().catch(() => null);
			patch.practice_prefs = JSON.stringify(practicePrefsOf({ ...practicePrefsOf(row?.practice_prefs), ...p }));
		}
		if (body.learning_goals !== undefined) {
			const list = Array.isArray(body.learning_goals) ? [...new Set(body.learning_goals.map(String))] : [];
			if (!list.length || !list.every((g) => LEARNING_GOALS.includes(g))) {
				return res.status(400).json({ success: false, message: 'Invalid learning goals' });
			}
			goals = {
				learning_goals: list,
				learning_goal_other: list.includes('other') && typeof body.learning_goal_other === 'string'
					? body.learning_goal_other.trim().slice(0, 500) || null
					: null,
				learning_goal_at: new Date().toISOString(),
			};
		}
		if (body.listening_level !== undefined) {
			if (!LISTENING_LEVELS.includes(String(body.listening_level))) {
				return res.status(400).json({ success: false, message: 'Invalid listening level' });
			}
			goals = { ...goals, listening_level: String(body.listening_level), listening_level_at: new Date().toISOString() };
		}
		if (body.heard_from !== undefined) {
			if (!HEARD_FROM.includes(String(body.heard_from))) {
				return res.status(400).json({ success: false, message: 'Invalid source' });
			}
			const from = String(body.heard_from);
			goals = {
				...goals,
				heard_from: from,
				heard_from_other: from === 'other' && typeof body.heard_from_other === 'string' ? body.heard_from_other.trim().slice(0, 500) || null : null,
				heard_from_at: new Date().toISOString(),
			};
		}
		if (!Object.keys(patch).length && !goals) return res.status(400).json({ success: false, message: 'Nothing to update' });
		try {
			if (Object.keys(patch).length) await database('directus_users').where('id', userId).update(patch);
			// Hiding from the board (or coming back) shows at once, not when the board is next built
			if (patch.leaderboard_hidden !== undefined) leaderboardCache.clear();
			// The site reads learning_goals from users/me, which Directus caches: write it through
			// the users service so that cache is cleared (a plain update leaves the old answer there)
			if (goals) {
				const users = new services.UsersService({ schema: req.schema, accountability: { admin: true } });
				await users.updateOne(userId, goals);
			}
			return res.json({
				success: true,
				data: goals ? { ...patch, learning_goals: goals.learning_goals, listening_level: goals.listening_level, heard_from: goals.heard_from } : patch,
			});
		} catch (error) {
			return fail(res, 'Save settings', error);
		}
	});

	// ── Leaderboard ───────────────────────────────────────────────────────
	router.get('/leaderboard', async (req: any, res: any) => {
		if (!LEADERBOARD_ON) return res.status(404).json({ success: false, code: 'OFF' });
		const userId = req.accountability?.user ?? null;
		const unit = req.query.period === 'month' ? 'month' : 'week';
		// scope=friends: only the learners who added each other (v1/friendsRoutes.ts), and the learner
		const friendsOnly = req.query.scope === 'friends' && !!userId;
		try {
			const usersOf = async (list: Ranked[]) => {
				const ids = list.map((r) => r.user_id);
				const users = ids.length ? await database('directus_users').select(BOARD_USER).whereIn('id', ids) : [];
				const byId = new Map(users.map((u: any) => [u.id, u]));
				return list.map((r) => ({ ...r, u: byId.get(r.user_id) as any }));
			};
			// Hiding is from the public board: a friend you added yourself stays on your private one, and you see yourself
			const shown = (r: Ranked) => r.u && r.u.status === 'active' && (friendsOnly || !r.u.leaderboard_hidden || r.user_id === userId);
			const toNumbers = (r: any): Ranked => ({ user_id: r.user_id, xp: Number(r.xp) || 0, seconds: Number(r.seconds) || 0 });
			/** Everyone on this board, in order */
			let board: Ranked[];
			if (friendsOnly) {
				const sums = await database.raw(`
					WITH ids AS (SELECT friend_id AS id FROM user_friends WHERE user_id = ? UNION SELECT ?::uuid)
					SELECT i.id AS user_id, coalesce(x.xp, 0)::int AS xp, coalesce(s.seconds, 0)::int AS seconds
					FROM ids i
					LEFT JOIN (SELECT user_id, sum(xp)::int AS xp FROM user_daily_stats
						WHERE day >= ${periodStart(unit)} AND user_id IN (SELECT id FROM ids) GROUP BY user_id) x ON x.user_id = i.id
					LEFT JOIN (SELECT user_id, sum(seconds)::int AS seconds FROM user_study_time
						WHERE day >= ${periodStart(unit)} AND user_id IN (SELECT id FROM ids) GROUP BY user_id) s ON s.user_id = i.id
					ORDER BY xp DESC, seconds DESC
				`, [userId, userId]);
				board = (await usersOf((sums.rows || []).map(toNumbers))).filter(shown);
			} else {
				let cached = leaderboardCache.get(unit);
				if (!cached || Date.now() - cached.at > LEADERBOARD_TTL_MS) {
					// The promise is kept, so visitors arriving while it is built wait for the same one
					const rows = (async () => {
						const sums = await database.raw(`
							SELECT d.user_id, d.xp, coalesce(s.seconds, 0)::int AS seconds
							FROM (SELECT user_id, sum(xp)::int AS xp FROM user_daily_stats
								WHERE day >= ${periodStart(unit)} GROUP BY user_id HAVING sum(xp) > 0) d
							LEFT JOIN (SELECT user_id, sum(seconds)::int AS seconds FROM user_study_time
								WHERE day >= ${periodStart(unit)} GROUP BY user_id) s ON s.user_id = d.user_id
							ORDER BY d.xp DESC
						`);
						return (await usersOf((sums.rows || []).map(toNumbers))).filter((r) => r.u && r.u.status === 'active' && !r.u.leaderboard_hidden);
					})();
					cached = { at: Date.now(), rows };
					leaderboardCache.set(unit, cached);
					rows.catch(() => leaderboardCache.delete(unit));
				}
				board = await cached.rows;
				// The learner's own XP fresh (a lesson just finished is not in the 2-minute board yet)
				if (userId) {
					const [own, me] = await Promise.all([
						database.raw(`SELECT coalesce(sum(xp), 0)::int AS xp,
								(SELECT coalesce(sum(seconds), 0)::int FROM user_study_time WHERE user_id = ? AND day >= ${periodStart(unit)}) AS seconds
							FROM user_daily_stats WHERE user_id = ? AND day >= ${periodStart(unit)}`, [userId, userId]),
						database('directus_users').select(BOARD_USER).where('id', userId).first(),
					]);
					const mineNow: Ranked = { ...toNumbers({ ...own.rows?.[0], user_id: userId }), u: me };
					board = board.filter((r) => r.user_id !== userId);
					if (mineNow.xp > 0 && shown(mineNow)) board.splice(countAbove(board, mineNow.xp, true), 0, mineNow);
				}
			}
			// Only the rows that are sent are written out
			const row = (r: Ranked, i: number) => ({
				rank: i + 1,
				name: publicName(r.u.first_name, r.u.last_name),
				// An uploaded avatar (file id) first, else their Google picture (a link)
				avatar: r.u.avatar || null,
				avatar_url: r.u.avatar ? null : r.u.avatar_url || null,
				xp: r.xp,
				seconds: r.seconds,
				me: r.user_id === userId,
				// A friend's id, to remove them (only on the private board)
				...(friendsOnly && r.user_id !== userId ? { friend_id: r.user_id } : {}),
			});
			const rows = (from: number, to: number) => board.slice(from, to).map((r, i) => row(r, from + i));
			const at = userId ? board.findIndex((r) => r.user_id === userId) : -1;
			const mine = at >= 0 ? row(board[at]!, at) : null;
			/**
			 * ?gained=N (the end of a lesson): where the learner stood before those N XP (null: not on
			 * the board yet), and the rows around them now: one above, the ones just passed below
			 */
			const gained = Math.max(0, Math.floor(Number(req.query.gained) || 0));
			let prevRank: number | null | undefined;
			let around: ReturnType<typeof rows> | undefined;
			if (mine && req.query.gained !== undefined) {
				const before = mine.xp - gained;
				// Others with more than that; the learner is one of the rows counted when N > 0
				prevRank = before > 0 ? 1 + countAbove(board, before) - (mine.xp > before ? 1 : 0) : null;
				around = rows(Math.max(0, at - 1), at + 5);
			}
			// Near me: three above and three below, for a learner far from the top
			const near = mine ? rows(Math.max(0, at - 3), at + 4) : [];
			// The same learner's previous week / month: "more than last time" is the comparison that always makes sense
			let last: { xp: number; seconds: number } | null = null;
			if (userId) {
				const prev = `(date_trunc('${unit}', now() AT TIME ZONE '${TZ}') - interval '1 ${unit}')::date`;
				const lr = await database.raw(`SELECT coalesce(sum(xp), 0)::int AS xp,
						(SELECT coalesce(sum(seconds), 0)::int FROM user_study_time WHERE user_id = ? AND day >= ${prev} AND day < ${periodStart(unit)}) AS seconds
					FROM user_daily_stats WHERE user_id = ? AND day >= ${prev} AND day < ${periodStart(unit)}`, [userId, userId]);
				last = { xp: Number(lr.rows?.[0]?.xp) || 0, seconds: Number(lr.rows?.[0]?.seconds) || 0 };
			}
			const ends = await database.raw(`SELECT (date_trunc('${unit}', now() AT TIME ZONE '${TZ}') + interval '1 ${unit}') AT TIME ZONE '${TZ}' AS ends_at`);
			return res.json({
				success: true,
				data: { period: unit, scope: friendsOnly ? 'friends' : 'all', ends_at: ends.rows?.[0]?.ends_at, top: rows(0, 50), me: mine, near, last, learners: board.length, prev_rank: prevRank, around },
			});
		} catch (error) {
			return fail(res, 'Load leaderboard', error);
		}
	});

	// ── Review ────────────────────────────────────────────────────────────
	router.get('/review/due', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));
		try {
			const rows = await database('listening_reviews as r')
				.join('listening_clips as c', 'c.id', 'r.clip_id')
				.join('listening_lessons as l', 'l.id', 'c.lesson_id')
				.join('listening_skills as s', 's.id', 'l.skill_id')
				.join('listening_groups as g', 'g.id', 's.group_id')
				.leftJoin('source_videos as sv', 'sv.id', 'c.source_video_id')
				.select(
					'r.clip_id', 'r.box', 'r.due_at', 'c.step', 'c.challenge_mode', 'c.answer', 'c.transcript', 'c.start_time', 'c.end_time', 'c.playback_rate',
					'l.short_id', 'l.text', 's.name as skill_name', 'g.answer_mode',
					'sv.youtube_video_id', 'sv.title as video_title',
					database.raw('(l.is_premium OR s.is_premium OR g.is_premium) AS premium_content'),
				)
				.where('r.user_id', userId)
				.where('r.due_at', '<=', database.fn.now())
				.where('l.status', 'published')
				.whereNotNull('sv.youtube_video_id')
				.orderBy('r.due_at', 'asc')
				.limit(limit * 2);
			const items = rows
				.filter((r: any) => !r.premium_content || freeBeta())
				.slice(0, limit)
				.map((r: any) => {
					const answer = answerOf(r, r.text, r.answer_mode === 'per_clip' ? 'per_clip' : 'one_answer');
					// The sentence around the answer, the answer itself hidden
					const bracket = String(r.transcript || '').match(/\[([^\]]+)\]/);
					const prompt = bracket && normalizeAnswer(bracket[1] || '') === normalizeAnswer(answer)
						? String(r.transcript).replace(/\[[^\]]+\]/, '_____').replace(/[[\]]/g, '')
						: null;
					return {
						clip_id: r.clip_id,
						box: r.box,
						lesson_short_id: r.short_id,
						skill_name: r.skill_name,
						youtube_video_id: r.youtube_video_id,
						video_title: r.video_title,
						start_time: Number(r.start_time) || 0,
						end_time: Number(r.end_time) || 0,
						rate: Number(r.playback_rate) || 1,
						prompt,
						words: answer.split(/\s+/).length,
					};
				});
			const total = await database('listening_reviews').where('user_id', userId).count('* as n').first();
			return res.json({ success: true, data: { items, total: Number(total?.n) || 0 } });
		} catch (error) {
			return fail(res, 'Load review', error);
		}
	});

	router.post('/review/:clipId', async (req: any, res: any) => {
		const userId = needUser(req, res);
		if (!userId) return;
		const clipId = String(req.params.clipId || '');
		if (!UUID_RE.test(clipId)) return res.status(400).json({ success: false, message: 'Invalid clip' });
		const given = String(req.body?.answer ?? '').slice(0, 255);
		const reveal = req.body?.reveal === true;
		try {
			const r = await database('listening_reviews as r')
				.join('listening_clips as c', 'c.id', 'r.clip_id')
				.join('listening_lessons as l', 'l.id', 'c.lesson_id')
				.join('listening_skills as s', 's.id', 'l.skill_id')
				.join('listening_groups as g', 'g.id', 's.group_id')
				.select('r.id', 'r.box', 'c.id as clip_id', 'c.step', 'c.challenge_mode', 'c.answer', 'c.accept_also', 'c.transcript', 'l.id as lesson_id', 'l.text', 'g.answer_mode',
					database.raw('(l.is_premium OR s.is_premium OR g.is_premium) AS premium_content'))
				.where({ 'r.user_id': userId, 'r.clip_id': clipId })
				.first();
			if (!r) return res.status(404).json({ success: false, message: 'Not in your review list' });
			if (r.premium_content && !freeBeta()) {
				return res.status(403).json({ success: false, code: 'PREMIUM_REQUIRED' });
			}
			const answer = answerOf(r, r.text, r.answer_mode === 'per_clip' ? 'per_clip' : 'one_answer');
			const correct = !reveal && !!normalizeAnswer(given)
				&& [answer, ...acceptOf(r.accept_also)].some((a) => normalizeAnswer(a) === normalizeAnswer(given));

			let box = r.box;
			let mastered = false;
			if (correct) {
				box = r.box + 1;
				mastered = box >= REVIEW_INTERVALS.length;
			} else {
				box = 0;
			}
			if (mastered) {
				await database('listening_reviews').where('id', r.id).delete();
			} else {
				await database('listening_reviews').where('id', r.id).update({
					box,
					due_at: database.raw(`now() + interval '${REVIEW_INTERVALS[box]} day'`),
					lapses: correct ? database.raw('lapses') : database.raw('lapses + 1'),
					last_reviewed_at: database.fn.now(),
				});
			}
			const [attempt] = await database('listening_attempts').insert({
				id: database.raw('gen_random_uuid()'),
				user_id: userId,
				clip_id: r.clip_id,
				lesson_id: r.lesson_id,
				step: r.step,
				answer: reveal ? '[REVEALED]' : given,
				is_correct: correct,
				attempt_number: 1,
				listen_count: 1,
				mode: 'phrase',
				source: 'review',
				date_created: database.fn.now(),
			}).returning('id');
			const won = await recordPractice(database, userId, {
				attempts: 1,
				xp: correct ? { reason: 'review', dedupe: `review:${attempt.id}`, lessonId: r.lesson_id } : null,
			});
			return res.json({
				success: true,
				data: {
					correct,
					answer,
					transcript: String(r.transcript || '').replace(/[[\]]/g, '') || null,
					mastered,
					next_in_days: mastered ? null : REVIEW_INTERVALS[box] ?? null,
					xp: won.xp,
					rewards: won.rewards,
				},
			});
		} catch (error) {
			return fail(res, 'Save review', error);
		}
	});

}
