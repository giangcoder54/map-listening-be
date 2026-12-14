/**
 * Questions to look at again (lib/level/itemReview.ts). Editors.
 *
 *   GET /admin/review-questions        ?page=&min=5|10|20&hidden=1
 *   PUT /admin/review-questions/:id    { level: 1-9 } | { hidden: true | false } | { ok: true }
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { reviewItem, reviewList } from '../lib/level/itemReview';
import { LevelError } from '../lib/level/levelQuestions';

export function registerAdminReviewQuestionRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
			return await h(req, res);
		} catch (e: any) {
			if (e instanceof LevelError) return res.status(e.status).json({ success: false, message: e.status === 404 ? 'Không có câu này' : 'Level phải từ 1 đến 9', code: e.code });
			logger?.error?.(`[admin review questions] ${e?.message}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};

	router.get('/admin/review-questions', staff(async (req, res) => res.json({
		success: true,
		data: await reviewList(database, { page: Number(req.query?.page) || 1, min: Number(req.query?.min) || 10, hidden: req.query?.hidden === '1' }),
	})));
	router.put('/admin/review-questions/:id', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.id))) return res.status(404).json({ success: false, message: 'Không có câu này' });
		await reviewItem(database, String(req.params.id), req.body || {});
		return res.json({ success: true });
	}));
}
