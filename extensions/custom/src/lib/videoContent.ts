/**
 * What the video screen of the admin lists and edits (docs/plan-code-admin-moi.md, batch 2): the questions, the lines and the words
 * of one video, 20 a page. Saving a question goes through the same functions as fixing a report (lib/reportFix.ts), so the
 * rules for each source live in one place.
 */
import { fixAsk, read, type AskFix, type Target } from './reportFix';
import { ReportError } from './reports';
import { reviewItem } from './level/itemReview';
import { PLAYABLE } from './level/playable';
import { usedIn } from './lines';

type Db = any;
const BASE = 'vi-VN';
export const PAGE = 20;

/** The YouTube id in a pasted link, or the text itself when it is one; null for anything else */
export function youtubeIdOf(text: string): string | null {
	const t = text.trim();
	const link = /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i.exec(t);
	if (link) return link[1]!;
	// A title can be one word of 11 letters: an id nearly always has a digit, a dash or a capital inside
	return /^[\w-]{11}$/.test(t) && /[\d_-]|[a-z][A-Z]/.test(t) ? t : null;
}

const LIVE = `v.id IN (
	SELECT source_video_id FROM il_lessons WHERE status = 'published'
	UNION SELECT source_video_id FROM el_lessons WHERE status = 'published'
	UNION SELECT source_video_id FROM practice_videos WHERE status = 'published' AND source_video_id IS NOT NULL
	UNION SELECT passage_video_id FROM diag_forms WHERE status = 'published' AND passage_video_id IS NOT NULL
	UNION SELECT p.source_video_id FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id WHERE i.active AND i.state = 'test'
	UNION SELECT p.source_video_id FROM daily_learn_items i JOIN learn_passages p ON p.id = i.passage_id WHERE i.active AND i.state = 'practice' AND p.pool = 'practice' AND ${PLAYABLE})`;
/** `v` = source_videos. "In use" is the same places the detail screen counts (reasonsOf) */
export const VIDEO_STATE: Record<string, string> = {
	used: LIVE,
	unused: `NOT (${LIVE})`,
	todo: `v.id IN (SELECT l.source_video_id FROM transcript_line_reviews r JOIN video_lines l ON l.id = r.line_id WHERE r.resolved_at IS NULL
		UNION SELECT l.source_video_id FROM il_issues i JOIN il_lessons l ON l.id = i.lesson_id WHERE i.status = 'new'
		UNION SELECT l.source_video_id FROM el_issues i JOIN el_lessons l ON l.id = i.lesson_id WHERE i.status = 'new')
		OR v.youtube_video_id IN (SELECT video_id FROM level_issues WHERE status = 'new' AND video_id IS NOT NULL)`,
};

export type Part = 'questions' | 'lines' | 'words';
export const PARTS: Part[] = ['questions', 'lines', 'words'];

const page = async (db: Db, body: string, args: any[], order: string, n: number, filter = '', extra: any[] = []) => {
	const all = `WITH x AS (${body}) SELECT * FROM x ${filter ? `WHERE ${filter}` : ''}`;
	const [items, total] = await Promise.all([
		db.raw(`${all} ORDER BY ${order} LIMIT ${PAGE} OFFSET ?`, [...args, ...extra, (n - 1) * PAGE]),
		db.raw(`SELECT count(*)::int AS n FROM (${all}) y`, [...args, ...extra]),
	]);
	return { items: items.rows, total: total.rows[0].n as number };
};
/** Every question made from this video. A hidden one is listed too: it can be switched back on */
const QUESTIONS = `SELECT i.id, i.source, i.source_id, i.state, i.level, i.hidden_at IS NOT NULL AS hidden, p.start_ms, p.end_ms,
		coalesce(eq.prompt, il.gist_prompt, tq.prompt, s.text, nullif(trim(c.answer), ''), substring(c.transcript from '\\[([^]]+)\\]'), c.transcript, '') AS text
	FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
	LEFT JOIN el_questions eq ON i.source = 'el_question' AND eq.id = i.source_id
	LEFT JOIN il_lessons il ON i.source = 'il_gist' AND il.id = i.source_id
	LEFT JOIN test_questions tq ON i.source = 'test_question' AND tq.id = i.source_id
	LEFT JOIN il_sentences_v s ON i.source = 'il_trap' AND s.id = i.source_id
	LEFT JOIN listening_clips c ON i.source = 'clip' AND c.id = i.source_id
	WHERE p.source_video_id = ? AND i.active`;
const LINES = `SELECT l.id, l.start_ms, l.end_ms, l.text, t.text AS tr, coalesce(t.source_hash <> md5(l.text), false) AS stale
	FROM video_lines l LEFT JOIN video_line_translations t ON t.line_id = l.id AND t.languages_code = '${BASE}'
	WHERE l.source_video_id = ? AND l.kind = 'sentence'`;
const WORDS = `SELECT DISTINCT ON (e.lemma, o.sense_id) o.id, e.id AS entry_id, o.sense_id, e.lemma AS text, e.cefr AS level, t.short AS tr, o.start_ms, o.end_ms
	FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id LEFT JOIN lex_sense_translations t ON t.sense_id = o.sense_id AND t.lang = '${BASE}'
	WHERE o.sense_id IS NOT NULL AND (o.source_video_id = ? OR (o.owner_type = 'el_lesson' AND o.owner_id IN (SELECT id FROM el_lessons WHERE source_video_id = ?)))
	ORDER BY e.lemma, o.sense_id, o.start_ms`;

export async function videoPart(db: Db, video: string, part: Part, opts: { page: number; q: string; todo?: boolean }) {
	const like = `%${opts.q.replace(/[\\%_]/g, '\\$&')}%`;
	const find = opts.q ? "(text ILIKE ? OR coalesce(tr, '') ILIKE ?)" : '';
	if (part === 'questions') return page(db, QUESTIONS, [video], 'start_ms, source, text', opts.page, opts.q ? 'text ILIKE ?' : '', opts.q ? [like] : []);
	if (part === 'words') return page(db, WORDS, [video, video], 'text, id', opts.page, find, opts.q ? [like, like] : []);
	return page(db, LINES, [video], 'start_ms', opts.page, [find, opts.todo ? "(coalesce(tr, '') = '' OR stale)" : ''].filter(Boolean).join(' AND '), opts.q ? [like, like] : []);
}

export async function partCounts(db: Db, video: string) {
	const one = async (sql: string, args: any[]) => (await db.raw(`SELECT count(*)::int AS n FROM (${sql}) x`, args)).rows[0].n as number;
	const [questions, lines, words, no_tr] = await Promise.all([one(QUESTIONS, [video]), one(LINES, [video]), one(WORDS, [video, video]),
		one(`SELECT * FROM (${LINES}) l WHERE coalesce(tr, '') = '' OR stale`, [video])]);
	return { questions, lines, words, no_tr };
}

/** Where a line shows, in the words of the screen: read before its English or its time is changed */
export async function lineUses(db: Db, id: string): Promise<string[]> {
	const names: Record<string, string> = { intensive: 'Intensive', extensive: 'Extensive', test: 'Câu test tuần', diag: 'Bài test nghe' };
	const uses = (await usedIn(db, [id])).get(id) ?? [];
	return [...new Set(uses.map((u) => (u.kind === 'test' ? names.test! : `${names[u.kind]}: ${u.title}`)))];
}

const targetOf = async (db: Db, item: { source: string; source_id: string }): Promise<Target | null> => {
	if (item.source === 'el_question') { const q = await db('el_questions').where('id', item.source_id).first('lesson_id'); return q ? { src: 'el', id: item.source_id, lesson: q.lesson_id } : null; }
	if (item.source === 'il_gist') return { src: 'gist', lesson: item.source_id };
	if (item.source === 'test_question') return { src: 'test', id: item.source_id };
	return item.source === 'clip' ? { src: 'clip', id: item.source_id } : null;
};
const itemOf = async (db: Db, id: string) => {
	const item = await db('learn_items').where({ id, active: true }).first('id', 'source', 'source_id', 'state', 'hidden_at');
	if (!item) throw new ReportError('Không có câu hỏi này', 404);
	return item;
};

/** One question with what can be edited of it; `values` null = `reason` says where it is edited instead */
export async function questionOf(db: Db, id: string) {
	const item = await itemOf(db, id);
	const t = await targetOf(db, item);
	const now = t ? await read(db, t) : { values: null, reason: 'Câu điền từ lấy từ câu của bài Intensive. Muốn đổi thì sửa câu ở tab Lời và phụ đề, hoặc mở bài Intensive.' };
	return { id, source: item.source, source_id: item.source_id, state: item.state, hidden: !!item.hidden_at, ...now };
}
export async function saveQuestion(db: Db, id: string, body: AskFix) {
	if (!body || typeof body.expected !== 'object' || !body.expected) throw new ReportError('Thiếu nội dung đang có', 400);
	await db.transaction(async (trx: Db) => {
		const t = await targetOf(trx, await itemOf(trx, id));
		if (!t) throw new ReportError('Câu này không sửa ở đây được', 422);
		await fixAsk(trx, t, body);
	});
	return questionOf(db, id);
}
/** Stop asking it in the daily session, or ask it again */
export async function hideQuestion(db: Db, id: string, hidden: boolean) {
	await itemOf(db, id);
	await reviewItem(db, id, { hidden });
	return questionOf(db, id);
}
/** The meaning a word has here: only the Vietnamese shown to the learner */
export async function saveWordMeaning(db: Db, senseId: string, short: string, expected: string) {
	const s = await db('lex_senses').where('id', senseId).first('id', 'entry_id');
	if (!s) throw new ReportError('Không có nghĩa này', 404);
	await db.transaction((trx: Db) => fixAsk(trx, { src: 'word', sense: s.id, entry: s.entry_id }, { short, expected: { short: expected } }));
}
