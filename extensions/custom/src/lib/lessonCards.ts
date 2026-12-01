/**
 * The "For you" lists of Intensive and Extensive read every published lesson's card on every visit. What a card says
 * about the lesson is the same for everyone, so it is read once per language and shared for a short while; what it
 * says about the learner (done, in progress) is read fresh and laid over it, so it follows their last answer.
 * An edit in the admin reaches learners within SHARED_MS; the team itself always reads fresh.
 */
import { RESUME_DAYS } from './extensive';

export const SHARED_MS = 30_000;
const store = new Map<string, { at: number; rows: Promise<any[]> }>();

/** The cards under `key` (kind and language), read by `load` when there are none or they are old */
export function sharedCards(key: string, load: () => Promise<any[]>, fresh = false): Promise<any[]> {
	if (fresh) return load();
	const hit = store.get(key);
	if (hit && Date.now() - hit.at < SHARED_MS) return hit.rows;
	// The promise is kept, so visitors arriving while it is read wait for the same one
	const rows = load();
	store.set(key, { at: Date.now(), rows });
	rows.catch(() => store.delete(key));
	// A made-up language code is a new key: keep the store small
	if (store.size > 40) store.delete(store.keys().next().value as string);
	return rows;
}

/** Intensive: the lessons this learner has a go at. open_done: sentences answered in the unfinished go */
export async function ilGoes(database: any, userId: string): Promise<Map<string, { done: boolean; open: boolean; open_done: number }>> {
	const { rows } = await database.raw(`
		SELECT a.lesson_id AS id, bool_or(a.finished_at IS NOT NULL) AS done, bool_or(a.finished_at IS NULL) AS open,
			coalesce(sum(r.n), 0)::int AS open_done
		FROM il_attempts a
		LEFT JOIN LATERAL (SELECT count(*) AS n FROM il_results r WHERE r.attempt_id = a.id AND r.round = 1 AND a.finished_at IS NULL) r ON true
		WHERE a.user_id = ? GROUP BY a.lesson_id`, [userId]);
	return new Map(rows.map((r: any) => [r.id, { done: r.done, open: r.open, open_done: r.open_done }]));
}

/** Extensive: finished, and the part (1-based) of a go still open that can be resumed */
export async function elGoes(database: any, userId: string): Promise<Map<string, { done: boolean; open_part: number | null }>> {
	const resumable = `finished_at IS NULL AND date_created > now() - interval '${Number(RESUME_DAYS)} days'`;
	const { rows } = await database.raw(`
		SELECT lesson_id AS id, bool_or(finished_at IS NOT NULL) AS done,
			CASE WHEN bool_or(${resumable}) THEN (array_agg(part ORDER BY part DESC) FILTER (WHERE ${resumable}))[1] + 1 END AS open_part
		FROM el_attempts WHERE user_id = ? GROUP BY lesson_id`, [userId]);
	return new Map(rows.map((r: any) => [r.id, { done: r.done, open_part: r.open_part }]));
}
