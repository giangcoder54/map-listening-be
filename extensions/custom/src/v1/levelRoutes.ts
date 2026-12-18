/**
 * The Level path (web repo src/services/levelService.ts is the contract). Signed-in learners only.
 *
 *   GET  /level/today
 *   GET  /level/mistakes             the learner's mistakes in numbers (lib/level/mistakes.ts)
 *   GET  /level/session/:id
 *   POST /level/session/:id/answer   { question_id, option_id, listens, slow }   again with { question_id, found }: a missed meaning question found at a replay step
 *   POST /level/session/:id/stage    { stage }
 *   POST /level/session/:id/finish
 *   POST /level/session/:id/feel     { feel: easy | ok | hard }
 *   POST /level/session/:id/issue    { question_id, issue, comment?, typed? }  report a problem
 *   POST /level/session/:id/skip     { question_id }  leave out a question the learner reported
 *   POST /level/extra                one more session today, paid
 *   POST /level/buy      { date }    the session of an earlier day of this week, paid
 *   POST /level/move-down            the learner agrees the level is too high
 *   POST /level/found                { attempt_id, question_id, found }   an Extensive question missed, found at a replay step (1, 2; 3 = shown)
 *   POST /level/il-labels            { attempt_id, items: [{ key, kind, skill? }] }   the labels on Intensive misses, as miss causes
 *   GET  /level/test                 POST /level/test/skip
 *   POST /level/test/start           POST /level/test/buy
 *   POST /level/test/:id/answer      { question_id, option_id, listens }
 *   POST /level/test/:id/submit      GET /level/test/:id/result
 */
import { UUID_RE } from '../lib/lessons';
import { langOf } from '../lib/extensive';
import { LevelError } from '../lib/level/levelQuestions';
import { buySession, extraSession, finishSession, getSession, knownWord, reportQuestion, saveAnswer, saveFeel, saveStage, skipQuestion, today } from '../lib/level/levelSession';
import { mistakes } from '../lib/level/mistakes';
import { saveElFound, saveIlLabels } from '../lib/level/causes';
import { saveLookup } from '../lib/level/lookups';
import { buyTest, moveDown, reportTestQuestion, skipTest, saveTestAnswer, startTest, submitTest, testInfo, testResult } from '../lib/level/levelTest';

export function registerLevelRoutes(router: any, context: any) {
	const { database, logger } = context;
	type Handler = (userId: string, req: any, lang: string) => Promise<unknown>;
	const route = (what: string, handler: Handler) => async (req: any, res: any) => {
		const userId: string | null = req.accountability?.user ?? null;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		if (req.params?.id && !UUID_RE.test(String(req.params.id))) return res.status(404).json({ success: false, code: 'NOT_FOUND' });
		try {
			const data = await handler(userId, req, langOf(req.query?.lang ?? req.body?.lang));
			return res.json({ success: true, data: data ?? null });
		} catch (error: any) {
			if (error instanceof LevelError) return res.status(error.status).json({ success: false, code: error.code });
			logger?.error?.(`[level] ${what} failed: ${String(error?.stack || error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const id = (req: any) => String(req.params.id);

	router.get('/level/today', route('today', (u, _req, lang) => today(database, u, lang)));
	router.get('/level/mistakes', route('mistakes', (u, _req, lang) => mistakes(database, u, lang)));
	router.get('/level/session/:id', route('session', (u, req, lang) => getSession(database, u, id(req), lang)));
	router.post('/level/session/:id/answer', route('answer', (u, req) => saveAnswer(database, u, id(req), req.body || {})));
	router.post('/level/session/:id/known', route('known word', (u, req, lang) => knownWord(database, u, id(req), req.body || {}, lang)));
	router.post('/level/session/:id/stage', route('stage', (u, req) => saveStage(database, u, id(req), Math.round(Number(req.body?.stage)))));
	router.post('/level/session/:id/finish', route('finish', (u, req, lang) => finishSession(database, u, id(req), lang)));
	router.post('/level/session/:id/feel', route('feel', (u, req) => saveFeel(database, u, id(req), req.body?.feel)));

	router.post('/level/session/:id/skip', route('skip', (u, req) => skipQuestion(database, u, id(req), req.body || {})));
	router.post('/level/session/:id/issue', route('issue', (u, req) => reportQuestion(database, u, id(req), req.body || {})));

	router.post('/level/extra', route('extra', (u) => extraSession(database, u)));
	router.post('/level/buy', route('buy', (u, req) => buySession(database, u, req.body?.date)));
	router.post('/level/found', route('found', (u, req) => saveElFound(database, u, req.body)));
	router.post('/level/lookup', route('lookup', (u, req) => saveLookup(database, u, req.body)));
	router.post('/level/il-labels', route('il labels', (u, req) => saveIlLabels(database, u, req.body)));
	router.post('/level/move-down', route('move down', (u) => moveDown(database, u)));
	router.post('/level/test/skip', route('test skip', (u, _req, lang) => skipTest(database, u, lang)));
	router.get('/level/test', route('test', (u) => testInfo(database, u)));
	router.post('/level/test/start', route('test start', (u, _req, lang) => startTest(database, u, lang)));
	router.post('/level/test/buy', route('test buy', (u, _req, lang) => buyTest(database, u, lang)));
	router.post('/level/test/:id/answer', route('test answer', (u, req) => saveTestAnswer(database, u, id(req), req.body || {})));
	router.post('/level/test/:id/report', route('test report', (u, req) => reportTestQuestion(database, u, id(req), req.body || {})));
	router.post('/level/test/:id/submit', route('test submit', (u, req, lang) => submitTest(database, u, id(req), lang)));
	router.get('/level/test/:id/result', route('test result', (u, req, lang) => testResult(database, u, id(req), lang)));
}
