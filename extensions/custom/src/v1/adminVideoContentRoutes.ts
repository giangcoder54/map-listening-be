/**
 * The questions, lines and words of one video, listed and edited beside each other (admin > Video > one video). Rules: lib/videoContent.ts.
 * Admins and content editors.
 *
 *   GET /admin/library/videos/:id/items      ?part=questions|lines|words &page&q &todo=1 (lines: not translated yet)
 *   GET /admin/library/questions/:id         one question (learn_items.id) with its editable values
 *   PUT /admin/library/questions/:id         { expected, prompt?, options?, right?, explain?, answer?, accept_also? }
 *   PUT /admin/library/questions/:id/hidden  { hidden } stop or go on asking it in the daily session
 *   PUT /admin/library/meanings/:id          { short, expected } a word's Vietnamese meaning (lex_senses.id)
 *   GET /admin/library/lines/:id/uses        where a line shows. Saving a line: PUT /admin/lines/:id (adminLinesRoutes.ts)
 */
import { isStaff } from '../lib/staff';
import { UUID_RE } from '../lib/lessons';
import { ReportError } from '../lib/reports';
import { LevelError } from '../lib/level/levelQuestions';
import { PARTS, hideQuestion, lineUses, partCounts, questionOf, saveQuestion, saveWordMeaning, videoPart, type Part } from '../lib/videoContent';

export function registerAdminVideoContentRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, id: string) => Promise<unknown>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(404).json({ success: false, message: 'Không tìm thấy' });
		try { return res.json({ success: true, data: await h(req, id) }); } catch (e: any) {
			if (e instanceof ReportError || e instanceof LevelError) return res.status(e.status).json({ success: false, message: e.message });
			logger?.error?.(`[admin-video] ${req.method} ${req.path} failed: ${String(e?.stack || e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};

	router.get('/admin/library/videos/:id/items', staff(async (req, id) => {
		const part = PARTS.includes(req.query?.part) ? req.query.part as Part : 'questions';
		const [list, counts] = await Promise.all([
			videoPart(database, id, part, { page: Math.max(1, Math.round(Number(req.query?.page)) || 1), q: String(req.query?.q ?? '').trim().slice(0, 100), todo: req.query?.todo === '1' }),
			partCounts(database, id),
		]);
		return { ...list, counts, can_approve: !!req.accountability?.admin };
	}));
	router.get('/admin/library/questions/:id', staff((_req, id) => questionOf(database, id)));
	router.put('/admin/library/questions/:id', staff((req, id) => saveQuestion(database, id, req.body)));
	router.put('/admin/library/questions/:id/hidden', staff((req, id) => {
		if (typeof req.body?.hidden !== 'boolean') throw new ReportError('Thiếu lựa chọn', 400);
		return hideQuestion(database, id, req.body.hidden);
	}));
	router.put('/admin/library/meanings/:id', staff(async (req, id) => { await saveWordMeaning(database, id, String(req.body?.short ?? ''), String(req.body?.expected ?? '')); return null; }));
	router.get('/admin/library/lines/:id/uses', staff(async (_req, id) => ({ places: await lineUses(database, id) })));
}
