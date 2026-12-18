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
import { answerOf, loadLessonGraph } from '../lib/lessons';
import {
	LESSON_TEST, acceptOf, drawLesson, drawMixed, drawTest, fitsLesson, fitsMixed, focusFits, isRight, triesFor, passed,
	practiceOf, reviewOfValue, summaryOf, targetOf,
	weakestForms, withRetry, type PoolClip, type RunItem,
} from '../lib/runs';
import { REVIEW } from '../lib/review';
import { COIN, CoinError, earnCoins, payRetest, streakDayXu, type CoinReason } from '../lib/gems/coins';
import { goalRunOf, lessonXp, recordPractice, vnDay, DEFAULT_GOAL } from '../lib/gems/xp';
import { recordAnswers } from '../lib/level/ability';
import { namedMoves } from '../lib/level/levelQuestions';
import { langOf } from '../lib/extensive';
import { mistakeOf, type Mistake } from '../lib/mistakes';
import { normalizeAnswer } from './engagementRoutes';
import { subsOf } from '../lib/subs';
import { scoreOf } from '../lib/gems/challenges';
import { canAfford, playStar, starCheck, starStakes, starSummary, starsUsed } from '../lib/gems/stars';
import { gemsOn } from '../lib/growth/growthConfig';
import { takeItem, useItem } from '../lib/gems/chests';
import { onAnswer as cardsOnAnswer } from '../lib/cards';
import { lessonTranslations, registerLearner } from './lessonRoutes';
import { challengeKit } from './runChallengeRoutes';
import { bankKit } from './runPracticeRoutes';
import { makeRunKit, learnerOf, badKey, poolOf, poolsOf, revealedClip, contrastOf, reviewOfRun, answeredClips, runOut, type Mode } from './runKit';

/** Lesson runs, skip-ahead and rule tests, answering and finishing a run */
export function registerRunLessonRoutes(router: any, context: any) {
	const { database, logger } = context;
	const { fail, coinFail, loadRun, metOf, openRun } = makeRunKit(context);
	const { finishChallenge } = challengeKit(context);
	const { finishBank } = bankKit(context);

	// ── A lesson ──────────────────────────────────────────────────────────
	router.post('/listening-lab/lessons/:key/runs', async (req: any, res: any) => {
		const lessonKey = String(req.params.key || '');
		if (badKey(lessonKey)) return res.status(400).json({ success: false, message: 'Invalid lesson key' });
		const learner = learnerOf(req);
		if (!learner.key) return res.status(400).json({ success: false, message: 'anonymous_id needed' });
		try {
			const g = await loadLessonGraph(req, context);
			const lesson = g.findLesson(lessonKey);
			if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });
			if (g.isLocked(lesson)) {
				return res.status(403).json({ success: false, code: 'PREMIUM_REQUIRED', price: COIN.unlock[lesson.kind || 'pattern'] ?? COIN.unlock.pattern });
			}
			const ruleBy = g.ruleLockedBy(g.skillOf(lesson));
			if (ruleBy) return res.status(403).json({ success: false, code: 'RULE_LOCKED', by: { name: ruleBy.name, slug: ruleBy.slug } });
			if (g.isOrderLocked(lesson)) return res.status(403).json({ success: false, code: 'ORDER_LOCKED' });
			const pool = await poolOf(database, g, lesson);
			const written = await database('listening_lessons').select('practice', 'review_of', 'practice_shuffle').where('id', lesson.id).first();
			// A review lesson: the pool clips of the lessons it reviews (published ones), mixed
			const reviewed = lesson.kind === 'mixed' ? reviewOfValue(written?.review_of).filter((id) => id !== lesson.id && g.lessonById.has(id)) : [];
			if (reviewed.length) {
				const pools = await poolsOf(database, g, reviewed);
				const forms = [...pools.values()].map((p) => ({ lessonId: p.lesson.id, clips: p.clips }));
				const ids = [...pool.byId.keys(), ...forms.flatMap((f) => f.clips.map((c) => c.id))];
				const has = (clipId: string, lessonId?: string) => (lessonId ? !!pools.get(lessonId)?.byId.has(clipId) : pool.byId.has(clipId));
				// The steps the team set, those whose clip is still there (unpublished since: left out)
				const known = new Set(ids);
				const script = practiceOf(written?.practice).filter((s) => known.has(s.clip_id));
				// Clips the lessons reviewed use in their practice come last: heard there already
				const practiced = new Set((await database('listening_lessons').select('practice').whereIn('id', reviewed))
					.flatMap((r: any) => practiceOf(r.practice).map((s) => s.clip_id)));
				const run = await openRun(learner, 'learn', { lesson_id: lesson.id, skill_id: lesson.skill_id },
					async () => drawMixed(forms, pool.clips, await metOf(learner.userId, ids), Math.random, script, practiced),
					{ restart: !!req.body?.restart, valid: (items) => fitsMixed(items, has, script) });
				if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON', message: 'This lesson has no clip to play yet' });
				return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
			}
			const script = practiceOf(written?.practice);
			const shuffled = !!written?.practice_shuffle;
			// A run left halfway is taken up again, unless the lesson changed since: then it starts over
			const run = await openRun(learner, 'learn', { lesson_id: lesson.id, skill_id: lesson.skill_id },
				async () => drawLesson(pool.clips, await metOf(learner.userId, [...pool.byId.keys()]), Math.random, script, { shuffle: shuffled }),
				{ restart: !!req.body?.restart, valid: (items) => fitsLesson(items, script, (id) => pool.byId.has(id), shuffled) });
			if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON', message: 'This lesson has no clip to play yet' });
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			return fail(res, 'Start run', error);
		}
	});

	// ── Skip-ahead test of one lesson ─────────────────────────────────────
	router.post('/listening-lab/lessons/:key/test', async (req: any, res: any) => {
		const lessonKey = String(req.params.key || '');
		if (badKey(lessonKey)) return res.status(400).json({ success: false, message: 'Invalid lesson key' });
		const learner = learnerOf(req);
		if (!learner.userId) return res.status(401).json({ success: false, code: 'LOGIN_REQUIRED' });
		try {
			const g = await loadLessonGraph(req, context);
			const lesson = g.findLesson(lessonKey);
			if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });
			if (g.isLocked(lesson)) return res.status(403).json({ success: false, code: 'PREMIUM_REQUIRED' });
			// A lesson's test skips that lesson, not the rules before it
			const ruleBy = g.ruleLockedBy(g.skillOf(lesson));
			if (ruleBy) return res.status(403).json({ success: false, code: 'RULE_LOCKED', by: { name: ruleBy.name, slug: ruleBy.slug } });
			const pool = await poolOf(database, g, lesson);
			// A review lesson is skipped by a test on the lessons it reviews
			const written = await database('listening_lessons').select('review_of', 'trap_draw').where('id', lesson.id).first();
			const reviewed = lesson.kind === 'mixed' ? reviewOfValue(written?.review_of).filter((id) => id !== lesson.id && g.lessonById.has(id)) : [];
			const pools = reviewed.length ? await poolsOf(database, g, reviewed) : new Map([[lesson.id, pool]]);
			const forms = [...pools.values()].map((p) => ({ lessonId: p.lesson.id, clips: p.clips }));
			const ids = forms.flatMap((f) => f.clips.map((c) => c.id));
			// The traps the team wants in this lesson's test (trap_draw, 1 by default)
			const traps = written?.trap_draw == null ? 1 : Math.max(0, Math.min(3, Number(written.trap_draw) || 0));
			const run = await openRun(learner, 'lesson_test', { lesson_id: lesson.id, skill_id: lesson.skill_id },
				async () => drawTest(forms, LESSON_TEST.size, await metOf(learner.userId, ids), Math.random, traps),
				{ valid: (items) => items.every((it) => !!pools.get(it.lesson_id || lesson.id)?.byId.has(it.clip_id)) });
			if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON' });
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			return fail(res, 'Start lesson test', error);
		}
	});

	// ── The rule's test: skip it, or its final test ───────────────────────
	router.post('/listening-lab/skills/:slug/test', async (req: any, res: any) => {
		const slug = String(req.params.slug || '');
		if (badKey(slug)) return res.status(400).json({ success: false, message: 'Invalid skill' });
		const learner = learnerOf(req);
		if (!learner.userId) return res.status(401).json({ success: false, code: 'LOGIN_REQUIRED' });
		try {
			const g = await loadLessonGraph(req, context);
			const skill = g.skills.find((s) => s.slug === slug);
			if (!skill) return res.status(404).json({ success: false, message: 'Skill not found' });
			const open = (g.lessonsBySkill.get(skill.id) || []).filter((l) => !g.isLocked(l));
			if (!open.length) return res.status(403).json({ success: false, code: 'PREMIUM_REQUIRED' });
			// The final test of a rule is taken once every lesson is done
			const allDone = open.every((l) => g.done.has(l.id));
			if (!allDone) return res.status(403).json({ success: false, code: 'FINISH_LESSONS_FIRST' });
			// A rule waits its turn on the path
			const ruleBy = g.ruleLockedBy(skill);
			if (ruleBy) return res.status(403).json({ success: false, code: 'RULE_LOCKED', by: { name: ruleBy.name, slug: ruleBy.slug } });

			const today = vnDay();
			const active = await database('listening_runs').where({ user_id: learner.userId, mode: 'skill_test', skill_id: skill.id, status: 'active' }).first('id');
			if (!active) {
				// One go a day is free; another costs Xu
				const dayStart = (await database.raw(`SELECT (?::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS t`, [today])).rows[0].t;
				const goes = Number((await database('listening_runs')
					.where({ user_id: learner.userId, mode: 'skill_test', skill_id: skill.id }).where('started_at', '>=', dayStart)
					.count('* as n').first())?.n) || 0;
				if (goes > 0) {
					if (!req.body?.pay) return res.status(402).json({ success: false, code: 'RETEST_COSTS', price: COIN.retest });
					await payRetest(database, learner.userId, skill.id, goes, today);
				}
			}

			const settings = await database('listening_skills').select('test_size').where('id', skill.id).first();
			const pools = await poolsOf(database, g, open.map((l) => l.id));
			const allIds = [...pools.values()].flatMap((p) => [...p.byId.keys()]);
			const run = await openRun(learner, 'skill_test', { skill_id: skill.id, lesson_id: null },
				async () => drawTest([...pools.values()].map((p) => ({ lessonId: p.lesson.id, clips: p.clips })), Number(settings?.test_size) || 8, await metOf(learner.userId, allIds)));
			if (!run) return res.status(409).json({ success: false, code: 'EMPTY_LESSON' });
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			if (error instanceof CoinError) return coinFail(res, error);
			return fail(res, 'Start skill test', error);
		}
	});

	// ── A run ─────────────────────────────────────────────────────────────
	router.get('/listening-lab/runs/:id', async (req: any, res: any) => {
		try {
			const run = await loadRun(req);
			if (!run) return res.status(404).json({ success: false, message: 'Run not found' });
			const g = await loadLessonGraph(req, context);
			return res.json({ success: true, data: await runOut(database, g, run, gemsOn('stars', req.accountability)) });
		} catch (error) {
			return fail(res, 'Load run', error);
		}
	});

	router.post('/listening-lab/runs/:id/answer', async (req: any, res: any) => {
		const body = req.body || {};
		const learner = learnerOf(req);
		try {
			const out = await database.transaction(async (trx: any) => {
				const run = await loadRun(req, trx);
				if (!run) return { status: 404 as const };
				if (run.status !== 'active') return { status: 409 as const, code: 'RUN_CLOSED' };
				let items: RunItem[] = run.items || [];
				const position = Number(run.position) || 0;
				if (Number(body.position) !== position || !items[position] || items[position]!.result) {
					return { status: 409 as const, code: 'STALE_POSITION', position };
				}
				const item = items[position]!;
				const lessonId = item.lesson_id || run.lesson_id;
				const lessonRow = await trx('listening_lessons as l')
					.join('listening_skills as s', 's.id', 'l.skill_id')
					.join('listening_groups as g', 'g.id', 's.group_id')
					.select('l.id', 'l.text', 'l.is_premium', 'g.answer_mode').where('l.id', lessonId).first();
				const clipRow = await trx('listening_clips').where('id', item.clip_id).first();
				if (!lessonRow || !clipRow) return { status: 409 as const, code: 'CLIP_GONE' };

				const snapshot = run.mode === 'bank' ? item.bank_snapshot : undefined;
				const graded = snapshot?.row ?? clipRow;
				const answer = answerOf(graded, snapshot?.lesson.text ?? lessonRow.text, snapshot?.answer_mode ?? lessonRow.answer_mode);
				const clip: PoolClip = {
					id: graded.id, role: graded.role, answer, focus: String(graded.focus_text || '').trim() || null,
					difficulty: graded.difficulty, forced: graded.answer_format, hasChoices: true,
					accept: acceptOf(graded.accept_also),
				};
				const given = String(body.answer ?? '').slice(0, 255);
				const hint = body.hint === true;
				const correct = !hint && isRight(clip, item.format, given);
				const trap = clipRow.role === 'trap';
				// Ngôi sao: a bet on this answer (lib/gems/stars.ts). One try, no hearts; the purse must cover what it can lose.
				let starWorth = 0;
				let starLose = 0;
				// Items that go with a star: a gold star (x3 when right) and a shield (a miss costs nothing); each is used up with the star
				let goldRow: any = null;
				let shieldRow: any = null;
				if (body.star) {
					if (body.star !== 'normal' && body.star !== 'gold') return { status: 409 as const, code: 'STAR_KIND' };
					const check = starCheck({ on: gemsOn('stars', req.accountability), userId: learner.userId, mode: run.mode, phase: item.phase, tries: Number(item.tries) || 0, used: await starsUsed(trx, run.id), perRun: COIN.star.perRun + (Number(run.extra_stars) || 0) });
					if (!check.ok) return { status: 409 as const, code: check.code };
					if (!clipRow.star_on) return { status: 409 as const, code: 'STAR_CLIP' };
					// Answered before: the answer was shown then, so the bet would be sure
					if ((await answeredClips(trx, learner.userId!, [item.clip_id])).size) return { status: 409 as const, code: 'STAR_SEEN' };
					const stakes = starStakes(clipRow, item.format);
					starWorth = stakes.win;
					starLose = stakes.lose;
					if (!(await canAfford(trx, learner.userId!, starLose))) return { status: 409 as const, code: 'STAR_POOR' };
					if (body.star === 'gold') {
						goldRow = await takeItem(trx, learner.userId!, 'gold_star');
						if (!goldRow) return { status: 409 as const, code: 'STAR_NO_ITEM' };
					}
					if (body.shield === true) {
						shieldRow = await takeItem(trx, learner.userId!, 'shield');
						if (!shieldRow) return { status: 409 as const, code: 'STAR_NO_ITEM' };
					}
				}
				// What a wrong answer says about what was heard; a line the team wrote for that wrong choice wins
				let mistake: Mistake | null = null;
				if (!correct && !hint) {
					let why: Record<string, string> = {};
					if (run.mode === 'learn' && run.lesson_id && (item.phase === 'practice' || item.phase === 'retry')) {
						const written = await trx('listening_lessons').select('practice').where('id', run.lesson_id).first();
						why = practiceOf(written?.practice).find((s) => s.clip_id === item.clip_id)?.why || {};
					}
					mistake = mistakeOf(item.format === 'type' ? answer : targetOf(clip), given, why);
					// Picked from tiles or choices, not spelt: a near word is the wrong word, not a spelling slip
					if (mistake?.kind === 'typo' && item.format !== 'type' && item.format !== 'gap') mistake = { ...mistake, kind: 'word' };
				}
				const listens = Math.max(1, Math.min(20, Math.round(Number(body.listens) || 1)));
				const timeMs = Number.isFinite(body.time_ms) ? Math.max(0, Math.min(3_600_000, Math.round(body.time_ms))) : null;
				// A wrong typed answer with a heart left: tried again, the answer not shown yet
				const tries = (Number(item.tries) || 0) + 1;
				const again = !correct && !hint && !starWorth && tries < triesFor(run.mode, item.format, item.phase);
				// Level system: only the first try at a clip says what the ear got (a review is a memory, not a new place)
				const record = tries === 1 ? { clipId: item.clip_id, right: correct, assisted: hint || body.slow === true || run.mode === 'review' } : null;
				const attempt = (final: boolean) => learner.userId && trx('listening_attempts').insert({
					id: trx.raw('gen_random_uuid()'), user_id: learner.userId, clip_id: item.clip_id, lesson_id: lessonId,
					answer: hint ? '[REVEALED]' : given, is_correct: correct, attempt_number: tries, listen_count: listens,
					mode: 'phrase', run_id: run.id, phase: item.phase, format: item.format,
					used_slow: body.slow === true, used_hint: hint && final,
					time_ms: timeMs,
					date_created: trx.fn.now(),
				});
				if (again) {
					items[position] = { ...item, tries };
					await trx('listening_runs').where('id', run.id).update({ items: JSON.stringify(items), date_updated: trx.fn.now() });
					await attempt(false);
					return {
						status: 200 as const, again: true, lessonId: lessonId as string, first: false, record,
						data: { correct: false, again: true, hearts: triesFor(run.mode, item.format, item.phase) - tries, position, total: items.length, mistake },
					};
				}
				items[position] = { ...item, tries: tries - 1, result: { correct, answer: given, listens, slow: body.slow === true, hint, time_ms: timeMs, mistake, trap } };
				const before = items.length;
				// A missed practice item comes back once; tests and reviews count every answer as given
				if (!correct && run.mode === 'learn') items = withRetry(items, position, focusFits(clip) ? 'gap' : 'type');

				await trx('listening_runs').where('id', run.id).update({
					items: JSON.stringify(items), position: position + 1, date_updated: trx.fn.now(),
				});
				if (learner.userId) {
					await attempt(true);
					if (run.mode === 'learn') {
						await trx.raw(`
							INSERT INTO listening_progress (user_id, lesson_id, status, last_run_id) VALUES (?, ?, 'in_progress', ?)
							ON CONFLICT (user_id, lesson_id) DO UPDATE SET last_run_id = EXCLUDED.last_run_id, date_updated = now()
						`, [learner.userId, run.lesson_id, run.id]);
					}
				}
				// The star is settled with the answer: Kim cương won or lost, in the same transaction
				const star = starWorth
					? await playStar(trx, learner.userId!, { runId: run.id, clipId: item.clip_id, lessonId: lessonId as string, value: starWorth, lose: starLose, correct, hint, today: vnDay(), perRun: COIN.star.perRun + (Number(run.extra_stars) || 0), kind: goldRow ? 'gold' : 'normal', shielded: !!shieldRow })
					: null;
				// The gold star goes once the star is played; the shield only when it saved a loss
				if (star && goldRow) await useItem(trx, goldRow.id);
				if (star && shieldRow && star.shield_used) await useItem(trx, shieldRow.id);
				return {
					// The lesson learned (a review lesson's items come from the lessons it reviews)
					status: 200 as const, again: false, lessonId: (run.mode === 'learn' ? run.lesson_id : lessonId) as string, first: position === 0 && run.mode === 'learn', record,
					mode: run.mode as Mode, clipRow, clipLessonId: lessonId as string, lessonText: lessonRow.text as string, answerMode: lessonRow.answer_mode,
					snapshot,
					premiumLesson: !!lessonRow.is_premium, phase: item.phase as string, hinted: hint, listensUsed: listens,
					upcoming: items.filter((it, i) => i > position && !it.result).map((it) => it.clip_id),
					// A miss about the rule (the focus words): another word misheard is not what a trap shows
					aboutRule: !mistake || !clip.focus || (() => {
						const focus = new Set(normalizeAnswer(clip.focus!).split(' '));
						return `${mistake.heard} ${mistake.said}`.split(/\s+/).some((w) => w && focus.has(normalizeAnswer(w)));
					})(),
					data: {
						correct,
						expected: answer,
						focus: clip.focus,
						trap,
						// Why the rule does not apply here: shown once a trap is answered
						trap_reason: trap ? { vi: String(clipRow.trap_reason_vi || '').trim() || null, en: String(clipRow.trap_reason_en || '').trim() || null } : null,
						mistake,
						position: position + 1,
						total: items.length,
						retry_added: items.length > before,
						star,
						done: position + 1 >= items.length,
					},
				};
			});
			if (out.status === 404) return res.status(404).json({ success: false, message: 'Run not found' });
			if (out.status === 409) return res.status(409).json({ success: false, code: out.code, position: (out as any).position });

			// A failure here never loses the answer
			if (learner.userId && out.record) {
				const rec = await recordAnswers(database, learner.userId, [{ item: { source: 'clip', sourceId: out.record.clipId }, right: out.record.right, assisted: out.record.assisted }], { practice: true })
					.catch((e: any) => { logger?.error?.(`[level] clip answer: ${e?.message}`); return null; });
				// The page adds these up over the run and shows "Nối âm 62% → 65%" at its end
				if (rec?.moves.length) (out.data as any).skills = await namedMoves(database, rec.moves, langOf(req.body?.lang ?? req.query?.lang)).catch(() => []);
			}

			// A practice day (the streak); a learner counted once per lesson
			if (out.again) return res.json({ success: true, data: out.data });
			// Sự thật hay Thử thách: an open dare counts this answer; a learner low on Kim cuong counts toward the way back
			let card: any = null;
			if (learner.userId && gemsOn('cards', req.accountability)) {
				try {
					const c = await cardsOnAnswer(database, learner.userId, {
						correct: !!out.data.correct, hint: out.hinted, phase: out.phase, difficulty: out.clipRow.difficulty ?? null, listens: out.listensUsed,
						star: (out.data.star?.outcome as any) || null,
					}, { freeLesson: !out.premiumLesson });
					card = c.dare;
				} catch (error) {
					logger?.warn?.(`[cards] progress of ${learner.userId} not counted: ${String(error)}`);
				}
			}
			// A challenge says nothing until the end: right or wrong shows on the result screen
			if (out.mode === 'challenge') {
				if (learner.userId) {
					await recordPractice(database, learner.userId, { attempts: 1 });
				}
				return res.json({ success: true, data: { hidden: true, position: out.data.position, total: out.data.total, done: out.data.done } });
			}
			let rewards: any[] = [];
			if (learner.userId) {
				const won = await recordPractice(database, learner.userId, { attempts: 1 });
				rewards = won.rewards;
			}
			if (out.first && learner.key) await registerLearner(database, out.lessonId, learner.userId, learner.anonymousId).catch(() => false);
			// A trap answered right in a lesson or a review: Xu at once, once per clip a day
			const coins = { added: 0, balance: null as number | null };
			const learning = out.mode === 'learn' || out.mode === 'review';
			if (learner.userId && learning && out.data.trap && out.data.correct) {
				const today = vnDay();
				// The first time ever pays most; the same clip again, once a day, pays a little
				let r = await earnCoins(database, learner.userId, { reason: 'trap', amount: COIN.earn.trap, dedupe: `trap:${out.clipRow.id}`, lessonId: out.clipLessonId }, today);
				if (!r.wanted) r = await earnCoins(database, learner.userId, { reason: 'trap', amount: COIN.earn.trapAgain, dedupe: `trap:${out.clipRow.id}:${today}`, lessonId: out.clipLessonId }, today);
				coins.added = r.added;
				coins.balance = r.coins;
			}
			// Another clip of the lesson to hear next to this one: a trap after a missed rule, the rule after a trap
			const contrast = learning && (out.data.trap || (!out.data.correct && out.aboutRule))
				? await contrastOf(database, out.clipRow, out.data.trap, out.upcoming)
				: null;
			// What the clip's lines mean, in the page's language (body.locale): shown now it is answered
			const subs = await subsOf(database, out.clipRow.id, body.locale).catch(() => null);
			const clip = await revealedClip(database, out.clipRow.id, out.clipLessonId, out.lessonText, out.answerMode, out.snapshot).catch(() => null);
			return res.json({ success: true, data: { ...out.data, rewards, coins, contrast, subs, clip, card } });
		} catch (error) {
			return fail(res, 'Answer', error);
		}
	});

	// ── Finish ────────────────────────────────────────────────────────────
	/** Lessons of a rule a learner has done or skipped, kept on their rule progress */
	const refreshSkillProgress = (trx: any, userId: string, skillId: string, patch: Record<string, any> = {}) => trx.raw(`
		INSERT INTO listening_skill_progress (user_id, skill_id, lessons_done, status, mastered_at, last_test_run_id, date_updated)
		SELECT ?, ?, COUNT(*), coalesce(?::varchar, 'learning'), ?::timestamptz, ?::uuid, now()
		FROM listening_progress p JOIN listening_lessons l ON l.id = p.lesson_id
		WHERE p.user_id = ? AND l.skill_id = ? AND p.status IN ('completed', 'tested_out')
		ON CONFLICT (user_id, skill_id) DO UPDATE SET
			lessons_done = EXCLUDED.lessons_done,
			status = CASE WHEN ?::varchar IS NULL THEN listening_skill_progress.status ELSE EXCLUDED.status END,
			mastered_at = coalesce(EXCLUDED.mastered_at, listening_skill_progress.mastered_at),
			last_test_run_id = coalesce(EXCLUDED.last_test_run_id, listening_skill_progress.last_test_run_id),
			date_updated = now()
	`, [userId, skillId, patch.status ?? null, patch.mastered_at ?? null, patch.last_test_run_id ?? null, userId, skillId, patch.status ?? null]);

	/** A lesson skipped by a test: tested out (a lesson already learned stays completed), reviewed in a week */
	const testOut = async (trx: any, userId: string, lessonId: string, runId: string) => {
		await trx.raw(`
			INSERT INTO listening_progress (user_id, lesson_id, status, completed_at, last_run_id, date_updated)
			VALUES (?, ?, 'tested_out', now(), ?, now())
			ON CONFLICT (user_id, lesson_id) DO UPDATE SET
				status = CASE WHEN listening_progress.status = 'completed' THEN 'completed' ELSE 'tested_out' END,
				completed_at = coalesce(listening_progress.completed_at, now()), last_run_id = EXCLUDED.last_run_id, date_updated = now()
		`, [userId, lessonId, runId]);
		await trx.raw(`
			INSERT INTO review_cards (user_id, kind, ref_id, due, source) VALUES (?, 'form', ?, now() + (? || ' days')::interval, 'tested_out')
			ON CONFLICT (user_id, kind, ref_id) DO NOTHING
		`, [userId, lessonId, REVIEW.testedOutDays]);
	};

	// The learner's last finished go at a lesson: a lesson done and opened again shows that result (POST /runs/:id/finish
	// on it only reads: nothing is paid twice), not a new start
	router.get('/listening-lab/lessons/:key/last-run', async (req: any, res: any) => {
		const key = String(req.params.key || '');
		if (badKey(key)) return res.status(400).json({ success: false, message: 'Invalid lesson key' });
		const learner = learnerOf(req);
		if (!learner.key) return res.json({ success: true, data: null });
		try {
			const g = await loadLessonGraph(req, context);
			const lesson = g.findLesson(key);
			if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });
			const run = await database('listening_runs').select('id').where({ learner_key: learner.key, lesson_id: lesson.id, mode: 'learn', status: 'finished' }).orderBy('finished_at', 'desc').first();
			return res.json({ success: true, data: run ? { id: run.id } : null });
		} catch (error) {
			return fail(res, 'Last run', error);
		}
	});

	router.post('/listening-lab/runs/:id/finish', async (req: any, res: any) => {
		const learner = learnerOf(req);
		try {
			const closed = await database.transaction(async (trx: any) => {
				const run = await loadRun(req, trx);
				if (!run) return { status: 404 as const };
				const summary = summaryOf(run.items || []);
				if (!summary.finished) return { status: 409 as const, code: 'NOT_FINISHED' };
				let ok = true;
				if (run.mode === 'lesson_test' || run.mode === 'skill_test') {
					const s = await trx('listening_skills').select('pass_ratio').where('id', run.skill_id).first();
					ok = passed(run.items, Number(s?.pass_ratio) || 0.8);
				}
				if (run.mode === 'challenge') {
					const c = await trx('listening_challenges').select('pass_score').where('id', run.challenge_id).first();
					ok = scoreOf(run.items || [], Number(c?.pass_score) || 7).passed;
				}
				const first = run.status === 'active';
				if (first) await trx('listening_runs').where('id', run.id).update({ status: 'finished', passed: ok, finished_at: trx.fn.now(), date_updated: trx.fn.now() });
				return { status: 200 as const, run, summary, first, ok: first ? ok : !!run.passed };
			});
			if (closed.status === 404) return res.status(404).json({ success: false, message: 'Run not found' });
			if (closed.status === 409) return res.status(409).json({ success: false, code: closed.code });
			const { run, summary } = closed;
			const mode = run.mode as Mode;
			if (mode === 'challenge') return res.json({ success: true, data: await finishChallenge(req, learner, run, closed.first) });
			if (mode === 'bank') return res.json({ success: true, data: await finishBank(req, learner, run, closed.first) });
			const items: RunItem[] = run.items || [];

			const xp = { total: 0, kind: null as string | null };
			const coins = { added: 0, missed: 0, balance: null as number | null };
			let rewards: any[] = [];
			const userId = learner.userId;
			const today = vnDay();
			const earn = async (reason: CoinReason, amount: number, dedupe: string, lessonId: string | null = null) => {
				if (!userId || amount <= 0) return null;
				const r = await earnCoins(database, userId, { reason, amount, dedupe, lessonId }, today);
				coins.added += r.added;
				if (r.wanted > r.added) coins.missed += r.wanted - r.added;
				coins.balance = r.coins;
				return r;
			};
			const addXp = async (won: { xp: number; rewards: any[]; kind?: string | null }, kind: string | null = null) => {
				xp.total += won.xp;
				xp.kind = won.kind ?? (won.xp ? kind : xp.kind);
				rewards = [...rewards, ...won.rewards];
			};

			if (userId && closed.first) {
				if (mode === 'learn') {
					await database.transaction(async (trx: any) => {
						await trx.raw(`
							INSERT INTO listening_progress (user_id, lesson_id, status, score, completed_at, last_run_id, date_updated)
							VALUES (?, ?, 'completed', ?, now(), ?, now())
							ON CONFLICT (user_id, lesson_id) DO UPDATE SET
								status = 'completed', score = EXCLUDED.score, last_run_id = EXCLUDED.last_run_id,
								completed_at = COALESCE(listening_progress.completed_at, EXCLUDED.completed_at), date_updated = now()
						`, [userId, run.lesson_id, summary.total ? Math.round((summary.right / summary.total) * 100) : null, run.id]);
						// First review of this form tomorrow; a form already in review keeps its schedule.
						// A review lesson teaches no form of its own: the forms it mixed keep theirs.
						if (!items.some((it) => it.lesson_id)) {
							await trx.raw(`
								INSERT INTO review_cards (user_id, kind, ref_id, due, source) VALUES (?, 'form', ?, now() + interval '1 day', 'learned')
								ON CONFLICT (user_id, kind, ref_id) DO NOTHING
							`, [userId, run.lesson_id]);
						}
						await refreshSkillProgress(trx, userId, run.skill_id);
					});
					await addXp(await lessonXp(database, userId, run.lesson_id, summary.hinted, today));
					// Free lessons pay more than Premium ones: free is where Xu are earned
					const graph = await loadLessonGraph(req, context);
					const lessonRow = graph.lessonById.get(run.lesson_id);
					const paid = !!lessonRow && graph.isPremiumContent(lessonRow);
					// Kim cương only for a run really heard: enough answers right without a hint (a run clicked through on
					// hints pays nothing, and leaves the lesson's key unused for a real go later)
					const learned = summary.total > 0 && summary.right * 100 >= summary.total * COIN.earn.learnedPct;
					const first = learned ? await earn('lesson', paid ? COIN.earn.lessonPremium : COIN.earn.lesson, `lesson:${run.lesson_id}`, run.lesson_id) : null;
					if (learned && summary.perfect) await earn('perfect', paid ? COIN.earn.perfectPremium : COIN.earn.perfect, `perfect:${run.lesson_id}`, run.lesson_id);
					// A lesson done again still pays, much less: the first go of the day, then a little, at most replayLaterMax
					// a day per lesson (the key holds the count, so two finishes at once pay one)
					// ... and at most replayDayMax a day over all lessons (the same lessons again and again is not a way to earn)
					const replayToday = Number((await database('coin_events').where({ user_id: userId, reason: 'replay', day: today }).sum('amount as n').first())?.n) || 0;
					if (first && !first.wanted && replayToday < COIN.earn.replayDayMax) {
						const again = await earn('replay', COIN.earn.replay, `replay:${run.lesson_id}:${today}`, run.lesson_id);
						if (again && !again.wanted) {
							const later = Number((await database('coin_events').where({ user_id: userId, reason: 'replay', lesson_id: run.lesson_id, day: today }).count('* as n').first())?.n) || 0;
							// `later` counts the first go of the day too
							if (later - 1 < COIN.earn.replayLaterMax) await earn('replay', COIN.earn.replayLater, `replay:${run.lesson_id}:${today}:later${later}`, run.lesson_id);
						}
					}
				} else if (mode === 'lesson_test' && closed.ok) {
					await database.transaction(async (trx: any) => {
						await testOut(trx, userId, run.lesson_id, run.id);
						await refreshSkillProgress(trx, userId, run.skill_id);
					});
					await addXp(await recordPractice(database, userId, { xp: { reason: 'lesson_test', dedupe: `lesson_test:${run.lesson_id}`, lessonId: run.lesson_id } }, today), 'lesson_test');
				} else if (mode === 'skill_test' && closed.ok) {
					const g = await loadLessonGraph(req, context);
					const open = (g.lessonsBySkill.get(run.skill_id) || []).filter((l) => !g.isLocked(l));
					// Every lesson learned before: the final test makes the rule mastered; else it was skipped
					const learnedAll = open.every((l) => g.done.has(l.id) && !g.testedOut.has(l.id));
					await database.transaction(async (trx: any) => {
						for (const l of open) await testOut(trx, userId, l.id, run.id);
						await refreshSkillProgress(trx, userId, run.skill_id, { status: learnedAll ? 'mastered' : 'tested_out', mastered_at: new Date().toISOString(), last_test_run_id: run.id });
					});
					await addXp(await recordPractice(database, userId, { xp: { reason: 'skill_test', dedupe: `skill_test:${run.skill_id}` } }, today), 'skill_test');
					await earn('skill_test', COIN.earn.skillTest, `skill_test:${run.skill_id}`);
				}
				// Xu won on traps during this run (given at once, when answered): counted in the run's total
				if (mode === 'learn' || mode === 'review') {
					const won = await database('coin_events').where({ user_id: userId, reason: 'trap' }).where('created_at', '>=', run.started_at).sum('amount as n').first();
					coins.added += Number(won?.n) || 0;
				}
				// Today's goal reached: a coin bonus once a day
				const [day, user] = await Promise.all([
					database('user_daily_stats').select('xp').where({ user_id: userId, day: today }).first(),
					database('directus_users').select('daily_goal').where('id', userId).first(),
				]);
				if ((Number(day?.xp) || 0) >= (Number(user?.daily_goal) || DEFAULT_GOAL)) {
					// Xu for the day, more the longer the run of goal days; a bonus at 7, 30, 100, 365 (once ever)
					const run = await goalRunOf(database, userId, today);
					await earn('goal', streakDayXu(run), `goal:${today}`);
					const bonus = COIN.streakMilestone[run];
					if (bonus) await earn('streak_milestone', bonus, `streak_milestone:${run}`);
				}
			}

			const g = await loadLessonGraph(req, context);
			// How long it took: start to finish, or (a run left and taken up again later) the time
			// spent answering
			const wall = Date.now() - new Date(run.started_at).getTime();
			const timeMs = wall > 0 && wall <= 3_600_000 ? wall : summary.answer_ms;
			// The forms to work on: a failed test's, or the ones missed in a review lesson
			let weakest: any[] = [];
			if (((mode === 'lesson_test' || mode === 'skill_test') && !closed.ok) || (mode === 'learn' && items.some((it) => it.lesson_id))) {
				const trs = await lessonTranslations(database, weakestForms(items).map((w) => w.lessonId));
				weakest = weakestForms(items).slice(0, 3).flatMap((w) => {
					const l = g.lessonById.get(w.lessonId);
					if (!l) return [];
					const tr = (trs.get(l.id) || []).find((t: any) => t.title) as any;
					return [{ short_id: l.short_id, number: g.numberOf(l), title: tr?.title || null, missed: w.missed }];
				});
			}
			const skill = run.skill_id ? g.skillById.get(run.skill_id) : null;
			// A lesson's end shows each sentence heard, with the clip to play again and why (once per clip)
			let review: any[] = [];
			if (mode === 'learn') {
				const seen = new Set<string>();
				const once = items.filter((it) => (seen.has(it.clip_id) ? false : (seen.add(it.clip_id), true)));
				review = reviewOfRun(once, await poolsOf(database, g, once.map((it) => it.lesson_id || run.lesson_id)), run.lesson_id);
			}
			// What the run's Ngôi sao did: Kim cương won and lost, and the starred questions that were wrong (to hear again)
			const starsDone = await starSummary(database, run.id);
			return res.json({
				success: true,
				data: {
					mode, summary, time_ms: timeMs, passed: closed.ok, weakest, xp, coins, rewards, review,
					stars: starsDone.used ? starsDone : null,
					skill: skill ? { slug: skill.slug, name: skill.name } : null,
				},
			});
		} catch (error) {
			return fail(res, 'Finish run', error);
		}
	});
}
