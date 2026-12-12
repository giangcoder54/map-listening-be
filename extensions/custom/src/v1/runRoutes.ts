/**
 * Runs and gems. The routes are split by what they do:
 *   runLessonRoutes.ts     lesson runs, tests, answer, finish
 *   runChallengeRoutes.ts  weekly challenge
 *   runPracticeRoutes.ts   practice bank
 *   runWalletRoutes.ts     wallet, unlock, streak freeze
 *   runKit.ts              what they share (pools, run lookup, error replies)
 */
import { registerRunLessonRoutes } from './runLessonRoutes';
import { registerRunChallengeRoutes } from './runChallengeRoutes';
import { registerRunPracticeRoutes } from './runPracticeRoutes';
import { registerRunWalletRoutes } from './runWalletRoutes';

export function registerRunRoutes(router: any, context: any) {
	registerRunLessonRoutes(router, context);
	registerRunChallengeRoutes(router, context);
	registerRunPracticeRoutes(router, context);
	registerRunWalletRoutes(router, context);
}
