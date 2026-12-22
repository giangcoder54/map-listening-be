/**
 * What uses one library video (/admin/library?tab=videos&video=<id>). Read only: admins and content editors.
 * The screen counts and links; every edit stays in the screen that owns it (Transcript, Từ vựng, Kho bài tập,
 * Intensive, Extensive, Kiểm tra, Cần xử lý).
 *
 *   GET /admin/library/videos/:id/usage    header, one count per part, the lessons built on it, where learners meet it,
 *                                          and a conflict list when the video is used for both practice and tests
 *
 * No table changes. Every count filters on source_video_id (or the YouTube id for the report boxes), each with an index.
 */
import { isStaff } from '../lib/staff';
import { issueSource } from './adminTestRoutes';
import { EFFECTIVE } from '../lib/videoTags';
import { PLAYABLE } from '../lib/level/playable';

const UUID = /^[0-9a-f-]{36}$/i;


export type Reason = { place: string; label: string; status: 'on' | 'off' | 'na'; text: string; to?: string }
type Facts = Record<string, any>

/** One batch of facts for many videos: a handful of grouped queries, each filtered on the video ids (indexed). */
export async function usageFacts(database: any, ids: string[]): Promise<Record<string, Facts>> {
	const out: Record<string, Facts> = {};
	if (!ids.length) return out;
	const mark = ids.map(() => '?').join(',');
	const [base, items, il, el, forms] = await Promise.all([
		database.raw(`SELECT v.id, v.youtube_video_id AS yt, coalesce(t.broken, false) AS broken, p.pool,
				(SELECT count(*) FROM video_lines l WHERE l.source_video_id = v.id AND l.kind = 'sentence')::int AS sentences,
				EXISTS (SELECT 1 FROM video_lines_outdated o WHERE o.source_video_id = v.id) AS outdated,
				(SELECT count(*) FROM transcript_line_reviews r JOIN video_lines l ON l.id = r.line_id WHERE l.source_video_id = v.id AND r.resolved_at IS NULL)::int AS reviews,
				(SELECT count(*) FROM listening_clips c WHERE c.source_video_id = v.id)::int AS clips,
				(SELECT count(*) FROM listening_clips c JOIN daily_hidden_clips h ON h.clip_id = c.id WHERE c.source_video_id = v.id)::int AS clips_hidden_daily,
				(SELECT status FROM practice_videos b WHERE b.source_video_id = v.id LIMIT 1) AS bank
			FROM source_videos v LEFT JOIN video_tags t ON t.source_video_id = v.id LEFT JOIN video_content_pool p ON p.video_id = v.id
			WHERE v.id IN (${mark})`, ids),
		database.raw(`SELECT p.source_video_id AS id,
				count(*) FILTER (WHERE i.state = 'practice' AND p.pool = 'practice')::int AS practice,
				count(*) FILTER (WHERE i.state = 'practice' AND p.pool = 'practice' AND ${PLAYABLE})::int AS playable,
				count(*) FILTER (WHERE i.state = 'practice' AND p.pool = 'practice' AND ${PLAYABLE}
					AND EXISTS (SELECT 1 FROM daily_learn_items d WHERE d.id = i.id))::int AS daily,
				count(*) FILTER (WHERE i.state = 'test')::int AS test_items
			FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
			WHERE i.active AND p.source_video_id IN (${mark}) GROUP BY 1`, ids),
		database.raw(`SELECT source_video_id AS id, count(*)::int AS n, count(*) FILTER (WHERE status = 'published')::int AS live FROM il_lessons WHERE source_video_id IN (${mark}) GROUP BY 1`, ids),
		database.raw(`SELECT source_video_id AS id, count(*)::int AS n, count(*) FILTER (WHERE status = 'published')::int AS live FROM el_lessons WHERE source_video_id IN (${mark}) GROUP BY 1`, ids),
		database.raw(`SELECT passage_video_id AS id, count(*)::int AS n, count(*) FILTER (WHERE status = 'published')::int AS live FROM diag_forms WHERE passage_video_id IN (${mark}) GROUP BY 1`, ids),
	]);
	for (const r of base.rows) out[r.id] = { ...r, practice: 0, playable: 0, daily: 0, test_items: 0, il: 0, il_live: 0, el: 0, el_live: 0, forms: 0, forms_live: 0 };
	for (const r of items.rows) Object.assign(out[r.id] || {}, { practice: r.practice, playable: r.playable, daily: r.daily, test_items: r.test_items });
	for (const r of il.rows) Object.assign(out[r.id] || {}, { il: r.n, il_live: r.live });
	for (const r of el.rows) Object.assign(out[r.id] || {}, { el: r.n, el_live: r.live });
	for (const r of forms.rows) Object.assign(out[r.id] || {}, { forms: r.n, forms_live: r.live });
	return out;
}

/**
 * Where learners meet a video and why not, from the same rules the selection code uses: an item is served when it is active,
 * state 'practice', in the practice pool, PLAYABLE (lib/level/playable.ts) and, for a clip, not hidden from daily; a rule that needs it also waits for a listening check (view daily_learn_items).
 * `block` is the first thing that stops the video everywhere (transcript), `why` the filter key of the first reason.
 */
export function reasonsOf(f: Facts): { reasons: Reason[]; summary: string; why: string | null; on: number } {
	const tr = `/admin/library?tab=transcript&video=${f.yt}`;
	const bank = '/admin/practice';
	let block: { text: string; why: string } | null = null;
	if (!f.sentences) block = { text: 'chưa có transcript', why: 'no_transcript' };
	else if (f.broken) block = { text: 'sub lỗi, cần làm lại', why: 'broken' };
	else if (f.outdated) block = { text: 'transcript lệch so với video', why: 'outdated' };
	const asTest = f.pool === 'test';
	const reasons: Reason[] = [];
	// A test-source video is never meant for practice: its practice places read "not used", not "missing".
	const add = (place: string, label: string, on: boolean, na: boolean, text: string, to?: string) =>
		reasons.push({ place, label, status: on ? 'on' : na || (asTest && ['daily', 'bank', 'intensive', 'extensive'].includes(place)) ? 'na' : 'off', text, to });

	const dailyWhy = asTest ? 'video thuộc nguồn thi' : block ? block.text
		: !f.clips && !f.practice ? 'chưa có đoạn nghe hay câu hỏi luyện'
		: !f.practice ? 'chưa có câu nào ở trạng thái luyện'
		: !f.playable ? `${f.practice} câu chưa đủ điều kiện (đoạn nghe thiếu đáp án sai, hoặc câu Extensive không gắn một đoạn)`
		: !f.daily ? (f.clips_hidden_daily ? `${f.clips_hidden_daily} đoạn bị ẩn khỏi hằng ngày` : 'câu đang chờ nghe duyệt âm') : `${f.daily} câu đang luyện`;
	add('daily', 'Hằng ngày', !asTest && !block && f.daily > 0, false, dailyWhy, f.daily ? undefined : bank);
	add('bank', 'Kho bài tập', f.bank === 'published', false, f.bank === 'published' ? 'bài kho đã xuất bản' : f.bank ? 'bài kho còn nháp' : 'chưa tạo bài kho', bank);
	add('intensive', 'Intensive', f.il_live > 0, false, f.il_live ? `${f.il_live} bài đã xuất bản` : f.il ? `${f.il} bài còn nháp` : 'chưa có bài', '/admin/library?tab=intensive');
	add('extensive', 'Extensive', f.el_live > 0, false, f.el_live ? `${f.el_live} bài đã xuất bản` : f.el ? `${f.el} bài còn nháp` : 'chưa có bài', '/admin/library?tab=extensive');
	add('weekly', 'Thi tuần', f.test_items > 0, !asTest && !f.test_items, f.test_items ? `${f.test_items} câu thi` : asTest ? 'chưa có câu thi' : 'video luyện: không đưa vào thi (đúng quy định)', '/admin/library?tab=weekly');
	add('diag', 'Bài test nghe', f.forms_live > 0, !asTest && !f.forms, f.forms_live ? `${f.forms_live} đề đã xuất bản` : f.forms ? 'đề còn nháp' : asTest ? 'chưa có đề' : 'video luyện: không đưa vào thi (đúng quy định)', '/admin/library?tab=test');

	const on = reasons.filter((r) => r.status === 'on').length;
	const first = reasons.find((r) => r.status === 'off' && ['daily', 'bank', 'intensive', 'extensive', 'weekly', 'diag'].includes(r.place));
	const why = block?.why ?? (!f.clips ? 'no_clips' : !f.il && !f.el ? 'no_lessons' : null);
	const summary = on ? `đang dùng ${on} nơi` : `chưa dùng: ${block?.text ?? (!f.clips ? 'chưa có đoạn nghe' : first?.text ?? 'chưa có gì xuất bản')}`;
	return { reasons, summary, why, on };
}

export function registerAdminVideoUsageRoutes(router: any, context: any) {
	const { database, logger } = context;

	/** Subtitles drawn into the picture: { has: boolean, band: percent of the height from the bottom | null = the whole picture }.
	 *  A fact about the video, so every lesson, clip and question cut from it follows. */
	router.put('/admin/library/videos/:id/burned-subs', async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		const id = String(req.params.id), { has, band } = req.body || {};
		if (!UUID.test(id)) return res.status(404).json({ success: false, message: 'Không có video này' });
		if (typeof has !== 'boolean' || (has && band != null && !(Number.isInteger(band) && band >= 10 && band <= 60)))
			return res.status(422).json({ success: false, message: 'Dải che phải từ 10% đến 60% chiều cao hình' });
		try {
			const n = await database('source_videos').where('id', id).update({ has_burned_subs: has, burned_subs_band: has ? band ?? null : null });
			if (!n) return res.status(404).json({ success: false, message: 'Không có video này' });
			return res.json({ success: true });
		} catch (e: any) {
			logger.error(`[video burned subs] ${e?.message}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	});

	router.get('/admin/library/videos/:id/usage', async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		const id = String(req.params.id);
		if (!UUID.test(id)) return res.status(404).json({ success: false, message: 'Không có video này' });
		try {
			const head = (await database.raw(`
				SELECT v.id, v.youtube_video_id, v.title, v.channel_name, v.thumbnail_url, v.transcript_kind, v.transcript_lang, v.has_burned_subs, v.burned_subs_band,
					t.duration_s, t.wpm, t.broken, ct.accent, p.pool,
					${EFFECTIVE.topic} AS topic, ${EFFECTIVE.type} AS type, ${EFFECTIVE.level} AS level
				FROM source_videos v
				LEFT JOIN video_tags t ON t.source_video_id = v.id
				LEFT JOIN channel_tags ct ON ct.channel_name = v.channel_name
				LEFT JOIN video_content_pool p ON p.video_id = v.id
				WHERE v.id = ?`, [id])).rows[0];
			if (!head) return res.status(404).json({ success: false, message: 'Không có video này' });
			const y = head.youtube_video_id;

			const [counts, translations, items, il, el, forms, tests, practice, pools, issues] = await Promise.all([
				database.raw(`SELECT
					(SELECT count(*) FROM video_lines WHERE source_video_id = :v AND kind = 'sentence')::int AS sentences,
					(SELECT count(*) FROM video_lines WHERE source_video_id = :v AND kind = 'caption')::int AS captions,
					EXISTS (SELECT 1 FROM video_lines_partial WHERE source_video_id = :v) AS partial,
					EXISTS (SELECT 1 FROM video_lines_outdated WHERE source_video_id = :v) AS outdated,
					(SELECT count(*) FROM transcript_line_reviews r JOIN video_lines l ON l.id = r.line_id
						WHERE l.source_video_id = :v AND r.resolved_at IS NULL)::int AS reviews,
					(SELECT count(*) FROM lex_occurrences WHERE (source_video_id = :v OR (owner_type = 'el_lesson' AND owner_id IN (SELECT id FROM el_lessons WHERE source_video_id = :v))))::int AS occurrences,
					(SELECT count(DISTINCT sense_id) FROM lex_occurrences WHERE (source_video_id = :v OR (owner_type = 'el_lesson' AND owner_id IN (SELECT id FROM el_lessons WHERE source_video_id = :v))))::int AS senses,
					(SELECT count(DISTINCT o.sense_id) FROM lex_occurrences o JOIN lex_senses s ON s.id = o.sense_id
						WHERE (o.source_video_id = :v OR (o.owner_type = 'el_lesson' AND o.owner_id IN (SELECT id FROM el_lessons WHERE source_video_id = :v))) AND coalesce(s.example_en, '') = '')::int AS senses_no_example,
					(SELECT count(*) FROM listening_clips WHERE source_video_id = :v)::int AS clips,
					(SELECT count(*) FROM listening_clips WHERE source_video_id = :v AND lesson_id IS NOT NULL)::int AS clips_in_lessons,
					(SELECT count(*) FROM listening_clips WHERE source_video_id = :v AND practice_lesson_id IS NOT NULL)::int AS clips_in_bank,
					(SELECT count(*) FROM listening_clips c JOIN daily_hidden_clips h ON h.clip_id = c.id WHERE c.source_video_id = :v)::int AS clips_hidden_daily,
					(SELECT count(*) FROM listening_clips c JOIN practice_hidden_clips h ON h.clip_id = c.id WHERE c.source_video_id = :v)::int AS clips_hidden_bank`, { v: id }),
				database.raw(`SELECT t.languages_code AS lang, count(*)::int AS n FROM video_line_translations t JOIN video_lines l ON l.id = t.line_id
					WHERE l.source_video_id = ? AND l.kind = 'sentence' GROUP BY 1 ORDER BY 1`, [id]),
				database.raw(`SELECT i.source, i.state, p.pool, count(*)::int AS n FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
					WHERE p.source_video_id = ? AND i.active GROUP BY 1, 2, 3 ORDER BY 1, 2`, [id]),
				database.raw(`SELECT l.id, l.title, l.status, l.level, l.short_id,
					(SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id)::int AS starts,
					(SELECT count(*) FROM il_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL)::int AS done,
					(SELECT round(100.0 * count(*) FILTER (WHERE a.gist_right) / nullif(count(*), 0)) FROM il_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL)::int AS pct
					FROM il_lessons l WHERE l.source_video_id = ? ORDER BY l.date_created`, [id]),
				database.raw(`SELECT l.id, l.title, l.status, l.level, l.short_id,
					(SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id)::int AS starts,
					(SELECT count(*) FROM el_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL)::int AS done,
					(SELECT round(100.0 * sum(a.right_count) / nullif(sum(a.total), 0)) FROM el_attempts a WHERE a.lesson_id = l.id AND a.finished_at IS NOT NULL)::int AS pct
					FROM el_lessons l WHERE l.source_video_id = ? ORDER BY l.date_created`, [id]),
				database.raw(`SELECT f.id, f.code, f.title, f.status FROM diag_forms f WHERE f.passage_video_id = :v
					UNION SELECT f.id, f.code, f.title, f.status FROM diag_forms f JOIN diag_items d ON d.form_id = f.id JOIN video_lines l ON l.id = d.line_id WHERE l.source_video_id = :v
					ORDER BY 2`, { v: id }),
				database.raw(`SELECT i.state, count(*)::int AS n FROM test_questions q
					JOIN learn_items i ON i.source = 'test_question' AND i.source_id = q.id WHERE q.source_video_id = ? GROUP BY 1`, [id]),
				database('practice_videos').where('source_video_id', id).first('id', 'short_id', 'title', 'status'),
				database.raw('SELECT DISTINCT pool, source FROM video_content_pool_uses WHERE video_id = ? ORDER BY 1, 2', [id]),
				database.raw(`SELECT status, count(*)::int AS n FROM (
						SELECT status FROM level_issues WHERE video_id = :y
						UNION ALL SELECT i.status FROM il_issues i JOIN il_lessons l ON l.id = i.lesson_id WHERE l.source_video_id = :v
						UNION ALL SELECT i.status FROM el_issues i JOIN el_lessons l ON l.id = i.lesson_id WHERE l.source_video_id = :v) x GROUP BY 1`, { y, v: id }),
			]);

			// Each question and word on this video, with the screen that edits it
			const learn: any[] = (await database.raw(`SELECT i.source, i.source_id, i.state FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
				WHERE p.source_video_id = ? AND i.active ORDER BY i.source, i.state LIMIT 80`, [id])).rows;
			const of = (s: string) => learn.filter((x) => x.source === s).map((x) => x.source_id);
			const [elQ, ilS, tqQ, clipQ, wordQ] = await Promise.all([
				database('el_questions').whereIn('id', of('el_question')).select('id', 'prompt'),
				database('il_sentences_v').whereIn('id', of('il_trap')).select('id', 'text'),
				database('test_questions').whereIn('id', of('test_question')).select('id', 'prompt'),
				database('listening_clips').whereIn('id', of('clip')).select('id', 'answer'),
				database('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').whereNotNull('o.sense_id')
					.where((w: any) => w.where('o.source_video_id', id).orWhere((x: any) => x.where('o.owner_type', 'el_lesson').whereIn('o.owner_id', database('el_lessons').where('source_video_id', id).select('id'))))
					.select('o.id', 'e.id as entry_id', 'e.lemma').orderBy('e.lemma').limit(60),
			]);
			const text = new Map<string, string>([...elQ.map((r: any) => [r.id, r.prompt]), ...ilS.map((r: any) => [r.id, r.text]), ...tqQ.map((r: any) => [r.id, r.prompt]), ...clipQ.map((r: any) => [r.id, r.answer])] as [string, string][]);
			const KIND: Record<string, string> = { clip: 'Đoạn nghe', el_question: 'Câu Extensive', il_gist: 'Ý chính Intensive', il_trap: 'Bẫy Intensive', test_question: 'Câu test tuần' };
			const places = await Promise.all(learn.map(async (x) => ({
				kind: KIND[x.source] ?? x.source, state: x.state, label: String(text.get(x.source_id) ?? '').replace(/\s+/g, ' ').slice(0, 90) || '(không có chữ)',
				to: await issueSource(database, { item_id: '', source: null }, { source: x.source, source_id: x.source_id }),
			})));
			const wordList = wordQ.map((w: any) => ({ lemma: w.lemma, to: { path: '/admin/library', query: { tab: 'words', word: w.entry_id, occurrence: w.id } } }));
			const facts = (await usageFacts(database, [id]))[id];
			const why = reasonsOf(facts);
			const c = counts.rows[0];
			const sum = (rows: any[], f: (r: any) => boolean) => rows.filter(f).reduce((n, r) => n + r.n, 0);
			const questionRows = items.rows;
			const issueRows = issues.rows;
			const poolRows: Array<{ pool: string; source: string }> = pools.rows;
			const practiceLive = sum(questionRows, (r) => r.state === 'practice');
			const testLive = sum(questionRows, (r) => r.state === 'test');
			const published = (rows: any[]) => rows.some((r) => r.status === 'published');
			const where: string[] = [];
			if (practiceLive && head.pool !== 'test') where.push('Hằng ngày');
			if (practice?.status === 'published') where.push('Kho bài tập');
			if (published(il.rows)) where.push('Intensive');
			if (published(el.rows)) where.push('Extensive');
			if (testLive) where.push('Thi tuần');
			if (forms.rows.some((f: any) => f.status === 'published')) where.push('Bài test nghe');
			const practicePools = poolRows.filter((p) => p.pool === 'practice').map((p) => p.source);
			const testPools = poolRows.filter((p) => p.pool === 'test').map((p) => p.source);

			return res.json({
				success: true,
				data: {
					video: head,
					transcript: {
						sentences: c.sentences, captions: c.captions, partial: c.partial, outdated: c.outdated, reviews: c.reviews,
						translations: translations.rows,
					},
					places, word_list: wordList,
						words: { occurrences: c.occurrences, senses: c.senses, senses_no_example: c.senses_no_example },
					clips: {
						total: c.clips, in_lessons: c.clips_in_lessons, in_bank: c.clips_in_bank,
						hidden_daily: c.clips_hidden_daily, hidden_bank: c.clips_hidden_bank, bank_video: practice ?? null,
					},
					lessons: { intensive: il.rows, extensive: el.rows },
					questions: { by_source: questionRows, practice: practiceLive },
					tests: { questions: tests.rows, forms: forms.rows },
					where,
					reasons: why.reasons,
					summary: why.summary,
					reports: {
						waiting: sum(issueRows, (r) => r.status === 'new'),
						done: sum(issueRows, (r) => r.status !== 'new'),
					},
					conflict: practicePools.length && testPools.length ? { practice: practicePools, test: testPools } : null,
				},
			});
		} catch (e: any) {
			logger?.error?.(`[admin-library] usage failed: ${String(e?.stack || e)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	});
}
