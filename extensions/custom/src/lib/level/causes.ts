/**
 * Why a learner missed (table miss_causes, web docs/archive/one-daily-path-plan.md 6). Written from:
 *   - a missed meaning question found after a replay (session, Extensive): step 1 = lost in the long audio (M1),
 *     step 2 = did not hear the words (a sound skill), 3 = had to be shown
 *   - the labels a learner puts on Intensive misses: heard unclearly / misheard = a sound skill, new word = vocab
 * Read by the planner. A cause is a guess (a pick among 3 can be luck), so it never moves a skill's percent: it only
 * chooses what to practise, and only once it repeats (causeRules below).
 */
import type { LevelRules } from './ability';
import { LevelError } from './levelQuestions';

type Db = any;
export type Cause = 'lost' | 'decode' | 'vocab' | 'shown';

/** When causes are believed: this many decode misses, on this many days (and more than the "lost" ones), in a window
 *  of days. The numbers are guesses to look at again with real data (database/tools/miss_causes_review.sql); they live in
 *  growth_settings.level_rules (cause_*), so they change without a release. */
export type CauseNeed = { min: number; days: number };
export const causeRules = (r: Pick<LevelRules, 'cause_min' | 'cause_days' | 'cause_window_days' | 'cause_mix_min' | 'cause_mix_days'>) => ({
	week: { min: r.cause_min, days: r.cause_days, windowDays: r.cause_window_days },
	mix: { min: r.cause_mix_min, days: 1, windowDays: r.cause_mix_days },
});

/** One cause per answer; a label changed later overwrites it, a label taken off (null) removes it */
export async function saveCause(db: Db, userId: string, source: 'session' | 'el' | 'il', ref: string, cause: Cause | null, family: string | null) {
	if (!cause) return db('miss_causes').where({ user_id: userId, source, ref }).delete();
	await db('miss_causes').insert({ user_id: userId, source, ref, cause, family, created_at: db.fn.now() })
		.onConflict(['user_id', 'source', 'ref']).merge(['cause', 'family', 'created_at']);
}

/** A sound skill heard in the same stretch of the same video as this item (the words that hid the answer), or null */
async function soundNear(db: Db, itemId: string, at?: { start: number; end: number } | null): Promise<string | null> {
	const row = (await db.raw(`
		SELECT i.family FROM learn_items me JOIN learn_passages mp ON mp.id = me.passage_id
		JOIN learn_passages p ON p.source_video_id = mp.source_video_id
			AND p.start_ms < coalesce(?::int, mp.end_ms) AND p.end_ms > coalesce(?::int, mp.start_ms)
		JOIN learn_items i ON i.passage_id = p.id AND i.family LIKE 'D%' AND i.active
		WHERE me.id = ?
		GROUP BY i.family ORDER BY count(*) DESC LIMIT 1`, [at?.end ?? null, at?.start ?? null, itemId])).rows[0];
	return row?.family ?? null;
}

/** A missed meaning question found at a replay step (1, 2) or shown (3) */
export async function saveFound(db: Db, userId: string, source: 'session' | 'el', ref: string, item: { id: string; family: string }, found: number, at?: { start: number; end: number } | null) {
	if (found === 1) return saveCause(db, userId, source, ref, 'lost', 'M1');
	if (found === 2) return saveCause(db, userId, source, ref, 'decode', await soundNear(db, item.id, at));
	if (found === 3) return saveCause(db, userId, source, ref, 'shown', item.family);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /level/found: an Extensive question of the learner's own attempt, missed and found at a replay step */
export async function saveElFound(db: Db, userId: string, body: any) {
	const qid = String(body?.question_id || '');
	const aid = String(body?.attempt_id || '');
	const found = Math.round(Number(body?.found));
	if (!UUID.test(qid) || !UUID.test(aid) || !(found >= 1 && found <= 3)) throw new LevelError(400, 'BAD_REQUEST');
	if (!(await db('el_attempts').where({ id: aid, user_id: userId }).first('id'))) throw new LevelError(404, 'NOT_FOUND');
	const item = await db('learn_items').where({ source: 'el_question', source_id: qid }).first('id', 'family');
	if (item) await saveFound(db, userId, 'el', `${aid}:${qid}`, item, found);
}

/** What an Intensive label says about the miss: heard unclearly / misheard = did not hear the words, a new word = vocab,
 *  a spelling slip = nothing (it was heard) */
export const causeOfLabel = (kind: string): Cause | null => (kind === 'blur' || kind === 'other' ? 'decode' : kind === 'new' ? 'vocab' : null);

/** POST /level/il-labels: the labels on the misses of the learner's own Intensive attempt. A "did not hear" miss goes
 *  to the sound skill of the rule it is on (its slug), else to none (counted for the weakest) */
export async function saveIlLabels(db: Db, userId: string, body: any) {
	const aid = String(body?.attempt_id || '');
	if (!UUID.test(aid) || !(await db('il_attempts').where({ id: aid, user_id: userId }).first('id'))) throw new LevelError(404, 'NOT_FOUND');
	for (const it of (Array.isArray(body?.items) ? body.items : []).slice(0, 80)) {
		const key = String(it?.key || '').slice(0, 80);
		if (!key) continue;
		const cause = causeOfLabel(String(it?.kind));
		const family = cause === 'decode' && it?.skill ? (await db.raw(`
			SELECT i.family FROM learn_items i JOIN listening_skills s ON s.id = i.skill_id
			WHERE s.slug = ? AND i.family LIKE 'D%' GROUP BY i.family ORDER BY count(*) DESC LIMIT 1`, [String(it.skill).slice(0, 80)])).rows[0]?.family ?? null : null;
		await saveCause(db, userId, 'il', `${aid}:${key}`, cause, family);
	}
}

/**
 * The sound skill the causes point at, or null when they do not say enough. `days`: how far back; a null family
 * (a sound skill not known) counts for the weakest of `sounds` (the learner's sound skills, weakest first).
 */
export async function soundFromCauses(db: Db, userId: string, sounds: string[], days: number, need: CauseNeed): Promise<string | null> {
	const rows: { cause: Cause; family: string | null; day: string }[] = (await db.raw(`
		SELECT cause, family, to_char(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day
		FROM miss_causes WHERE user_id = ? AND created_at > now() - make_interval(days => ?) AND cause IN ('lost', 'decode')`, [userId, days])).rows;
	const decode = rows.filter((r) => r.cause === 'decode');
	const lost = rows.length - decode.length;
	if (decode.length < need.min || new Set(decode.map((r) => r.day)).size < need.days || decode.length <= lost) return null;
	const count = new Map<string, number>();
	for (const r of decode) {
		const f = r.family ?? sounds[0];
		if (f && sounds.includes(f)) count.set(f, (count.get(f) ?? 0) + 1);
	}
	return [...count.entries()].sort((a, b) => b[1] - a[1] || sounds.indexOf(a[0]) - sounds.indexOf(b[0]))[0]?.[0] ?? null;
}
