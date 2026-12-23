/**
 * More videos for one meaning of a word, so a review plays another sentence than the one it was learnt from.
 *
 * suggestExamples() looks in the transcripts of the other practice videos and keeps up to a few sentences per meaning in
 * lex_example_checks. A person listens and accepts or refuses each (admin "Câu ở video khác"); an accepted one becomes a
 * place of the meaning (lex_occurrences, owner_type 'example'). A meaning has enough at GOAL.
 */
import { formsOf, heardIn, IRREGULAR } from './level/levelWords';
import { LineError } from './lines';
import { HEARABLE, NOT_TEST, silentPlaces } from './wordPlaces';

type Db = any;
/** Videos a meaning needs, the one it is taught in counted, and from how many channels (docs/ke-hoach-hoc-tap.md, step 4) */
export const GOAL = { videos: 3, channels: 2 };
/** Sentences kept waiting per meaning: one more than needed, since some are refused */
const WAITING = 3;

/** The videos a meaning can be heard in now, one row per (sense, video): exactly what a review can play. `dead`: silentPlaces() */
const HEARD = `SELECT DISTINCT o.sense_id, sv.id AS video, sv.channel_name AS channel ${HEARABLE} AND o.id <> ALL(:dead::uuid[])`;

/** The word or phrase as it may be said, as a pattern PostgreSQL and its trigram index read */
export function saidPattern(lemma: string): string {
	const [head, ...rest] = lemma.toLowerCase().trim().split(/\s+/) as [string, ...string[]];
	const tail = rest.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
	const forms = tail ? `(${formsOf(head)})\\s+${tail}` : [formsOf(head), IRREGULAR[head]].filter(Boolean).join('|');
	// "recently" is not "recent" and "refugees" are not a "refuge": only endings that keep the meaning
	return `\\m(${forms.replace(/\|ly\b/g, '').replace(/\(s\|es\|/g, head.endsWith('e') ? '(s|' : '(s|es|')})\\M`.replace(/'/g, "['’]");
}

type Line = { id: string; video: string; channel: string | null; text: string; ms: number; manual: boolean };
/** A whole sentence of a comfortable length first; a cut one can hide what the word means */
const worth = (l: Line) => {
	const words = l.text.trim().split(/\s+/).length;
	return (/^["“']?[A-Z]/.test(l.text) ? 2 : 0) + (/[.?!]["”']?$/.test(l.text) ? 2 : 0) + (words >= 6 && words <= 16 ? 2 : 0) + (l.manual ? 1 : 0) + (l.ms >= 1800 && l.ms <= 7000 ? 1 : 0);
};

/**
 * Look for sentences of other videos for one meaning and keep the best ones waiting, one per video, new channels first.
 * `video`: only that video (YouTube id), when the team has one in mind. Returns how many were added.
 */
export async function suggestExamples(db: Db, senseId: string, opts: { keep?: number; video?: string } = {}): Promise<number> {
	const sense = (await db.raw(`SELECT s.id, e.lemma FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id WHERE s.id = ?`, [senseId])).rows[0];
	if (!sense) throw new LineError('Không có nghĩa này', 404);
	const known: any[] = (await db.raw(`
		SELECT video, channel, false AS waiting FROM (${HEARD} AND o.sense_id = :senseId) h
		UNION ALL SELECT l.source_video_id, sv.channel_name, c.verdict IS NULL FROM lex_example_checks c JOIN video_lines l ON l.id = c.line_id JOIN source_videos sv ON sv.id = l.source_video_id
			WHERE c.sense_id = :senseId AND c.verdict IS DISTINCT FROM 'use'`, { senseId, dead: await silentPlaces(db, [senseId]) })).rows;
	const room = (opts.keep ?? WAITING) - known.filter((k) => k.waiting).length;
	if (room < 1 && !opts.video) return 0;
	const lines: Line[] = (await db.raw(`
		SELECT l.id, l.source_video_id AS video, sv.channel_name AS channel, l.text, l.end_ms - l.start_ms AS ms, coalesce(sv.transcript_kind = 'manual', false) AS manual
		FROM video_lines l JOIN source_videos sv ON sv.id = l.source_video_id
		WHERE l.kind = 'sentence' AND l.text ~* ? AND l.end_ms - l.start_ms BETWEEN 1200 AND 10000 AND length(l.text) BETWEEN 18 AND 170
			AND sv.status = 'published' AND sv.youtube_video_id IS NOT NULL AND NOT (sv.has_burned_subs AND sv.burned_subs_band IS NULL)
			AND (?::text IS NULL OR sv.youtube_video_id = ?) AND ${NOT_TEST('sv.id')}
			AND NOT EXISTS (SELECT 1 FROM lex_example_checks c WHERE c.sense_id = ? AND c.line_id = l.id)
		ORDER BY md5(l.id::text) LIMIT 400`, [saidPattern(sense.lemma), opts.video ?? null, opts.video ?? null, senseId])).rows;
	const videos = new Set(known.map((k) => String(k.video)));
	const channels = new Set(known.map((k) => String(k.channel)));
	const ranked = lines.filter((l) => (opts.video || !videos.has(l.video)) && heardIn(l.text, [sense.lemma])).sort((a, b) => worth(b) - worth(a));
	const picked: Line[] = [];
	const want = opts.video ? 3 : room;
	for (const fresh of [true, false]) for (const l of ranked) {
		if (picked.length >= want) break;
		if (picked.includes(l) || (!opts.video && videos.has(l.video)) || (fresh && channels.has(String(l.channel)))) continue;
		picked.push(l); videos.add(l.video); channels.add(String(l.channel));
	}
	if (picked.length) await db('lex_example_checks').insert(picked.map((l) => ({ sense_id: senseId, line_id: l.id }))).onConflict(['sense_id', 'line_id']).ignore();
	return picked.length;
}

/** One row per suggested sentence with its meaning and what the meaning already has. A meaning that has enough stops waiting */
const LIST = `
	WITH heard AS (${HEARD}), has AS (SELECT sense_id, count(DISTINCT video)::int AS videos, count(DISTINCT channel)::int AS channels FROM heard GROUP BY 1)
	SELECT c.id, c.sense_id, c.line_id, coalesce(c.verdict, 'todo') AS status, c.checked_how, e.id AS entry_id, e.lemma, e.kind, e.cefr, e.freq_rank, s.pos,
		t.short AS meaning, coalesce(has.videos, 0) AS videos, coalesce(has.channels, 0) AS channels, l.text, l.start_ms, l.end_ms,
		sv.youtube_video_id AS video_id, sv.title, sv.channel_name AS channel,
		(coalesce(has.videos, 0) >= ${GOAL.videos} AND coalesce(has.channels, 0) >= ${GOAL.channels}) AS enough
	FROM lex_example_checks c JOIN lex_senses s ON s.id = c.sense_id JOIN lex_entries e ON e.id = s.entry_id
	JOIN video_lines l ON l.id = c.line_id JOIN source_videos sv ON sv.id = l.source_video_id
	LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN' LEFT JOIN has ON has.sense_id = c.sense_id`;

export type ExampleStatus = 'todo' | 'use' | 'no';
export async function exampleList(db: Db, opts: { status?: unknown; q?: unknown; page?: number; limit?: number } = {}) {
	const status: ExampleStatus = ['use', 'no'].includes(String(opts.status)) ? opts.status as ExampleStatus : 'todo';
	const limit = Math.min(50, Math.max(1, Math.round(opts.limit ?? 20)));
	const page = Math.max(1, Math.round(opts.page ?? 1));
	const q = String(opts.q ?? '').trim().toLowerCase().slice(0, 60);
	// Refused from the text alone was never a question for the team
	const shown = `(status <> 'no' OR checked_how = 'heard') AND (status <> 'todo' OR NOT enough) AND (:q = '' OR strpos(lower(lemma), :q) > 0)`;
	const dead = await silentPlaces(db, await db('lex_example_checks').distinct('sense_id').pluck('sense_id'));
	const { rows } = await db.raw(`
		WITH x AS MATERIALIZED (${LIST}), y AS (SELECT * FROM x WHERE ${shown})
		SELECT (SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*)::int AS n FROM y GROUP BY 1) k) AS counts,
			(SELECT count(*)::int FROM (SELECT sense_id FROM x GROUP BY sense_id HAVING bool_or(enough)) m) AS done,
			(SELECT count(DISTINCT sense_id)::int FROM x WHERE enough OR status <> 'no' OR checked_how = 'heard') AS senses,
			(SELECT jsonb_agg(p) FROM (SELECT * FROM y WHERE status = :status ORDER BY videos DESC, freq_rank NULLS LAST, lemma, sense_id, id LIMIT :limit OFFSET :offset) p) AS items`,
		{ q, status, limit, offset: (page - 1) * limit, dead });
	const r = rows[0];
	const counts = { todo: 0, use: 0, no: 0, ...(r.counts ?? {}) };
	return { items: r.items ?? [], total: counts[status], counts, senses: r.senses, done: r.done, goal: GOAL };
}

/**
 * verdict null: back to waiting. Accepting makes the sentence a place of the meaning; anything else takes it away (what
 * learners answered there stays in sense_listening_attempts)
 */
export async function saveExampleCheck(db: Db, id: string, verdict: unknown, userId: string | null) {
	if (verdict !== null && verdict !== 'use' && verdict !== 'no') throw new LineError('Kết quả duyệt không hợp lệ', 422);
	await db.transaction(async (trx: Db) => {
		const c = (await trx.raw(`
			SELECT c.sense_id, c.line_id, s.entry_id, e.lemma, l.source_video_id, l.start_ms, l.end_ms, l.text
			FROM lex_example_checks c JOIN lex_senses s ON s.id = c.sense_id JOIN lex_entries e ON e.id = s.entry_id JOIN video_lines l ON l.id = c.line_id
			WHERE c.id = ? FOR UPDATE OF c`, [id])).rows[0];
		if (!c) throw new LineError('Không có câu này', 404);
		const place = { owner_type: 'example', sense_id: c.sense_id, line_id: c.line_id };
		if (verdict === 'use') {
			if (!heardIn(c.text, [c.lemma])) throw new LineError('Câu này không còn nói từ đó. Tải lại danh sách.', 409);
			if (!await trx('lex_occurrences').where(place).first('id')) {
				try {
					await trx.transaction((sp: Db) => sp('lex_occurrences').insert({ ...place, entry_id: c.entry_id, owner_id: c.line_id, surface: c.lemma, source_video_id: c.source_video_id, start_ms: c.start_ms, end_ms: c.end_ms }));
				} catch (e: any) {
					if (e?.constraint === 'video_content_pool_split') throw new LineError('Video này để dành cho bài thi, không dùng được', 409);
					throw e;
				}
			}
		} else await trx('lex_occurrences').where(place).delete();
		await trx('lex_example_checks').where('id', id).update({ verdict, checked_how: verdict && 'heard', checked_by: verdict && userId, checked_at: verdict && trx.fn.now() });
	});
}
