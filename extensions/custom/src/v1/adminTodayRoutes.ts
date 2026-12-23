/**
 * Who learnt today (Directus admins only: names and emails). Read only.
 *
 *   GET /admin/learners-today                 ?date=YYYY-MM-DD (default today, Vietnam) -> { day, counts, people[] }
 *   GET /admin/learners-today/:userId/before  ?date=  that learner's 30 days before it -> [{ day, log[] }]
 * What counts as learning, done or stopped: lib/learnersToday.ts.
 */
import { UUID_RE } from '../lib/lessons';
import { vnDay } from '../lib/days';
import { daysBefore, learnersOf } from '../lib/learnersToday';

export function registerAdminTodayRoutes(router: any, context: any) {
	const { database, logger } = context;
	const admin = (handler: (req: any, res: any, day: string) => Promise<any>) => async (req: any, res: any) => {
		if (!req.accountability?.admin) return res.status(403).json({ success: false, message: 'Admins only' });
		const day = String(req.query?.date || vnDay());
		if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || new Date(`${day}T00:00:00Z`).toJSON()?.slice(0, 10) !== day) return res.status(400).json({ success: false, message: 'Ngày không đúng' });
		try {
			return await handler(req, res, day);
		} catch (e: any) {
			logger?.error?.(`[admin-today] failed: ${String(e?.stack || e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	router.get('/admin/learners-today', admin(async (_req, res, day) => res.json({ success: true, data: await learnersOf(database, day) })));
	router.get('/admin/learners-today/:userId/before', admin(async (req, res, day) => {
		const id = String(req.params.userId);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false, message: 'Not found' });
		return res.json({ success: true, data: await daysBefore(database, id, day) });
	}));
}
