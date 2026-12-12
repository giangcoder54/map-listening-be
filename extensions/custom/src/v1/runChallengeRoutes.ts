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
import { loadLessonGraph } from '../lib/lessons';
import {
	type RunItem,
} from '../lib/runs';
import { CoinError, earnCoins } from '../lib/gems/coins';
import { CHALLENGE, beatsOf, cachedItemStats, challengeItems, lastClosedWeek, loadChallenges, priceOf, scoreOf, stateOf, withLessons, type ChallengeRow } from '../lib/gems/challenges';
import { unlockChallenge } from '../lib/gems/coins';
import { gemsOn } from '../lib/growth/growthConfig';
import { makeRunKit, learnerOf, badKey, pickedPools, reviewOfRun, runOut } from './runKit';

/** The weekly challenge (lib/gems/challenges.ts) */
export function registerRunChallengeRoutes(router: any, context: any) {
	const { database } = context;
	const { fail, coinFail, openRun } = makeRunKit(context);
	const { cardsFor } = challengeKit(context);


	/** This week's rounds and every week before, newest first; guests send ?anonymous_id */
	router.get('/listening-lab/challenges', async (req: any, res: any) => {
		try {
			const all = (await loadChallenges(database)).filter((c) => stateOf(c) !== 'scheduled');
			const cards = await cardsFor(req, all, all);
			const weeks: { week: string; state: string; starts_at: any; ends_at: any; rounds: Card[] }[] = [];
			for (const card of cards) {
				let w = weeks.find((x) => x.week === card.week);
				if (!w) weeks.push(w = { week: card.week, state: card.state, starts_at: card.starts_at, ends_at: card.ends_at, rounds: [] });
				w.rounds.push(card);
			}
			const current = weeks.find((w) => w.state === 'live') || null;
			return res.json({ success: true, data: { current, past: weeks.filter((w) => w !== current) } });
		} catch (error) {
			return fail(res, 'Challenges', error);
		}
	});

	router.get('/listening-lab/challenges/:key', async (req: any, res: any) => {
		const key = String(req.params.key || '');
		if (badKey(key)) return res.status(400).json({ success: false, message: 'Invalid challenge' });
		try {
			const [c] = await loadChallenges(database, { shortId: key });
			if (!c) return res.status(404).json({ success: false, message: 'Challenge not found' });
			const [card] = await cardsFor(req, [c]);
			return res.json({ success: true, data: card });
		} catch (error) {
			return fail(res, 'Challenge', error);
		}
	});

	/** Start or resume a round. A price to pay: 402 PRICE, then again with { pay: true } */
	router.post('/listening-lab/challenges/:key/runs', async (req: any, res: any) => {
		const key = String(req.params.key || '');
		if (badKey(key)) return res.status(400).json({ success: false, message: 'Invalid challenge' });
		const learner = learnerOf(req);
		if (!learner.key) return res.status(400).json({ success: false, message: 'anonymous_id needed' });
		try {
			const [c] = await loadChallenges(database, { shortId: key });
			if (!c) return res.status(404).json({ success: false, message: 'Challenge not found' });
			const [card] = await cardsFor(req, [c]);
			if (card!.blocked) return res.status(403).json({ success: false, code: card!.blocked });
			if (card!.price > 0) {
				if (!req.body?.pay) return res.status(402).json({ success: false, code: 'PRICE', price: card!.price });
				await unlockChallenge(database, learner.userId!, c.lesson_id, card!.price);
			}
			const written = await database('listening_lessons').select('practice').where('id', c.lesson_id).first();
			const items = await withLessons(database, challengeItems(written?.practice));
			const order = items.map((it) => it.clip_id).join();
			const run = await openRun(learner, 'challenge', { lesson_id: c.lesson_id, skill_id: null }, () => items,
				{ restart: !!req.body?.restart, extra: { challenge_id: c.id }, valid: (its) => its.map((it) => it.clip_id).join() === order });
			if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON' });
			const g = await loadLessonGraph(req, context);
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			if (error instanceof CoinError) return coinFail(res, error);
			return fail(res, 'Start challenge', error);
		}
	});

}

/** Builds the function that ends a challenge run and the helpers its routes share */
export function challengeKit(context: any) {
	const { database } = context;
	/**
	 * The end of a round: the score; the official go (first one finished while live) is counted
	 * and wins Xu when passed. Then every item with what was said, the right answer and how many
	 * people got it right.
	 */
	async function finishChallenge(req: any, learner: ReturnType<typeof learnerOf>, run: any, first: boolean) {
		const [c] = await loadChallenges(database, { id: run.challenge_id });
		const items: RunItem[] = run.items || [];
		const { score, total, passed: ok } = scoreOf(items, Number(c?.pass_score) || 7);
		let official = false;
		const coins = { added: 0, balance: null as number | null };
		if (c && first && learner.key && stateOf(c) === 'live') {
			official = await database.transaction(async (trx: any) => {
				const inserted = await trx('listening_challenge_results')
					.insert({ challenge_id: c.id, learner_key: learner.key, user_id: learner.userId, run_id: run.id, score, total, passed: ok })
					.onConflict(['challenge_id', 'learner_key']).ignore().returning('challenge_id');
				if (!inserted.length) return false;
				await trx('listening_challenges').where('id', c.id).update({
					participants: trx.raw('participants + 1'), passed_count: trx.raw('passed_count + ?', [ok ? 1 : 0]),
				});
				return true;
			});
			if (official && ok && learner.userId) {
				const won = await earnCoins(database, learner.userId, { reason: 'challenge', amount: CHALLENGE.earn.pass, dedupe: `challenge:${c.id}`, lessonId: c.lesson_id });
				coins.added += won.added;
				coins.balance = won.coins;
				if (score === total) {
					const extra = await earnCoins(database, learner.userId, { reason: 'challenge', amount: CHALLENGE.earn.perfect, dedupe: `challenge_perfect:${c.id}`, lessonId: c.lesson_id });
					coins.added += extra.added;
					coins.balance = extra.coins;
				}
			}
		}
		const fresh = c ? (await loadChallenges(database, { id: c.id }))[0] || null : null;
		const stats: Record<string, number> = fresh ? await cachedItemStats(database, fresh) : {};
		const card = fresh ? (await cardsFor(req, [fresh]))[0] || null : null;
		const beats = fresh && card?.my ? await beatsOf(database, fresh.id, card.my.score, card.participants) : null;
		const review = reviewOfRun(items, await pickedPools(database, null as any, items, run.lesson_id), run.lesson_id, stats);
		return { mode: 'challenge' as const, score, total, passed: ok, official, beats, coins, challenge: card, review };
	}

	// ── Weekly challenge (lib/gems/challenges.ts) ──────────────────────────────
	async function cardsFor(req: any, rows: ChallengeRow[], all?: ChallengeRow[]): Promise<Card[]> {
		if (!rows.length) return [];
		const learner = learnerOf(req);
		const now = Date.now();
		const everything = all || await loadChallenges(database);
		const weeks = new Set(rows.map((r) => r.week));
		const ids = [...new Set([...rows.map((r) => r.id), ...everything.filter((r) => weeks.has(r.week)).map((r) => r.id)])];
		const [unlocks, results, runs] = await Promise.all([
			learner.userId ? database('listening_unlocks').select('lesson_id').where('user_id', learner.userId).whereIn('lesson_id', rows.map((r) => r.lesson_id)) : [],
			learner.key ? database('listening_challenge_results').select('challenge_id', 'score', 'total', 'passed').where('learner_key', learner.key).whereIn('challenge_id', ids) : [],
			learner.key ? database('listening_runs').select('challenge_id', 'status', 'passed').where({ learner_key: learner.key, mode: 'challenge' }).whereIn('challenge_id', ids) : [],
		]);
		const ctx = { now, lastClosed: lastClosedWeek(everything, now), all: everything, userId: learner.userId, unlocked: new Set<string>(unlocks.map((u: any) => u.lesson_id)), results, runs };
		return rows.map((c) => cardOf(c, ctx));
	}
	return { cardsFor, finishChallenge };
}

type Card = ReturnType<typeof cardOf>;
/** One round as the pages show it, for this learner */
function cardOf(c: ChallengeRow, ctx: {
	now: number; lastClosed: string | null; all: ChallengeRow[]; userId: string | null;
	unlocked: Set<string>; results: any[]; runs: any[];
}) {
	const state = stateOf(c, ctx.now);
	const passedRuns = new Set(ctx.runs.filter((r) => r.status === 'finished' && r.passed).map((r) => r.challenge_id));
	const price = ctx.unlocked.has(c.lesson_id) ? 0 : priceOf(c, ctx.lastClosed, ctx.now);
	let blocked: null | 'SCHEDULED' | 'LOGIN_REQUIRED' = null;
	if (state === 'scheduled') blocked = 'SCHEDULED';
	else if (price > 0 && !ctx.userId) blocked = 'LOGIN_REQUIRED';
	const mine = ctx.results.find((r) => r.challenge_id === c.id);
	const participants = Number(c.participants) || 0;
	return {
		id: c.id, short_id: c.short_id, week: c.week, title: { vi: c.title_vi, en: c.title_en },
		state, starts_at: c.starts_at, ends_at: c.ends_at, total: c.total, pass_score: c.pass_score, max_listens: c.max_listens,
		participants, passed_count: Number(c.passed_count) || 0,
		pass_rate: participants ? Math.round(((Number(c.passed_count) || 0) * 100) / participants) : null,
		/** Xu to open it now (0: open), and whether Premium covers it */
		price, blocked,
		/** The official go (while it was live) */
		my: mine ? { score: Number(mine.score), total: Number(mine.total), passed: !!mine.passed } : null,
		passed_any: passedRuns.has(c.id),
		played: ctx.runs.some((r) => r.challenge_id === c.id && r.status === 'finished'),
		resume: ctx.runs.some((r) => r.challenge_id === c.id && r.status === 'active'),
	};
}
