/**
 * What waits for the team, one number per kind (admin > Việc cần làm). Read only; each row opens the screen that does the work.
 *
 *   GET /admin/todo   reports, drafts of lessons, transcript edits waiting, sounds and sentences to listen to, comments of learners;
 *                     support messages for admins only
 */
import { isStaff } from '../lib/staff';
import { reportCounts } from '../lib/reports';
import { exampleList } from '../lib/wordExamples';
import { soundList } from '../lib/level/soundCheck';

export function registerAdminTodoRoutes(router: any, context: any) {
	const { database, logger } = context;
	router.get('/admin/todo', async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try {
			const [reports, sound, examples, counts] = await Promise.all([
				reportCounts(database), soundList(database, { limit: 1 }), exampleList(database, { limit: 1 }),
				database.raw(`SELECT
					(SELECT count(*) FROM el_lessons WHERE status = 'draft')::int AS el_drafts,
					(SELECT count(*) FROM il_lessons WHERE status = 'draft')::int AS il_drafts,
					(SELECT count(*) FROM transcript_line_reviews WHERE resolved_at IS NULL)::int AS line_reviews,
					(SELECT v.youtube_video_id FROM transcript_line_reviews r JOIN video_lines l ON l.id = r.line_id JOIN source_videos v ON v.id = l.source_video_id
						WHERE r.resolved_at IS NULL ORDER BY r.created_at LIMIT 1) AS line_review_video,
					(SELECT count(*) FROM listening_feedback WHERE status = 'new')::int AS feedback,
					(SELECT count(*) FROM support_messages WHERE status = 'new')::int AS support`),
			]);
			const { support, ...rest } = counts.rows[0];
			return res.json({ success: true, data: { reports: reports.total, sound: sound.counts.todo, examples: examples.counts.todo, ...rest, ...(req.accountability?.admin ? { support } : {}) } });
		} catch (e: any) {
			logger?.error?.(`[admin-todo] failed: ${String(e?.stack || e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	});
}
