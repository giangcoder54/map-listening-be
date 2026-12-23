/**
 * "Câu ở video khác": sentences of other videos for a meaning, listened to before a review may play them
 * (lib/wordExamples.ts). Editors.
 *
 *   GET    /admin/word-examples          ?status=todo|use|no&q=&page=
 *   PUT    /admin/word-examples/:id      { verdict: 'use' | 'no' | null }   null = not listened to
 *   POST   /admin/word-examples/find     { sense_id, video? }   look for more sentences (video: a YouTube link or id)
 *   DELETE /admin/word-examples/:id      take the suggestion off the list; it can be found again
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { LineError } from '../lib/lines';
import { exampleList, saveExampleCheck, suggestExamples } from '../lib/wordExamples';

export function registerAdminWordExampleRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
			return await h(req, res);
		} catch (e: any) {
			if (e instanceof LineError) return res.status(e.status).json({ success: false, message: e.message });
			logger?.error?.(`[admin word examples] ${e?.message}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const none = (res: any) => res.status(404).json({ success: false, message: 'Không có câu này' });

	router.get('/admin/word-examples', staff(async (req, res) => res.json({
		success: true, data: await exampleList(database, { status: req.query?.status, q: req.query?.q, page: Number(req.query?.page) || 1 }),
	})));
	router.post('/admin/word-examples/find', staff(async (req, res) => {
		const sense = String(req.body?.sense_id || '');
		if (!UUID_RE.test(sense)) return none(res);
		const link = String(req.body?.video || '').trim();
		const video = link ? /(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/.exec(link)?.[1] ?? (/^[\w-]{11}$/.test(link) ? link : null) : undefined;
		if (video === null) return res.status(400).json({ success: false, message: 'Link YouTube không đúng' });
		if (video && !await database('source_videos').where('youtube_video_id', video).first('id')) return res.status(400).json({ success: false, message: 'Video này chưa có trong kho video' });
		return res.json({ success: true, data: { added: await suggestExamples(database, sense, { keep: 6, video }) } });
	}));
	router.put('/admin/word-examples/:id', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.id))) return none(res);
		await saveExampleCheck(database, String(req.params.id), req.body?.verdict, req.accountability.user || null);
		return res.json({ success: true });
	}));
	router.delete('/admin/word-examples/:id', staff(async (req, res) => {
		if (!UUID_RE.test(String(req.params.id))) return none(res);
		await saveExampleCheck(database, String(req.params.id), null, null);
		await database('lex_example_checks').where('id', req.params.id).delete();
		return res.json({ success: true });
	}));
}
