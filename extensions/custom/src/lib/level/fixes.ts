/**
 * Yesterday's misses (web docs/adaptive-practice-spec.md 2). A question missed at the first, unassisted try comes back
 * from the next day, as ANOTHER question of the same spot (the same rule, else the same format, the nearest level):
 * hearing the same clip again would test the memory of its answer, not the ear. It goes first in the mix stage, in
 * place of a usual mix question, with a "Yesterday's slip" tag.
 *
 * learn_item_seen.owed = tries left (fix_tries on a miss), owed_at = the day of the last miss. A stand-in right: done
 * (owed 0). Wrong: one try less and it waits a day again. No try left, or older than fix_expire_days: dropped (the
 * skill's percent has fallen by then and the plan works on the skill itself). A stand-in missed is not a new miss to
 * fix: the slip stays the first question's.
 *
 * Words (FSRS has them) and M2 are not fixed. Misses of extra practice and of the Saturday test are: what comes back
 * is a practice question, never the test's.
 */
import { vnDay } from '../days';
import type { LevelRules } from './ability';
import { PLAYABLE } from './playable';
import { bForChoice, pOf, sampleKey, weightOf } from './fit';

type Db = any;
type FixRules = Pick<LevelRules, 'fix_on' | 'fix_tries' | 'fix_expire_days' | 'seen_days'> & Parameters<typeof weightOf>[3] & Parameters<typeof bForChoice>[1];
export type Candidate = { id: string; family: string; video: string; start: number; end: number; typed?: boolean };

/** A first, unassisted miss: one to fix */
export async function markMiss(db: Db, userId: string, itemId: string, family: string | null, r: FixRules) {
	if (!r.fix_on || !family || family === 'M2') return;
	await db('learn_item_seen').where({ user_id: userId, item_id: itemId }).update({ owed: r.fix_tries, owed_at: db.fn.now() });
}

/** A stand-in answered at its first, unassisted try: right = fixed, wrong = one try less, again tomorrow */
export async function settleFix(db: Db, userId: string, missedId: string, right: boolean) {
	const row = db('learn_item_seen').where({ user_id: userId, item_id: missedId }).where('owed', '>', 0);
	await (right ? row.update({ owed: 0 }) : row.update({ owed: db.raw('owed - 1'), owed_at: db.fn.now() }));
}

/** The sound skill a "did not hear the words" cause put on this miss, if it said one (lib/level/causes.ts refs end with the id) */
async function heardFamily(db: Db, userId: string, item: { id: string; source_id: string }): Promise<string | null> {
	const row = await db('miss_causes').where({ user_id: userId, cause: 'decode' }).where('family', 'like', 'D%')
		.where((q: any) => q.where('ref', 'like', `%:${item.id}`).orWhere('ref', 'like', `%:${item.source_id}`))
		.orderBy('created_at', 'desc').first('family');
	return row?.family ?? null;
}

/**
 * Up to n stand-ins for today: misses from before today and within fix_expire_days, the latest day first. `take` is
 * the session's bag (no stretch of a video twice in a week); `fit` the learner's skills and today's target, so among
 * equally close stand-ins the one that fits is likelier. `of`: stand-in id -> the missed question's id.
 */
export async function pickFixes(db: Db, userId: string, n: number, take: (c: Candidate) => boolean, r: FixRules,
	fit: { theta: (family: string) => number; target: number; p: Record<string, number> }): Promise<{ items: string[]; of: Record<string, string> }> {
	const items: string[] = [];
	const of: Record<string, string> = {};
	if (!r.fix_on || n <= 0) return { items, of };
	const missed = await db('learn_item_seen as m').join('learn_items as i', 'i.id', 'm.item_id')
		.where({ 'm.user_id': userId }).where('m.owed', '>', 0).whereNot('i.family', 'M2')
		.whereRaw(`(m.owed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < ?`, [vnDay()])
		.whereRaw('m.owed_at > now() - make_interval(days => ?)', [r.fix_expire_days])
		.orderByRaw(`(m.owed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date DESC, random()`).limit(n * 3)
		.select('i.id', 'i.source_id', 'i.family', 'i.skill_id', 'i.format', 'i.level');
	for (const m of missed) {
		if (items.length >= n) break;
		const heard = await heardFamily(db, userId, m);
		const family = heard ?? m.family;
		// a sound skill the cause named is a different skill: its rule and format are not the missed question's
		const same = family === m.family;
		const rows = (await db.raw(`
			SELECT i.id, i.family, i.b, i.level, i.uses, p.source_video_id AS video, p.start_ms AS start, p.end_ms AS "end", i.source = 'il_trap' AS typed,
				(? AND i.skill_id IS NOT DISTINCT FROM ?::uuid) AS rule, (? AND i.format = ?) AS form,
				EXISTS (SELECT 1 FROM user_topic_prefs t WHERE t.user_id = ? AND t.topic = p.topic) AS favourite
			FROM daily_learn_items i JOIN learn_passages p ON p.id = i.passage_id
			WHERE i.active AND i.state = 'practice' AND p.pool = 'practice'
				AND i.family = ? AND i.level BETWEEN ? AND ? AND i.id <> ?
				AND ${PLAYABLE}
				AND NOT EXISTS (SELECT 1 FROM learn_item_seen x WHERE x.user_id = ? AND x.item_id = i.id)
				AND NOT EXISTS (
					SELECT 1 FROM learn_item_seen s JOIN learn_passages sp ON sp.id = s.passage_id
					WHERE s.user_id = ? AND s.seen_at > now() - make_interval(days => ?)
						AND sp.source_video_id = p.source_video_id AND sp.start_ms < p.end_ms AND sp.end_ms > p.start_ms)
			ORDER BY random() LIMIT 60`,
			[same, m.skill_id, same, m.format, userId, family, m.level - 1, m.level + 1, m.id, userId, userId, r.seen_days])).rows;
		// the closest spot first (rule, then format, then level); among equals, drawn by how well each fits
		const ranked = rows.map((c: any) => {
			const p = pOf(fit.theta(c.family), bForChoice(c, r));
			return { c, p, key: [c.rule ? 0 : 1, c.form ? 0 : 1, Math.abs(c.level - m.level), sampleKey(weightOf(p, fit.target, c.favourite, r))] };
		}).sort((a: any, b: any) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.key[3] - b.key[3]);
		const got = ranked.find((x: any) => take(x.c));
		if (!got) continue; // nothing new to stand in today: tried again tomorrow
		items.push(got.c.id);
		of[got.c.id] = m.id;
		fit.p[got.c.id] = Math.round(got.p * 100) / 100;
	}
	return { items, of };
}
