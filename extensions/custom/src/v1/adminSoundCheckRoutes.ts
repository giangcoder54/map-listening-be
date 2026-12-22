/**
 * "Nghe duyệt âm": questions a person listens to before the daily session asks them (lib/level/soundCheck.ts). Editors.
 *
 *   GET /admin/sound-checks        ?status=todo|clear|hard|unclear&page=
 *   PUT /admin/sound-checks/:id    { verdict: 'clear' | 'hard' | 'unclear' | null }   null = not listened to
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { saveSoundCheck, soundList } from '../lib/level/soundCheck';
import { LevelError } from '../lib/level/levelQuestions';

export function registerAdminSoundCheckRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
			return await h(req, res);
		} catch (e: any) {
			if (e instanceof LevelError) return res.status(e.status).json({ success: false, message: e.status === 404 ? 'Không có câu này' : 'Kết quả nghe không hợp lệ', code: e.code });
			logger?.error?.(`[admin sound checks] ${e?.message}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};

	router.get('/admin/sound-checks', staff(async (req, res) => res.json({
		success: true, data: await soundList(database, { status: req.query?.status, page: Number(req.query?.page) || 1 }),
	})));
	router.put('/admin/sound-checks/:id', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.id))) return res.status(404).json({ success: false, message: 'Không có câu này' });
		await saveSoundCheck(database, String(req.params.id), req.body?.verdict, req.accountability.user || null);
		return res.json({ success: true });
	}));
}
