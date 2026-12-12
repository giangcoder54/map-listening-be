/**
 * The bell.
 *
 *   GET  /notifications        the newest 20 and how many are unread
 *   POST /notifications/read   mark all as read
 *
 * Notices are written by lib/notify.ts when something happens. A notice that comes from a date and not from an
 * event (retest_due) is written here, the first time the learner asks after that date: no nightly job needed.
 */
import { notify } from '../lib/notify';
import { levelNotices } from '../lib/level/levelNotices';

export function registerNotificationRoutes(router: any, context: any) {
	const { database, logger } = context;
	const learner = (h: (userId: string, res: any) => Promise<any>) => async (req: any, res: any) => {
		const userId = req.accountability?.user as string | undefined;
		if (!userId) return res.status(401).json({ success: false, message: 'Login' });
		try { return await h(userId, res); } catch (e: any) { logger?.error?.(`[notifications] ${String(e)}`); return res.status(500).json({ success: false, message: 'Server error' }); }
	};

	router.get('/notifications', learner(async (userId, res) => {
		const due = await database('learner_profile').where('user_id', userId).where('next_full_test_at', '<=', database.fn.now()).first('next_full_test_at');
		if (due) await notify(database, userId, 'retest_due', `retest:${new Date(due.next_full_test_at).toISOString()}`, {});
		await levelNotices(database, userId).catch((e: unknown) => logger?.error?.(`[notifications] level: ${String(e)}`));
		const rows = await database('notifications').where('user_id', userId).orderBy('created_at', 'desc').limit(20).select('id', 'kind', 'data', 'created_at', 'read_at');
		const [{ n }] = await database('notifications').where('user_id', userId).whereNull('read_at').count('* as n');
		return res.json({ success: true, data: {
			unread: Number(n),
			items: rows.map((r: any) => ({ id: r.id, kind: r.kind, data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data, created_at: r.created_at, read: !!r.read_at })),
		} });
	}));

	router.post('/notifications/read', learner(async (userId, res) => {
		await database('notifications').where('user_id', userId).whereNull('read_at').update({ read_at: database.fn.now() });
		return res.json({ success: true });
	}));
}
