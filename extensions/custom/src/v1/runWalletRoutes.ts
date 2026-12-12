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
import { CoinError, buyFreeze, unlockLesson, walletOf } from '../lib/gems/coins';
import { MAX_FREEZES } from '../lib/gems/xp';
import { makeRunKit, badKey } from './runKit';

/** Gems wallet: balance, unlock a lesson, buy a freeze */
export function registerRunWalletRoutes(router: any, context: any) {
	const { database } = context;
	const { fail, coinFail } = makeRunKit(context);

	// ── Xu ────────────────────────────────────────────────────────────────
	router.get('/listening-lab/wallet', async (req: any, res: any) => {
		const userId = req.accountability?.user ?? null;
		if (!userId) return res.json({ success: true, data: null });
		try {
			return res.json({ success: true, data: await walletOf(database, userId, MAX_FREEZES) });
		} catch (error) {
			return fail(res, 'Wallet', error);
		}
	});

	router.post('/listening-lab/lessons/:key/unlock', async (req: any, res: any) => {
		const userId = req.accountability?.user ?? null;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const key = String(req.params.key || '');
		if (badKey(key)) return res.status(400).json({ success: false, message: 'Invalid lesson key' });
		try {
			const g = await loadLessonGraph(req, context);
			const lesson = g.findLesson(key);
			if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });
			if (!g.isLocked(lesson)) return res.status(409).json({ success: false, code: 'NOT_LOCKED' });
			const paid = await unlockLesson(database, userId, lesson);
			return res.json({ success: true, data: { price: paid.price, wallet: await walletOf(database, userId, MAX_FREEZES) } });
		} catch (error) {
			if (error instanceof CoinError) return coinFail(res, error);
			return fail(res, 'Unlock lesson', error);
		}
	});

	router.post('/listening-lab/wallet/freeze', async (req: any, res: any) => {
		const userId = req.accountability?.user ?? null;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		try {
			await buyFreeze(database, userId, MAX_FREEZES);
			return res.json({ success: true, data: await walletOf(database, userId, MAX_FREEZES) });
		} catch (error) {
			if (error instanceof CoinError) return coinFail(res, error);
			return fail(res, 'Buy freeze', error);
		}
	});
}
