/**
 * "I forget the last sentence" (web docs/level-week-model.md 2): a missed meaning question found as soon as its own
 * sentence was played again was lost in the long audio, not misheard (cause `lost`, lib/level/causes.ts).
 *
 * The practice: a detail question, but only a short stretch of its video is played. The answer is said early and the
 * talk goes on, so it has to be kept in mind. The stretch starts at 20 seconds and grows one step when most were
 * right, and steps back when most were wrong. The stretch played is kept on the stage (`cut`), the step too (`hold`).
 * A shortened question is easier than its difficulty says, so it moves no percent (levelSession.ts saveAnswer).
 */
import type { LevelRules } from './ability';

type Db = any;
/** Seconds of audio at each step */
export const HOLD_STEPS = [20, 30, 45, 60];
export const HOLD_ITEMS = 3;
/** What must still be said after the answer: without it there is nothing to keep in mind */
const AFTER_MS = 5000;

export type Cut = { start: number; end: number };
export type Line = { start: number; end: number };

/** Enough misses "lost in the audio" lately, and at least as many as "did not hear the words" */
export async function needsHold(db: Db, userId: string, r: Pick<LevelRules, 'cause_mix_min' | 'cause_window_days'>): Promise<boolean> {
	const rows = await db('miss_causes').where('user_id', userId).whereIn('source', ['session', 'el']).whereIn('cause', ['lost', 'decode'])
		.whereRaw('created_at > now() - make_interval(days => ?)', [r.cause_window_days]).select('cause');
	const lost = rows.filter((x: any) => x.cause === 'lost').length;
	return lost >= r.cause_mix_min && lost >= rows.length - lost;
}

/** The step after one round: two thirds right goes up, under one third goes back */
export const stepAfter = (step: number, right: number, total: number) =>
	Math.min(HOLD_STEPS.length - 1, Math.max(0, !total ? step : right / total >= 2 / 3 ? step + 1 : right / total < 1 / 3 ? step - 1 : step));

/** Today's step, from the last finished session that had this practice */
export async function holdStep(db: Db, userId: string): Promise<number> {
	const row = await db('plan_sessions').where({ user_id: userId, status: 'finished' })
		.whereRaw(`EXISTS (SELECT 1 FROM jsonb_array_elements(stages) st WHERE jsonb_exists(st, 'cut'))`).orderBy('finished_at', 'desc').first('stages');
	const stage = (row?.stages || []).find((s: any) => s.cut);
	if (!stage) return 0;
	const answers = Object.keys(stage.cut).map((id) => stage.answers?.[id]).filter(Boolean);
	return stepAfter(Number(stage.hold) || 0, answers.filter((a: any) => a.right).length, answers.length);
}

/**
 * The stretch to play: whole sentences, from the one before the answer (when there is room) to about `seconds`,
 * with something still said after the answer. null: this question cannot be cut to that length.
 */
export function cutOf(lines: Line[], answer: Cut, seconds: number): Cut | null {
	const first = lines.findIndex((l) => l.end > answer.start);
	if (first < 0) return null;
	const max = seconds * 1300;
	for (const from of first > 0 ? [first - 1, first] : [first]) {
		const start = lines[from]!.start;
		let best: Cut | null = null;
		for (const l of lines.slice(from)) {
			if (l.end - start > max) break;
			if (l.end >= answer.end + AFTER_MS && l.end - start >= seconds * 700
				&& (!best || Math.abs(l.end - start - seconds * 1000) < Math.abs(best.end - start - seconds * 1000))) best = { start, end: l.end };
		}
		if (best) return best;
	}
	return null;
}

type Found = { id: string; family: string; video: string; start: number; end: number };

/** Up to n detail questions near the level, each with the stretch to play */
export async function pickHold(db: Db, userId: string, level: number, n: number, seconds: number, take: (c: Found) => boolean, seenDays: number): Promise<{ items: string[]; cut: Record<string, Cut> }> {
	const out: { items: string[]; cut: Record<string, Cut> } = { items: [], cut: {} };
	if (n <= 0) return out;
	const rows = (await db.raw(`
		SELECT i.id, i.family, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end", q.answer_start, q.answer_end
		FROM learn_items i JOIN learn_passages p ON p.id = i.passage_id
		JOIN el_questions q ON q.id = i.source_id AND q.segment_id IS NOT NULL
		WHERE i.source = 'el_question' AND i.family = 'M3' AND i.active AND i.state = 'practice' AND p.pool = 'practice'
			AND i.level BETWEEN ? AND ? AND q.answer_start IS NOT NULL AND q.answer_end + ? < p.end_ms
			AND NOT EXISTS (
				SELECT 1 FROM learn_item_seen s JOIN learn_passages sp ON sp.id = s.passage_id
				WHERE s.user_id = ? AND s.seen_at > now() - make_interval(days => ?)
					AND sp.source_video_id = p.source_video_id AND sp.start_ms < p.end_ms AND sp.end_ms > p.start_ms)
		ORDER BY abs(i.level - ?), random() LIMIT 60`, [Math.max(1, level - 2), Math.min(9, level + 1), AFTER_MS, userId, seenDays, level])).rows;
	if (!rows.length) return out;
	const lines = await db('video_lines').whereIn('source_video_id', [...new Set(rows.map((r: any) => r.video))]).where('kind', 'sentence')
		.orderBy('start_ms').select('source_video_id', 'start_ms', 'end_ms');
	for (const r of rows) {
		if (out.items.length >= n) break;
		const said = lines.filter((l: any) => l.source_video_id === r.video && l.start_ms >= r.start - 500 && l.end_ms <= r.end + 500).map((l: any) => ({ start: l.start_ms, end: l.end_ms }));
		const cut = cutOf(said, { start: r.answer_start, end: r.answer_end }, seconds);
		if (!cut || !take({ id: r.id, family: r.family, video: r.video, start: r.start, end: r.end })) continue;
		out.items.push(r.id);
		out.cut[r.id] = cut;
	}
	return out;
}
