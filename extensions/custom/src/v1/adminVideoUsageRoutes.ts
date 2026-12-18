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
import { EFFECTIVE } from '../lib/videoTags';

const UUID = /^[0-9a-f-]{36}$/i;

export function registerAdminVideoUsageRoutes(router: any, context: any) {
	const { database, logger } = context;

	router.get('/admin/library/videos/:id/usage', async (req: any, res: any) => {
		if (!isStaff(req.accountability)) return res.status(403).json({ success: false, message: 'Admins and editors only' });
		const id = String(req.params.id);
		if (!UUID.test(id)) return res.status(404).json({ success: false, message: 'Không có video này' });
		try {
			const head = (await database.raw(`
				SELECT v.id, v.youtube_video_id, v.title, v.channel_name, v.thumbnail_url, v.transcript_kind, v.transcript_lang,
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
					(SELECT count(*) FROM lex_occurrences WHERE source_video_id = :v)::int AS occurrences,
					(SELECT count(DISTINCT sense_id) FROM lex_occurrences WHERE source_video_id = :v)::int AS senses,
					(SELECT count(DISTINCT o.sense_id) FROM lex_occurrences o JOIN lex_senses s ON s.id = o.sense_id
						WHERE o.source_video_id = :v AND coalesce(s.example_en, '') = '')::int AS senses_no_example,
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
					words: { occurrences: c.occurrences, senses: c.senses, senses_no_example: c.senses_no_example },
					clips: {
						total: c.clips, in_lessons: c.clips_in_lessons, in_bank: c.clips_in_bank,
						hidden_daily: c.clips_hidden_daily, hidden_bank: c.clips_hidden_bank, bank_video: practice ?? null,
					},
					lessons: { intensive: il.rows, extensive: el.rows },
					questions: { by_source: questionRows, practice: practiceLive },
					tests: { questions: tests.rows, forms: forms.rows },
					where,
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
