/**
 * Learner reports, one screen for the three boxes (question, intensive, extensive). Plan: docs/plan-code-admin-moi.md
 *
 *   GET /admin/reports/count            how many wait (the red number in the admin menu)
 *   GET /admin/reports                  ?status=new|done &page: one row per question, `people` = how many reported it
 *   GET /admin/reports/:box/:id         everything the screen shows for one report (lib/reports.ts reportDetail)
 *   PUT /admin/reports/:box/:id         { action: none | fixed | later | stop | undo, keys?, note?, tech? }
 *   GET /admin/reports/:box/:id/uses    ?part=line|ask &line_id: where a fix would show (the "Đổi ở 3 nơi" list)
 *   PUT /admin/reports/:box/:id/fix     { line?, ask? } save what was edited in place and close (lib/reportFix.ts)
 */
import { isStaff } from '../lib/staff';
import { ReportError, closeReport, isBox, listReports, reportCounts, reportDetail } from '../lib/reports';
import { askNow, fixReport, placesOf } from '../lib/reportFix';
import { issueSource } from './adminTestRoutes';

export function registerAdminReportRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try { return await h(req, res); } catch (e: any) {
			if (e instanceof ReportError) return res.status(e.status).json({ success: false, message: e.message });
			logger?.error?.(`[admin-reports] ${req.method} ${req.path} failed: ${String(e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const missing = (res: any) => res.status(404).json({ success: false, message: 'Không có báo lỗi này' });

	router.get('/admin/reports/count', staff(async (_req, res) => res.json({ success: true, data: await reportCounts(database) })));

	router.get('/admin/reports', staff(async (req, res) => {
		const status = req.query?.status === 'done' ? 'done' : 'new';
		const page = Math.max(1, Math.round(Number(req.query?.page)) || 1);
		return res.json({ success: true, data: await listReports(database, status, page, 20) });
	}));

	/** Where the old editor of the thing reported lives: "Sửa" opens it until editing in place exists */
	const linkOf = async (box: string, id: string) => {
		if (box === 'intensive') { const r = await database('il_issues').where({ id }).first('lesson_id'); return r ? { path: '/admin/library', query: { tab: 'intensive', il: r.lesson_id } } : null; }
		if (box === 'extensive') {
			const r = await database('el_issues').where({ id }).first('lesson_id', 'delivery');
			return r ? { path: '/admin/library', query: { tab: 'extensive', el: r.lesson_id, ...(r.delivery?.question?.id ? { question: r.delivery.question.id } : {}) } } : null;
		}
		const issue = await database('level_issues').where({ id }).first('item_id', 'source', 'delivery');
		if (!issue) return null;
		const d = issue.delivery;
		if (d?.channel === 'bank' || d?.channel === 'sense' || d?.channel === 'review') return d?.source?.type === 'clip' ? issueSource(database, issue, { source: 'clip', source_id: d.source.id }) : null;
		const item = await database('learn_items').where('id', issue.item_id).first('source', 'source_id');
		return issueSource(database, issue, d?.source ? { source: d.source.type, source_id: d.source.id } : item);
	};

	router.get('/admin/reports/:box/:id', staff(async (req, res) => {
		const box = String(req.params.box), id = String(req.params.id);
		if (!isBox(box)) return missing(res);
		const data = await reportDetail(database, box, id);
		if (!data) return missing(res);
		const now = data.ask ? await askNow(database, box, id) : null;
		const asked = data.lines.filter((l: any) => l.asked).map((l: any) => l.line_id);
		const waiting = asked.length ? !!(await database('transcript_line_reviews').whereIn('line_id', asked).whereNull('resolved_at').first('id')) : false;
		return res.json({ success: true, data: { ...data, can_approve: !!req.accountability?.admin, waiting_review: waiting, ask: data.ask ? { ...data.ask, now: now?.values ?? null, why_not: now?.reason ?? null } : null, link: await linkOf(box, id) } });
	}));

	router.put('/admin/reports/:box/:id', staff(async (req, res) => {
		const box = String(req.params.box);
		if (!isBox(box)) return missing(res);
		const data = await closeReport(database, box, String(req.params.id), req.body, req.accountability?.user ?? null);
		return res.json({ success: true, data });
	}));

	router.get('/admin/reports/:box/:id/uses', staff(async (req, res) => {
		const box = String(req.params.box);
		if (!isBox(box)) return missing(res);
		const part = req.query?.part === 'line' ? 'line' : 'ask';
		return res.json({ success: true, data: { places: await placesOf(database, box, String(req.params.id), part, String(req.query?.line_id || '') || undefined) } });
	}));

	router.put('/admin/reports/:box/:id/fix', staff(async (req, res) => {
		const box = String(req.params.box), id = String(req.params.id);
		if (!isBox(box)) return missing(res);
		const detail = await reportDetail(database, box, id);
		if (!detail) return missing(res);
		const editable = detail.lines.filter((l: any) => l.asked && l.editable).map((l: any) => l.line_id);
		const data = await fixReport(database, box, id, req.body ?? {}, { id: req.accountability?.user ?? null, admin: !!req.accountability?.admin }, editable);
		return res.json({ success: true, data });
	}));
}
