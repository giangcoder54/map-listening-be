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
import { UUID_RE, loadLessonGraph } from '../lib/lessons';
import {
	type RunItem,
} from '../lib/runs';
import { CoinError, earnCoins } from '../lib/gems/coins';
import { unlockBankVideo } from '../lib/gems/coins';
import { BANK, bankFormat, bankPrice, loadBankItems, type BankItem } from '../lib/bank';
import { freeBeta, gemsOn } from '../lib/growth/growthConfig';
import { langOf } from '../lib/extensive';
import { QUESTION_ISSUES, type IssueDelivery } from '../lib/issueDelivery';
import { bankIssueQuestion, bankPoolOf, makeRunKit, learnerOf, pickedPools, reviewOfRun, runOut } from './runKit';

/** The practice bank (lib/bank.ts) */
export function registerRunPracticeRoutes(router: any, context: any) {
	const { database } = context;
	const { fail, coinFail, openRun, loadRun } = makeRunKit(context);
	const { bankNext, bankCtx, bankCardOf } = bankKit(context);

	// ── Practice bank (lib/bank.ts) ───────────────────────────────────────

	/**
	 * The bank, a page at a time: ?page=1&limit=24 and the filters rule (a rule's slug), level (1-9),
	 * show (free | todo), source (bank: only sentences written for the bank | lesson: the ones taken from lessons). Order is the bank's own (videos, then as said), with `n` as the number.
	 */
	router.get('/listening-lab/practice', async (req: any, res: any) => {
		try {
			const all = await loadBankItems(database);
			const ctx = await bankCtx(req, all.map((it) => it.id));
			const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
			const limit = Math.min(60, Math.max(1, Math.floor(Number(req.query.limit)) || 24));
			const rule = String(req.query.rule || '');
			const level = Math.floor(Number(req.query.level)) || 0;
			const show = String(req.query.show || '');
			const source = String(req.query.source || '');
			const cards = all.map((it) => bankCardOf(it, ctx));
			const rules = new Map<string, { slug: string; name: string; n: number }>();
			for (const it of all) {
				const e = rules.get(it.skill_slug) || { slug: it.skill_slug, name: it.skill_name, n: 0 };
				e.n++;
				rules.set(it.skill_slug, e);
			}
			const shown = cards.filter((c) => (!rule || c.rule.slug === rule) && (!level || c.level === level) && (show !== 'free' || !c.locked) && (show !== 'todo' || !c.done) && (!source || (source === 'bank') === c.own));
			const thumbs = [...new Map(all.map((it) => [it.practice_id, it.thumbnail_url || `https://i.ytimg.com/vi/${it.youtube_video_id}/hqdefault.jpg`])).values()];
			return res.json({
				success: true,
				data: {
					items: shown.slice((page - 1) * limit, page * limit), total: shown.length, page, limit,
					rules: [...rules.values()].sort((a, b) => b.n - a.n),
					/** Of the whole bank, for the front page tile */
					summary: { total: cards.length, free: cards.filter((c) => !c.is_premium).length, done: cards.filter((c) => c.done).length, videos: thumbs.length, thumbs: thumbs.slice(0, 3) },
					default_price: BANK.price, earn: BANK.earn,
				},
			});
		} catch (error) {
			return fail(res, 'Bank', error);
		}
	});


	router.get('/listening-lab/practice/:key', async (req: any, res: any) => {
		const key = String(req.params.key || '');
		if (!UUID_RE.test(key)) return res.status(400).json({ success: false, message: 'Invalid sentence' });
		try {
			const [it] = await loadBankItems(database, { clipId: key });
			if (!it) return res.status(404).json({ success: false, message: 'Sentence not found' });
			const { card, next } = await bankNext(req, it);
			// Back on a sentence already played (no run waiting to be resumed): its last result, not a new start
			let last: { id: string; correct: boolean; time_ms: number | null; review: any } | null = null;
			const learner = learnerOf(req);
			if (learner.key && !card.resume) {
				const run = await database('listening_runs').where({ learner_key: learner.key, mode: 'bank', status: 'finished', clip_id: key }).orderBy('finished_at', 'desc').first();
				if (run) {
					const items: RunItem[] = run.items || [];
					last = {
						id: run.id,
						correct: !!items[0]?.result?.correct,
						time_ms: run.finished_at && run.started_at ? new Date(run.finished_at).getTime() - new Date(run.started_at).getTime() : null,
						review: reviewOfRun(items, await pickedPools(database, null as any, items), null),
					};
				}
			}
			return res.json({ success: true, data: { ...card, next, last } });
		} catch (error) {
			return fail(res, 'Bank item', error);
		}
	});

	/** Start or resume one sentence. A price to pay: 402 PRICE, then again with { pay: true } */
	router.post('/listening-lab/practice/:key/runs', async (req: any, res: any) => {
		const key = String(req.params.key || '');
		if (!UUID_RE.test(key)) return res.status(400).json({ success: false, message: 'Invalid sentence' });
		const learner = learnerOf(req);
		if (!learner.key) return res.status(400).json({ success: false, message: 'anonymous_id needed' });
		try {
			const [it] = await loadBankItems(database, { clipId: key });
			if (!it) return res.status(404).json({ success: false, message: 'Sentence not found' });
			const { card } = await bankNext(req, it);
			if (card.blocked) return res.status(403).json({ success: false, code: card.blocked });
			if (card.price > 0) {
				if (!req.body?.pay) return res.status(402).json({ success: false, code: 'PRICE', price: card.price });
				await unlockBankVideo(database, learner.userId!, it.practice_id, card.price);
			}
			const g = await loadLessonGraph(req, context);
			const run = await openRun(learner, 'bank', {},
				async (trx) => {
					if (!await trx('listening_clips').where('id', it.id).forShare().first('id')) return [];
					const found = await bankPoolOf(trx, it.lesson_id, it.id);
					if (!found) return [];
					const { clip, row } = found.hit;
					return [{
						clip_id: it.id, lesson_id: it.lesson_id, phase: 'practice', format: bankFormat(clip, Math.floor(Math.random() * 3)), result: null,
						bank_snapshot: { row, lesson: found.pool.lesson, answer_mode: found.answerMode, revision: found.revision },
					}];
				},
				{ restart: !!req.body?.restart, extra: { practice_id: it.practice_id, clip_id: it.id }, match: { clip_id: it.id } });
			if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON' });
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			if (error instanceof CoinError) return coinFail(res, error);
			return fail(res, 'Start bank run', error);
		}
	});

	router.post('/listening-lab/runs/:id/issue', async (req: any, res: any) => {
		const issue = String(req.body?.issue || '');
		if (!QUESTION_ISSUES.includes(issue)) return res.status(422).json({ success: false, message: 'Invalid issue' });
		try {
			const run = await loadRun(req);
			const item: RunItem | undefined = run?.items?.[0];
			if (run?.mode !== 'bank' || !item?.lesson_id) return res.status(404).json({ success: false, message: 'Run not found' });
			const pool = (await pickedPools(database, null as any, [item])).get(item.lesson_id);
			const details = pool ? bankIssueQuestion(pool, item, langOf(req.body?.lang)) : null;
			if (!details) return res.status(409).json({ success: false, message: 'Question unavailable' });
			const { row, options, answer } = details;
			const start = Math.round(Number(row.start_time) * 1000) || 0;
			const end = Math.round(Number(row.end_time) * 1000);
			const pinned = item.bank_snapshot;
			const delivery: IssueDelivery = {
				channel: 'bank', run_id: run.id, pinned: !!pinned, format: item.format,
				lang: details.lang, version_hash: null,
				bank_revision: pinned?.revision == null ? null : { clip_id: item.clip_id, revision: pinned.revision },
				source: { type: 'clip', id: item.clip_id }, options,
				answer_id: options.find((o) => o.text === answer)?.id ?? '',
				submitted_option_id: options.find((o) => o.text === item.result?.answer)?.id ?? null,
				lines: pinned && row.transcript && end > start ? [{ start, end, text: row.transcript, tr: null }] : [],
			};
			await database('level_issues').insert({
				item_id: item.clip_id, user_id: learnerOf(req).userId, source: 'clip', issue,
				comment: String(req.body?.comment || '').trim().slice(0, 2000) || null,
				typed: item.result?.answer?.slice(0, 300) || null,
				question: details.question.slice(0, 1000), answer: answer.slice(0, 500),
				video_id: row.youtube_video_id || '', start_ms: start,
				end_ms: row.youtube_video_id && end > start ? end : null,
				delivery: JSON.stringify(delivery),
			});
			return res.json({ success: true });
		} catch (error) {
			return fail(res, 'Report bank question', error);
		}
	});

}

/** Builds the function that ends a bank run and the helpers its routes share */
export function bankKit(context: any) {
	const { database } = context;
	/** The end of one sentence: kept as done when right, Xu the first time it is right, its answer and explanation */
	async function finishBank(req: any, learner: ReturnType<typeof learnerOf>, run: any, first: boolean) {
		const items: RunItem[] = run.items || [];
		const correct = !!items[0]?.result?.correct;
		const coins = { added: 0, balance: null as number | null };
		if (learner.userId && first && run.clip_id) {
			const old = await database('practice_clip_progress').where({ user_id: learner.userId, clip_id: run.clip_id }).first();
			await database('practice_clip_progress').insert({
				user_id: learner.userId, clip_id: run.clip_id, right_once: correct, plays: 1,
				first_right_at: correct ? database.fn.now() : null, last_played_at: database.fn.now(),
			}).onConflict(['user_id', 'clip_id']).merge({
				plays: database.raw('practice_clip_progress.plays + 1'), last_played_at: database.fn.now(),
				...(correct ? { right_once: true, first_right_at: old?.first_right_at || database.fn.now() } : {}),
			});
			// Xu once per sentence ever, for the first time it is heard right
			if (correct) {
				const won = await earnCoins(database, learner.userId, { reason: 'bank', amount: BANK.earn, dedupe: `bank:${run.clip_id}` });
				coins.added += won.added;
				coins.balance = won.coins;
			}
		}
		const [it] = run.clip_id ? await loadBankItems(database, { clipId: run.clip_id }) : [];
		const info = it ? await bankNext(req, it) : null;
		const review = reviewOfRun(items, await pickedPools(database, null as any, items), null);
		return { mode: 'bank' as const, correct, coins, card: info?.card || null, next: info?.next || null, review };
	}

	/** The sentence after this one that the learner can open; with the list's filters (rule, level, show) it stays inside them */
	async function bankNext(req: any, it: BankItem) {
		const all = await loadBankItems(database);
		const ctx = await bankCtx(req, all.map((x) => x.id));
		const rule = String(req.query?.rule || '');
		const level = Math.floor(Number(req.query?.level)) || 0;
		const show = String(req.query?.show || '');
		const source = String(req.query?.source || '');
		const ok = (x: BankItem) => {
			const c = bankCardOf(x, ctx);
			return !c.locked && (!rule || c.rule.slug === rule) && (!level || c.level === level) && (show !== 'todo' || !c.done) && (!source || (source === 'bank') === c.own);
		};
		const next = all.find((x) => x.n > it.n && ok(x)) || all.find((x) => x.n !== it.n && ok(x)) || null;
		return { card: bankCardOf(it, ctx), next: next ? next.id : null };
	}

	/** What this learner may open, has done and others did, for a set of sentences */
	async function bankCtx(req: any, clipIds: string[]) {
		const learner = learnerOf(req);
		const [unlocks, mine, others, active] = await Promise.all([
			learner.userId ? database('practice_video_unlocks').select('practice_id').where('user_id', learner.userId) : [],
			learner.userId && clipIds.length ? database('practice_clip_progress').select('clip_id').where({ user_id: learner.userId, right_once: true }).whereIn('clip_id', clipIds) : [],
			clipIds.length ? database('practice_clip_progress').select('clip_id').count('* as n').whereIn('clip_id', clipIds).groupBy('clip_id') : [],
			learner.key && clipIds.length ? database('listening_runs').select('clip_id').where({ learner_key: learner.key, mode: 'bank', status: 'active' }).whereIn('clip_id', clipIds) : [],
		]);
		return {
			userId: learner.userId,
			unlocked: new Set<string>(unlocks.map((u: any) => u.practice_id)),
			done: new Set<string>(mine.map((m: any) => m.clip_id)),
			learners: new Map<string, number>(others.map((o: any) => [o.clip_id, Number(o.n)])),
			active: new Set<string>(active.map((r: any) => r.clip_id)),
		};
	}
	type BankCtx = Awaited<ReturnType<typeof bankCtx>>;

	/** One sentence as a card, for this learner */
	function bankCardOf(it: BankItem, ctx: BankCtx) {
		const locked = it.is_premium && !ctx.unlocked.has(it.practice_id) && !freeBeta();
		return {
			id: it.id, n: it.n,
			video: { short_id: it.video_short_id, title: it.video_title },
			rule: { slug: it.skill_slug, name: it.skill_name },
			difficulty: it.difficulty,
			level: Number(it.level),
			/** Written for the bank (a hidden lesson of kind 'bank'), not taken from a lesson */
			own: it.lesson_kind === 'bank',
			is_premium: it.is_premium, locked,
			/** Xu to open its video now (0: open): all the video's sentences open together */
			price: locked ? bankPrice(it) : 0,
			blocked: locked && !ctx.userId ? ('LOGIN_REQUIRED' as const) : null,
			done: ctx.done.has(it.id),
			learners: ctx.learners.get(it.id) || 0,
			resume: ctx.active.has(it.id),
		};
	}
	return { bankNext, finishBank, bankCtx, bankCardOf };
}
