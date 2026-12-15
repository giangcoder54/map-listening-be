/**
 * The learner's listening mistakes, in numbers (profile page, Today page): one source, so the two never disagree.
 *
 *   skills   how often a question of the next level is heard right, per skill of the level (lib/level/ability.ts),
 *            weakest first; `target` (bar_full_at) is what each needs
 *   others   the skills of other levels the learner has met, and the next level's
 *   meaning  the main idea, with why its questions go wrong: too fast, lost in the audio, only read and never heard
 *
 * A reason is said only with enough answers behind it; before that the status is 'watch'.
 */
import { familiesOfLevel, loadLevelRules, skillsOf, type LevelRules, type SkillState } from './ability';
import { familyNames } from './levelQuestions';

type Db = any;
export type MistakeRow = { code: string; name: string; example: string | null; percent: number | null; status: SkillState['status']; weakest?: boolean };
type Share = { right: number; n: number };
type ReasonStatus = 'yes' | 'no' | 'watch';
export type Reasons = {
	speed: { slow: Share; fast: Share; status: ReasonStatus }
	memory: { n: number; of: number; status: ReasonStatus }
	subs: { n: number; of: number; status: ReasonStatus }
};

/** Words a minute: under = slow, at or over = the speed people talk at */
const SLOW_WPM = 130;
const FAST_WPM = 160;
/** Answers on each side, and the gap in points, before speed is called a reason */
const SPEED_MIN = 10;
const SPEED_GAP = 15;
/** Misses heard again before one way of missing is called a reason, and its share of them */
const FOUND_MIN = 10;
const FOUND_SHARE = 0.4;
const DAYS = 60;

export const speedStatus = (slow: Share, fast: Share): ReasonStatus =>
	slow.n < SPEED_MIN || fast.n < SPEED_MIN ? 'watch' : (slow.right / slow.n - fast.right / fast.n) * 100 >= SPEED_GAP ? 'yes' : 'no';
export const foundStatus = (n: number, of: number): ReasonStatus => (of < FOUND_MIN ? 'watch' : n / of >= FOUND_SHARE ? 'yes' : 'no');

async function examplesOf(db: Db, lang: string): Promise<(code: string) => string | null> {
	const rows = await db('diag_group_translations').whereIn('lang', [lang, 'vi-VN']).whereNotNull('example').select('group_code', 'lang', 'example');
	return (code) => (rows.find((r: any) => r.group_code === code && r.lang === lang) ?? rows.find((r: any) => r.group_code === code))?.example ?? null;
}

/** These skills as rows to show; a skill never asked has no percent */
export async function mistakeRows(db: Db, userId: string, level: number, families: string[], lang: string, rules?: LevelRules): Promise<MistakeRow[]> {
	const [states, name, example] = [await skillsOf(db, userId, level, families, rules), await familyNames(db, lang), await examplesOf(db, lang)];
	return states.map((s) => ({ code: s.family, name: name(s.family), example: example(s.family), percent: s.n ? s.percent : null, status: s.status }));
}

/** The weakest first; one never asked goes last */
const byPercent = (a: MistakeRow, b: MistakeRow) => (a.percent ?? 999) - (b.percent ?? 999);

async function reasonsOf(db: Db, userId: string): Promise<Reasons> {
	// first, unhelped answers to meaning questions of the sessions; a shortened stretch (hold.ts) is another task
	const heard = (await db.raw(`
		SELECT count(*) FILTER (WHERE p.wpm < :slow) AS slow_n, count(*) FILTER (WHERE p.wpm < :slow AND (a.value->>'right')::boolean) AS slow_right,
			count(*) FILTER (WHERE p.wpm >= :fast) AS fast_n, count(*) FILTER (WHERE p.wpm >= :fast AND (a.value->>'right')::boolean) AS fast_right
		FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st CROSS JOIN LATERAL jsonb_each(coalesce(st->'answers', '{}'::jsonb)) a
		JOIN learn_items i ON i.id = a.key::uuid JOIN learn_passages p ON p.id = i.passage_id
		WHERE s.user_id = :userId AND s.last_at > now() - make_interval(days => :days) AND i.family LIKE 'M%'
			AND a.value->>'slow' IS NULL AND NOT coalesce(jsonb_exists(st->'cut', a.key), false)`, { slow: SLOW_WPM, fast: FAST_WPM, userId, days: DAYS })).rows[0];
	const slow = { right: Number(heard.slow_right), n: Number(heard.slow_n) };
	const fast = { right: Number(heard.fast_right), n: Number(heard.fast_n) };
	const causes = await db('miss_causes').where('user_id', userId).whereIn('source', ['session', 'el']).whereIn('cause', ['lost', 'decode', 'shown'])
		.whereRaw('created_at > now() - make_interval(days => ?)', [DAYS]).select('cause');
	const of = causes.length;
	const count = (c: string) => causes.filter((x: any) => x.cause === c).length;
	return {
		speed: { slow, fast, status: speedStatus(slow, fast) },
		memory: { n: count('lost'), of, status: foundStatus(count('lost'), of) },
		subs: { n: count('decode'), of, status: foundStatus(count('decode'), of) },
	};
}

/** GET /level/mistakes: null until the entry test gave a level */
export async function mistakes(db: Db, userId: string, lang: string) {
	const level = Number((await db('learner_profile').where('user_id', userId).first('level'))?.level) || 0;
	if (!level) return null;
	const rules = await loadLevelRules(db);
	const own = await familiesOfLevel(db, level);
	const next = level < 9 ? await familiesOfLevel(db, level + 1) : [];
	const met = (await db('learner_skill').where('user_id', userId).where('n', '>', 0).select('family')).map((r: any) => r.family as string);
	const rest = [...new Set([...met, ...next])].filter((f) => !own.includes(f) && f !== 'M1' && f !== 'M2');
	const [rows, others, [meaning]] = [
		await mistakeRows(db, userId, level, own, lang, rules), await mistakeRows(db, userId, level, rest, lang, rules), await mistakeRows(db, userId, level, ['M1'], lang, rules),
	];
	// "weakest" needs enough answers: a first guess on two questions is not a verdict
	const weakest = rows.filter((r) => r.status !== 'unknown' && r.percent! < rules.bar_full_at).sort(byPercent)[0];
	if (weakest) weakest.weakest = true;
	return {
		level, target: rules.bar_full_at,
		skills: rows.filter((r) => r.code !== 'M1').sort(byPercent),
		others: others.sort(byPercent),
		meaning: { ...meaning!, ...(weakest?.code === 'M1' ? { weakest: true } : {}) },
		reasons: await reasonsOf(db, userId),
	};
}
