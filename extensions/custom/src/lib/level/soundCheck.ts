/**
 * Questions a person has to listen to before the daily session may ask them: the ones of a rule with
 * listening_skills.sound_check (first: -ed endings). The view daily_learn_items keeps the rest out
 * (database/migrations/2027-04-11_sound_checks.sql). A verdict holds for the answer and the times it was given on.
 */
import { BASE, LevelError, questionsOf } from './levelQuestions';
import { PLAYABLE } from './playable';

type Db = any;
export const VERDICTS = ['clear', 'hard', 'unclear'] as const;
export type Verdict = (typeof VERDICTS)[number];
/** todo: never listened to, or changed since */
export type CheckStatus = 'todo' | Verdict;
export type SoundRow = {
	id: string; source: string; skill: string; level: number; status: CheckStatus; changed: boolean
	question: string; answer: string; wrong: string[]
	video_id: string; source_video_id: string; start_ms: number; end_ms: number
}

/** Every question that needs a check and could be asked (a clip with no wrong choices cannot), with the verdict that still holds */
const LIST = `
	SELECT i.id, i.source, i.source_id, i.source_key, i.answer_hash, i.level, k.name AS skill, p.source_video_id, p.start_ms, p.end_ms,
		(c.source IS NOT NULL AND c.status IS NULL) AS changed, coalesce(c.status, 'todo') AS status
	FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
	JOIN listening_skills k ON k.id = i.skill_id AND k.sound_check
	LEFT JOIN LATERAL (
		SELECT s.source, CASE WHEN s.answer_hash IS NOT DISTINCT FROM i.answer_hash AND s.start_ms = p.start_ms AND s.end_ms = p.end_ms THEN s.verdict END AS status
		FROM sound_checks s WHERE s.source = i.source AND s.source_id = i.source_id AND s.source_key = i.source_key) c ON true
	WHERE i.active AND i.state = 'practice' AND p.pool = 'practice' AND ${PLAYABLE}`;

export async function soundList(db: Db, opts: { status?: unknown; page?: number; limit?: number } = {}) {
	const status: CheckStatus = VERDICTS.includes(opts.status as Verdict) ? opts.status as Verdict : 'todo';
	const limit = Math.min(50, Math.max(1, Math.round(opts.limit ?? 20)));
	const page = Math.max(1, Math.round(opts.page ?? 1));
	const counts: Record<CheckStatus, number> = { todo: 0, clear: 0, hard: 0, unclear: 0 };
	for (const r of (await db.raw(`SELECT status, count(*)::int AS n FROM (${LIST}) x GROUP BY 1`)).rows) counts[r.status as CheckStatus] = r.n;
	const rows: any[] = (await db.raw(`SELECT * FROM (${LIST}) x WHERE status = ? ORDER BY level, id LIMIT ? OFFSET ?`, [status, limit, (page - 1) * limit])).rows;
	const questions = await questionsOf(db, rows.map((r) => r.id), BASE);
	const items: SoundRow[] = rows.flatMap((r) => {
		const q = questions.get(r.id);
		if (!q) return [];
		return [{
			id: r.id, source: r.source, skill: r.skill, level: r.level, status: r.status, changed: r.changed,
			question: q.typed ? `${q.typed.before}___${q.typed.after}` : q.prompt || q.line || '',
			answer: q.typed?.answer ?? q.options.find((o) => o.id === q.answer_id)?.text ?? '',
			wrong: q.typed ? [] : q.options.filter((o) => o.id !== q.answer_id).map((o) => o.text),
			video_id: q.video_id, source_video_id: r.source_video_id, start_ms: q.start, end_ms: q.end,
		}];
	});
	return { items, total: counts[status], counts };
}

/** verdict null: back to "not listened to" */
export async function saveSoundCheck(db: Db, id: string, verdict: unknown, userId: string | null) {
	if (verdict !== null && !VERDICTS.includes(verdict as Verdict)) throw new LevelError(422, 'BAD_VERDICT');
	const r = (await db.raw(`SELECT * FROM (${LIST}) x WHERE id = ?`, [id])).rows[0];
	if (!r) throw new LevelError(404, 'NOT_FOUND');
	const key = { source: r.source, source_id: r.source_id, source_key: r.source_key };
	if (verdict === null) { await db('sound_checks').where(key).delete(); return; }
	await db('sound_checks').insert({ ...key, verdict, answer_hash: r.answer_hash, start_ms: r.start_ms, end_ms: r.end_ms, checked_by: userId, checked_at: db.fn.now() })
		.onConflict(['source', 'source_id', 'source_key']).merge();
}
