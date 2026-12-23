/**
 * The shared lines of a video (docs/shared-transcript-spec.md) for the team: Library -> video -> tab "Transcript".
 *
 *   GET    /admin/videos/:id/lines?lang=    every line of the video: time, English, over-the-standard warnings, where it shows,
 *                                           its translation in `lang` (stale = the English changed since, hidden from learners),
 *                                           the lessons of the video, and whether the transcript changed after a hand edit
 *   GET    /admin/lines/stale?lang=         videos with stale translations, how many each
 *   PUT    /admin/lines/:id/sub             { lang, text, origin? 'ai' } the line's translation; empty removes it; the same
 *                                           text again marks a stale one as still right. AI text: POST /admin/subs/translate
 *   POST   /admin/videos/:id/lines          { after_ms?, text, start_ms, end_ms } a new line
 *   POST   /admin/videos/:id/lines/fill     the video's transcript copied in as lines (videos without lines yet)
 *   DELETE /admin/videos/:id/outdated       "seen": the transcript change no longer listed
 *   PUT    /admin/lines/:id                 { text?, start_ms?, end_ms?, expected?, subtitle? } through saveLine()
 *   DELETE /admin/lines/:id                 a line no Intensive sentence uses
 *
 * `:id` of a video is source_videos.id or its YouTube id.
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { tokens } from '../lib/intensive';
import { LINE_STD, LineError, lineWarnings, lockLine, previewLineEdit, queueLineEdit, resolveLineEdit, saveLine, saveLineSubtitle, subsOfLines, usedIn } from '../lib/lines';
import { aiConfigured } from '../lib/ai';

export function registerAdminLinesRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try {
			return await handler(req, res);
		} catch (error: any) {
			if (error instanceof LineError) return res.status(error.status).json({ success: false, message: error.message });
			logger?.error?.(`[admin-lines] ${req.method} ${req.path} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const videoOf = (key: string) => {
		if (UUID_RE.test(key)) return database('source_videos').select('id', 'title', 'youtube_video_id').where('id', key).first();
		if (/^[\w-]{11}$/.test(key)) return database('source_videos').select('id', 'title', 'youtube_video_id').where('youtube_video_id', key).first();
		return null;
	};

	const languages = () => database('languages').select('code', 'name').whereRaw("lower(code) NOT LIKE 'en%'").orderBy('code');
	const langOf = async (raw: unknown) => {
		const code = String(raw || 'vi-VN').trim();
		if (code.toLowerCase().startsWith('en') || !(await database('languages').where('code', code).first('code'))) throw new LineError('Ngôn ngữ không hợp lệ', 400);
		return code;
	};

	router.get('/admin/lines/stale', staff(async (req, res) => {
		const lang = await langOf(req.query?.lang);
		const { rows } = await database.raw(`SELECT sv.youtube_video_id AS video, sv.title, count(*)::int AS n
			FROM video_line_translations t JOIN video_lines vl ON vl.id = t.line_id JOIN source_videos sv ON sv.id = vl.source_video_id
			WHERE vl.kind = 'sentence' AND t.languages_code = ? AND t.source_hash <> md5(vl.text) GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 100`, [lang]);
		return res.json({ success: true, data: { lang, videos: rows } });
	}));

	router.put('/admin/lines/:id/sub', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id) || typeof req.body?.text !== 'string') return res.status(400).json({ success: false, message: 'Bad request' });
		const lang = await langOf(req.body?.lang);
		const origin = req.body.origin === 'ai' ? 'ai' : 'human';
		await database.transaction(async (trx: any) => {
			await lockLine(trx, id, req.body.expected);
			await saveLineSubtitle(trx, id, { lang, text: req.body.text, expectedText: req.body.expected_sub }, origin);
		});
		return res.json({ success: true, data: null });
	}));

	router.get('/admin/videos/:id/lines', staff(async (req, res) => {
		const v = await videoOf(String(req.params.id));
		if (!v) return res.status(404).json({ success: false, message: 'Not found' });
		const lang = await langOf(req.query?.lang);
		const [rows, il, el, outdated, trs] = await Promise.all([
			database('video_lines').select('id', 'start_ms', 'end_ms', 'text', 'origin', 'src_start_ms')
				.where({ source_video_id: v.id, kind: 'sentence' }).orderBy('start_ms'),
			database('il_lessons').select('id', 'title', 'status', 'start_ms', 'end_ms').where('source_video_id', v.id).orderBy('start_ms'),
			database('el_lessons').select('id', 'title', 'status', 'start_ms', 'end_ms').where('source_video_id', v.id).orderBy('start_ms'),
			database('video_lines_outdated').where('source_video_id', v.id).first('date_created'),
			// How many languages each line has, and how many of them are out of date (English edited since)
			database.raw(`SELECT t.line_id, count(*)::int AS n, count(*) FILTER (WHERE t.source_hash <> md5(vl.text))::int AS stale
				FROM video_line_translations t JOIN video_lines vl ON vl.id = t.line_id
				WHERE vl.source_video_id = ? AND vl.kind = 'sentence' GROUP BY 1`, [v.id]),
		]);
		const ids = rows.map((r: any) => r.id);
		const [used, subs, langs] = await Promise.all([usedIn(database, ids), subsOfLines(database, ids, lang, { stale: true }), languages()]);
		const trOf = new Map<string, any>(trs.rows.map((r: any) => [r.line_id, r]));
		const cut = new Map<number, number>();
		for (const r of rows) if (r.src_start_ms != null) cut.set(r.src_start_ms, (cut.get(r.src_start_ms) || 0) + 1);
		return res.json({ success: true, data: {
			video: v,
			lang, languages: langs, ai: aiConfigured(),
			outdated: outdated?.date_created || null,
			standard: LINE_STD,
			lessons: { intensive: il, extensive: el },
			lines: rows.map((r: any) => ({
				id: r.id, start_ms: r.start_ms, end_ms: r.end_ms, text: r.text, origin: r.origin,
				// one of the pieces of a transcript line cut to the standard when it was copied in
				cut: r.src_start_ms != null && (cut.get(r.src_start_ms) || 0) > 1,
				warnings: lineWarnings(r.text, r.start_ms, r.end_ms),
				used_in: used.get(r.id) || [],
				sub: subs.get(r.id) || null,
				translations: trOf.get(r.id) ? { n: trOf.get(r.id).n, stale: trOf.get(r.id).stale } : { n: 0, stale: 0 },
			})),
		} });
	}));

	router.post('/admin/videos/:id/lines', staff(async (req, res) => {
		const v = await videoOf(String(req.params.id));
		if (!v) return res.status(404).json({ success: false, message: 'Not found' });
		const text = String(req.body?.text || '').replace(/\s+/g, ' ').trim();
		const start = Math.round(Number(req.body?.start_ms));
		const end = Math.round(Number(req.body?.end_ms));
		if (!tokens(text).length) throw new LineError('Câu cần có chữ');
		if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end - start < LINE_STD.minMs) throw new LineError('Câu dài tối thiểu 0,6 giây');
		const [row] = await database('video_lines').insert({
			source_video_id: v.id, kind: 'sentence', start_ms: start, end_ms: end, text, origin: 'edit', verified: true,
		}).returning('id');
		return res.json({ success: true, data: { id: row.id, warnings: lineWarnings(text, start, end) } });
	}));

	router.post('/admin/videos/:id/lines/fill', staff(async (req, res) => {
		const v = await videoOf(String(req.params.id));
		if (!v) return res.status(404).json({ success: false, message: 'Not found' });
		const { rows } = await database.raw('SELECT video_lines_fill(?) AS n', [v.id]);
		return res.json({ success: true, data: { added: rows[0]?.n ?? 0 } });
	}));

	router.delete('/admin/videos/:id/outdated', staff(async (req, res) => {
		const v = await videoOf(String(req.params.id));
		if (!v) return res.status(404).json({ success: false, message: 'Not found' });
		await database('video_lines_outdated').where('source_video_id', v.id).delete();
		return res.json({ success: true, data: null });
	}));

	router.post('/admin/lines/:id/impact', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad id' });
		const { text, start_ms, end_ms, expected } = req.body || {};
		const data = await previewLineEdit(database, id, { text, start_ms, end_ms }, expected);
		return res.json({ success: true, data });
	}));

	router.get('/admin/line-reviews', staff(async (req, res) => {
		const video = String(req.query?.video || '');
		if (!UUID_RE.test(video)) throw new LineError('Video không hợp lệ', 400);
		const data = await database('transcript_line_reviews as r').join('video_lines as v', 'v.id', 'r.line_id')
			.where('v.source_video_id', video).whereNull('r.resolved_at')
			.select('r.id', 'r.line_id', 'r.draft', 'r.created_at').orderBy('r.created_at');
		return res.json({ success: true, data: { reviews: data, can_review: !!req.accountability.admin } });
	}));

	router.post('/admin/line-reviews/:id/resolve', staff(async (req, res) => {
		if (!req.accountability.admin) throw new LineError('Chỉ quản trị viên được duyệt thay đổi', 403);
		const id = String(req.params.id);
		const decision = req.body?.decision;
		if (!UUID_RE.test(id) || !['published', 'discarded'].includes(decision)) throw new LineError('Thao tác không hợp lệ', 400);
		await resolveLineEdit(database, id, String(req.accountability.user), decision);
		return res.json({ success: true, data: null });
	}));

	router.put('/admin/lines/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad id' });
		const b = req.body || {};
		if (!['text', 'start_ms', 'end_ms'].some((k) => b[k] !== undefined)) return res.status(400).json({ success: false, message: 'Nothing to change' });
		let subtitle;
		if (b.subtitle !== undefined) {
			if (!b.subtitle || typeof b.subtitle.text !== 'string' || typeof b.subtitle.lang !== 'string') throw new LineError('Bản dịch không hợp lệ', 400);
			subtitle = { lang: await langOf(b.subtitle.lang), text: b.subtitle.text, expectedText: b.subtitle.expected_text };
		}
		const patch = { text: b.text, start_ms: b.start_ms, end_ms: b.end_ms };
		const opts = { expected: b.expected, subtitle, author: String(req.accountability.user) };
		const data = await database.transaction(async (trx: any) =>
			await queueLineEdit(trx, id, patch, opts) ?? await saveLine(trx, id, patch, opts));
		return res.json({ success: true, data });
	}));

	router.delete('/admin/lines/:id', staff(async (req, res) => {
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad id' });
		await database.transaction(async (trx: any) => {
			await lockLine(trx, id);
			if (await trx('transcript_line_reviews').where('line_id', id).whereNull('resolved_at').first('id')) {
				throw new LineError('Dòng đang có bản sửa chờ duyệt', 409);
			}
			if (await trx('il_sentences').where('line_id', id).first('id')) {
				throw new LineError('Câu đang là một câu của bài Intensive: xoá câu trong bài Intensive trước', 409);
			}
			if (await trx('question_lines').where('line_id', id).first('line_id')) {
				throw new LineError('Câu đang là đáp án của một câu hỏi: đổi đáp án của câu hỏi trước', 409);
			}
			for (const t of ['lex_occurrences', 'grammar_pattern_places', 'line_notes']) {
				if (await trx(t).where('line_id', id).first('id')) throw new LineError('Câu đang có từ vựng, mẫu câu hoặc ghi chú gắn vào: gỡ ở bài đang dùng câu này trước', 409);
			}
			const uses = (await usedIn(trx, [id])).get(id) ?? [];
			if (uses.some((use) => use.kind === 'diag' || !['draft', 'retired'].includes(use.status))) {
				throw new LineError('Câu đang được dùng trong nội dung đã phát hành', 409);
			}
			await trx('video_lines').where({ id, kind: 'sentence' }).delete();
		});
		return res.json({ success: true, data: null });
	}));
}
