/**
 * The videos a meaning can be heard in, in one definition: what the admin counts as "enough videos" (lib/wordExamples.ts) is
 * what a review can play (lib/wordRecall.ts). And which of them the learner has already met the word in.
 */
import { heardIn, nearestSaying } from './level/levelWords';

type Db = any;

/** Videos kept for tests are never used for practice */
export const NOT_TEST = (video: string) => `NOT EXISTS (SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = ${video} AND u.pool = 'test')
	AND NOT EXISTS (SELECT 1 FROM video_content_pool p WHERE p.video_id = ${video} AND p.pool = 'test')`;

/** The places a meaning may be played at, as rows of `o`, `l` (its Extensive lesson), `vl` (its line), `sv` (its video).
 *  Not a draft or hidden lesson, not a video taken down; an 'example' is there only because a person listened and accepted it */
export const HEARABLE = `FROM lex_occurrences o LEFT JOIN el_lessons l ON o.owner_type = 'el_lesson' AND l.id = o.owner_id
	LEFT JOIN video_lines vl ON vl.id = o.line_id
	JOIN source_videos sv ON sv.id = coalesce(l.source_video_id, o.source_video_id)
	WHERE o.sense_id IS NOT NULL AND sv.status = 'published' AND sv.youtube_video_id IS NOT NULL AND ${NOT_TEST('sv.id')}
		AND ((o.owner_type = 'el_lesson' AND l.status = 'published' AND o.start_ms IS NOT NULL)
			OR (o.owner_type IN ('word', 'example') AND vl.source_video_id = sv.id AND o.end_ms > o.start_ms))`;

/** Hearable places whose video does not say the word where it should (no line there, or its text was changed): never played */
export async function silentPlaces(db: Db, senseIds: string[]): Promise<string[]> {
	if (!senseIds.length) return [];
	const { rows } = await db.raw(`
		SELECT o.id, o.owner_type, o.start_ms, o.surface, (SELECT e.lemma FROM lex_entries e WHERE e.id = o.entry_id) AS lemma, vl.text,
			CASE WHEN o.owner_type = 'el_lesson' THEN (SELECT jsonb_agg(jsonb_build_object('start', n.start_ms, 'end', n.end_ms, 'text', n.text)) FROM video_lines n
				WHERE n.source_video_id = sv.id AND n.start_ms <= o.start_ms + 10000 AND n.end_ms >= o.start_ms - 10000) END AS near
		${HEARABLE} AND o.sense_id = ANY(?::uuid[])`, [senseIds]);
	return rows.filter((r: any) => {
		const text = r.owner_type === 'el_lesson' ? nearestSaying(r.near ?? [], Number(r.start_ms), [r.surface, r.lemma])?.text : r.text;
		return !text || !heardIn(text, [r.surface, r.lemma]);
	}).map((r: any) => r.id);
}

/**
 * Videos the learner has met this meaning in, and when last: answered or played there in a review, saved from there, or a
 * whole lesson of that video finished (one only opened or left part-way is not "met": metNow says "not known" for it).
 * Kept by video, so taking an example away changes nothing.
 */
export async function videosMet(db: Db, userId: string, senseId: string): Promise<Map<string, number>> {
	const { rows } = await db.raw(`
		SELECT video, max(at) AS at FROM (
			SELECT video_id AS video, coalesce(closed_at, issued_at) AS at FROM sense_listening_attempts WHERE user_id = :userId AND sense_id = :senseId
			UNION ALL SELECT video_id, saved_at FROM learner_sense_contexts WHERE user_id = :userId AND sense_id = :senseId
			UNION ALL SELECT l.source_video_id, a.finished_at FROM el_attempts a JOIN el_lessons l ON l.id = a.lesson_id WHERE a.user_id = :userId AND a.finished_at IS NOT NULL
			UNION ALL SELECT l.source_video_id, a.finished_at FROM il_attempts a JOIN il_lessons l ON l.id = a.lesson_id WHERE a.user_id = :userId AND a.finished_at IS NOT NULL
		) m WHERE video IS NOT NULL GROUP BY video`, { userId, senseId });
	return new Map(rows.map((r: any) => [String(r.video), new Date(r.at).getTime()]));
}

/** Videos not met yet first, then the one met longest ago. `turn` moves the start along, for a learner with no history kept */
export function freshFirst<T extends { video: string }>(places: T[], met: Map<string, number>, turn = 0): T[] {
	const at = places.length ? turn % places.length : 0;
	return [...places.slice(at), ...places.slice(0, at)].sort((a, b) => (met.get(String(a.video)) ?? 0) - (met.get(String(b.video)) ?? 0));
}

/**
 * What is kept with an answer, as it is at that moment: the video of the place, whether the word was met there before, and
 * when the learner last met this meaning anywhere (a review of the word with no known place counts: review_log).
 * `met_before` is null when a lesson of that video was worked on but not finished: the word may or may not have been heard,
 * so the answer is left out of the measure (database/tools/new_video_recall.sql).
 */
export async function metNow(db: Db, userId: string, senseId: string, placeId: string): Promise<{ video_id: string | null; met_before: boolean | null; last_met_at: Date | null }> {
	const [place, met, last] = await Promise.all([
		db.raw(`SELECT coalesce(l.source_video_id, o.source_video_id, v.source_video_id) AS video FROM lex_occurrences o
			LEFT JOIN el_lessons l ON o.owner_type = 'el_lesson' AND l.id = o.owner_id LEFT JOIN video_lines v ON v.id = o.line_id WHERE o.id = ?`, [placeId]),
		videosMet(db, userId, senseId),
		db.raw(`SELECT max(at) AS at FROM (
			SELECT closed_at AS at FROM sense_listening_attempts WHERE user_id = :userId AND sense_id = :senseId
			UNION ALL SELECT saved_at FROM learner_sense_contexts WHERE user_id = :userId AND sense_id = :senseId
			UNION ALL SELECT g.date_created FROM user_words w JOIN review_log g ON g.card_id = w.id AND g.card_kind = 'word'
				WHERE w.user_id = :userId AND kept_sense(w.sense_id) = kept_sense(:senseId)) m`, { userId, senseId }),
	]);
	const video = place.rows[0]?.video ? String(place.rows[0].video) : null;
	const partly = video && !met.has(video) && (await db.raw(`SELECT 1 FROM el_attempts a JOIN el_lessons l ON l.id = a.lesson_id
			WHERE a.user_id = :userId AND l.source_video_id = :video AND (a.part > 0 OR a.answers <> '{}'::jsonb)
		UNION ALL SELECT 1 FROM il_attempts a JOIN il_lessons l ON l.id = a.lesson_id WHERE a.user_id = :userId AND l.source_video_id = :video
			AND (a.gist_choice IS NOT NULL OR EXISTS (SELECT 1 FROM il_results r WHERE r.attempt_id = a.id) OR EXISTS (SELECT 1 FROM il_notes n WHERE n.attempt_id = a.id)) LIMIT 1`, { userId, video })).rows.length > 0;
	return { video_id: video, met_before: video && !partly ? met.has(video) : null, last_met_at: last.rows[0]?.at ?? null };
}
