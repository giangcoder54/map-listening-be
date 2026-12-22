/**
 * A clip's subtitle translations (Vietsub and other languages), from the clip editor
 * (admins and content editors). Stored as the lines of its video (2026-11-08_video_lines.sql):
 * a line is translated once for every clip that has it; the learner sees it once an item is
 * answered (lib/subs.ts).
 *
 *   GET  /admin/clips/:id/subs?lang=vi-VN   the clip's lines with their translation in `lang`,
 *                                            and the languages that can be translated to
 *   POST /admin/subs/translate              { lang, lines: [english], focus? } -> { tr: [translation] }
 *                                            with `focus` (the clip's answer) the AI bolds its meaning as **…**
 *                                            by the AI (lib/ai.ts), nothing saved
 *   PUT  /admin/clips/:id/subs              { lang, lines: [{ text, tr, origin }] }
 *                                            saves the translations of the clip's lines. The lines themselves are made by the
 *                                            database from the clip's words; other words here = 409.
 *                                            An empty `tr` leaves the line's translation as it is.
 */
import { UUID_RE } from '../lib/lessons';
import { isStaff } from '../lib/staff';
import { aiConfigured, aiJson } from '../lib/ai';
import { putSub } from '../lib/lines';

const LANG_NAME: Record<string, string> = { vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', ja: 'Japanese', ko: 'Korean', zh: 'Chinese', es: 'Spanish', fr: 'French' };
/** The words as stored: no [brackets], no ">>" turn marks, single spaces */
const clean = (s: unknown) => String(s ?? '').replace(/[[\]]/g, '').replace(/>>/g, '').replace(/\s+/g, ' ').trim();
/** For matching a line again: letters and digits only */
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

export function registerAdminVietsubRoutes(router: any, context: any) {
	const { database, logger } = context;
	const staff = (handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		try {
			return await handler(req, res);
		} catch (error: any) {
			logger?.error?.(`[admin-subs] ${req.method} ${req.path} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const langOf = async (raw: unknown) => {
		const code = String(raw || 'vi-VN').trim();
		const row = await database('languages').select('code').where('code', code).first();
		return row && !code.toLowerCase().startsWith('en') ? code : null;
	};

	router.get('/admin/clips/:id/subs', staff(async (req, res) => {
		if (!UUID_RE.test(req.params.id)) return res.status(400).json({ success: false, message: 'Bad clip id' });
		const lang = await langOf(req.query.lang);
		if (!lang) return res.status(400).json({ success: false, message: 'Unknown language' });
		const [lines, languages] = await Promise.all([
			database('listening_clip_lines as cl')
				.join('video_lines as vl', 'vl.id', 'cl.line_id')
				.leftJoin('video_line_translations as tr', function (this: any) {
					this.on('tr.line_id', 'vl.id').andOn('tr.languages_code', database.raw('?', [lang]));
				})
				.select('vl.text', 'cl.partial', 'tr.text as tr', 'tr.origin', database.raw('tr.source_hash = md5(vl.text) AS fresh'))
				.where('cl.clip_id', req.params.id)
				.orderBy('cl.sort'),
			database('languages').select('code', 'name').whereRaw("lower(code) NOT LIKE 'en%'").orderBy('code'),
		]);
		return res.json({ success: true, data: { lang, languages, ai: aiConfigured(), lines: lines.map((l: any) => ({ text: l.text, partial: !!l.partial, tr: l.tr || '', origin: l.origin || null, fresh: l.tr ? !!l.fresh : null })) } });
	}));

	router.post('/admin/subs/translate', staff(async (req, res) => {
		const lang = await langOf(req.body?.lang);
		const lines: string[] = Array.isArray(req.body?.lines) ? req.body.lines.map(clean).slice(0, 40) : [];
		if (!lang || !lines.length || lines.some((l) => !l)) return res.status(400).json({ success: false, message: 'Nothing to translate' });
		const focus = clean(req.body?.focus).slice(0, 120);
		if (!aiConfigured()) return res.status(503).json({ success: false, code: 'AI_OFF', message: 'AI is not configured' });
		const name = LANG_NAME[lang.split('-')[0]!.toLowerCase()] || lang;
		const out = await aiJson<{ tr?: unknown }>([
			{
				role: 'system',
				content: `You translate English video subtitles into ${name} subtitles for language learners. `
					+ 'Translate each line on its own, in order, into natural spoken language a native speaker would say in that situation (not word for word), '
					+ 'keeping names, numbers and the tone (casual, joking, angry). Use the other lines only as context. '
					+ (focus ? `The learner is practising the English words "${focus}". In the line that contains them, wrap the words of the translation that mean exactly that in **double asterisks** (e.g. "nó rất **tuyệt**"); use ** nowhere else and only once. If no line contains them, use no **. ` : 'Never use ** in the translation. ')
					+ 'Answer JSON only: {"tr": ["line 1", "line 2", ...]} with exactly as many lines as given.',
			},
			{ role: 'user', content: JSON.stringify({ lines }) },
		], { maxTokens: 300 + lines.join(' ').length * 3, timeoutMs: 40000, temperature: 0.3, logger });
		const tr = Array.isArray(out?.tr) ? out!.tr.map((t) => String(t ?? '').replace(/\s+/g, ' ').trim()).map((t) => (focus ? t : t.replace(/\*\*/g, ''))) : null;
		if (!tr || tr.length !== lines.length || tr.some((t) => !t)) return res.status(502).json({ success: false, code: 'AI_FAILED', message: 'The AI did not answer one line per line' });
		return res.json({ success: true, data: { tr } });
	}));

	/** Only the translations of the lines the clip already has (the bank's "Sửa nghĩa"): { lang, tr: [one per line, in order] } */
	router.put('/admin/clips/:id/subs/tr', staff(async (req, res) => {
		if (!UUID_RE.test(req.params.id)) return res.status(400).json({ success: false, message: 'Bad clip id' });
		const lang = await langOf(req.body?.lang);
		if (!lang) return res.status(400).json({ success: false, message: 'Unknown language' });
		const tr: string[] = Array.isArray(req.body?.tr) ? req.body.tr.map((t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 500)) : [];
		const origin = req.body?.origin === 'ai' ? 'ai' : 'human';
		const rows = await database('listening_clip_lines').select('line_id').where('clip_id', req.params.id).orderBy('sort');
		if (rows.length !== tr.length) return res.status(409).json({ success: false, message: 'The clip has changed, reload it' });
		for (const [i, r] of rows.entries()) if (tr[i]) await putSub(database, r.line_id, lang, tr[i], origin);
		return res.json({ success: true });
	}));

	router.put('/admin/clips/:id/subs', staff(async (req, res) => {
		if (!UUID_RE.test(req.params.id)) return res.status(400).json({ success: false, message: 'Bad clip id' });
		const lang = await langOf(req.body?.lang);
		if (!lang) return res.status(400).json({ success: false, message: 'Unknown language' });
		const given = (Array.isArray(req.body?.lines) ? req.body.lines : []).slice(0, 60).map((l: any) => ({
			text: clean(l?.text),
			tr: String(l?.tr ?? '').replace(/\s+/g, ' ').trim().slice(0, 500),
			origin: l?.origin === 'ai' ? 'ai' : 'human',
		})).filter((l: any) => l.text);
		const clip = await database('listening_clips').select('id', 'source_video_id').where('id', req.params.id).first();
		if (!clip?.source_video_id) return res.status(404).json({ success: false, message: 'Clip not found' });

		// The clip's own words make its lines (database: clip_lines_sync); only their translations are written here
		const done = await database.transaction(async (trx: any) => {
			await trx.raw('SELECT clip_lines_sync(?::uuid, true)', [clip.id]);
			const lines = await trx('listening_clip_lines as cl').join('video_lines as vl', 'vl.id', 'cl.line_id').where('cl.clip_id', clip.id).orderBy('cl.sort').select('vl.id', 'vl.text');
			if (lines.length !== given.length || lines.some((l: any, i: number) => norm(l.text) !== norm(given[i].text))) return false;
			for (const [i, l] of lines.entries()) if (given[i].tr) await putSub(trx, l.id, lang, given[i].tr, given[i].origin);
			return true;
		});
		if (!done) return res.status(409).json({ success: false, message: 'Lời của clip đã khác, tải lại trang rồi dịch' });
		return res.json({ success: true, data: { lines: given.length } });
	}));
}
