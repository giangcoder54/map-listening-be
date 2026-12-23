/**
 * The weekly test (web repo docs/system-design.md 6): its own form per learner drawn from the test items
 * (learn_items.state 'test', plus 2 'trial' ones that do not score), graded here, one pass = one level up.
 * A level whose questions run out does not open (testInfo no_questions); a question comes back to a learner after
 * test_reuse_days. A paper left open past its time is handed in by the server (closeExpired).
 *
 * Also here: the bought attempt for a missed test, the free "skip a level" test and moving down a level in the
 * first 4 weeks (system-design.md 3.7), and the ranking after a window closes.
 * Not built yet: assembling ahead of 19:00.
 */
import { notify } from '../notify';
import { familiesOfLevel, loadLevelRules, recordAnswers, updateBar } from './ability';
import { CoinError, earnCoins, spend } from '../gems/coins';
import { vnDay } from '../days';
import { freeBeta } from '../growth/growthConfig';
import { PLAYABLE, planWeek, weekStartOf } from './planner';
import { QUESTION_ISSUES, type IssueDelivery } from '../issueDelivery';
import { LevelError, familyNames, questionsOf, type Question } from './levelQuestions';

type Db = any;

export const sizeOf = (level: number) => (level <= 2 ? 20 : 25);
const minutesOf = (level: number) => (level <= 2 ? 10 : level <= 6 ? 15 : 18);
const listensOf = (level: number) => (level <= 4 ? 2 : 1);
/** Seconds a paper runs: T for its N scored questions plus ceil(T x K / N) for the K trial ones (not scored, but they take time) */
export const limitOf = (baseS: number, scored: number, trials: number, on: boolean) => baseS + (on && scored > 0 && trials > 0 ? Math.ceil((baseS * trials) / scored) : 0);
/** Answers still taken this long after the clock ran out (a slow connection) */
const GRACE_S = 60;

const shift = (day: string, n: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** Saturday 19:00 to Sunday 23:00, Vietnam time, of the week starting `weekStart` (a Monday) */
export const windowTimes = (weekStart: string) => ({
	opens: new Date(`${shift(weekStart, 5)}T19:00:00+07:00`),
	closes: new Date(`${shift(weekStart, 6)}T23:00:00+07:00`),
});

async function windowOf(db: Db, weekStart: string) {
	const t = windowTimes(weekStart);
	await db('test_windows').insert({ week_start: weekStart, opens_at: t.opens, closes_at: t.closes }).onConflict('week_start').ignore();
	return db('test_windows').where('week_start', weekStart).first();
}

/** The hardest passage a paper of this level may hold */
const topOf = (level: number) => Math.min(9, level + 2);

export const stockOf = async (db: Db, level: number) => Number((await db('learn_items as i').where({ 'i.active': true, 'i.state': 'test' })
	.whereIn('i.family', db('level_skills').where('level', level).select('family')).whereBetween('i.level', [level, topOf(level)]).whereRaw(PLAYABLE).count('* as n').first())?.n) || 0;

/** Questions (alias i) this learner has not met in the last test_reuse_days: older ones are forgotten and can come back */
const notMetLately = (db: Db, userId: string, days: number) => (q: any) => q.whereNotExists(db('learn_item_seen as s').whereRaw('s.item_id = i.id')
	.where('s.user_id', userId).where('s.seen_at', '>', new Date(Date.now() - days * 86_400_000)));

/** The level has its test (enough questions) and assemble() can still fill one with questions this learner has not met lately */
async function canSit(db: Db, userId: string, level: number) {
	if ((await stockOf(db, level)) < sizeOf(level)) return false;
	const { test_reuse_days } = await loadLevelRules(db);
	const families = [...(await familiesOfLevel(db, level)), ...(level > 1 ? await familiesOfLevel(db, level - 1) : [])];
	const unseen = await db('learn_items as i').where({ 'i.active': true, 'i.state': 'test' }).whereIn('i.family', families).where('i.level', '<=', topOf(level)).whereRaw(PLAYABLE)
		.modify(notMetLately(db, userId, test_reuse_days))
		.count('* as n').first();
	return Number(unseen?.n) >= sizeOf(level);
}

/**
 * A test whose time ran out without being handed in (page closed) is handed in with what was saved (submitTest auto).
 * Run for one learner before reading their test, and for everyone each hour so the ranking has them.
 * Never throws: one paper that cannot be graded must not stop the learner's pages; it is tried again next time.
 */
export async function closeExpired(db: Db, userId?: string, onError: (e: unknown) => void = (e) => console.error(`[level] closing a test failed: ${String(e)}`)) {
	let closed = 0;
	try {
		const open = await db('test_attempts as t').leftJoin('test_attempt_papers as p', 'p.attempt_id', 't.id').whereNull('t.submitted_at').modify((q: any) => { if (userId) q.where('t.user_id', userId); }).select('t.id', 't.user_id', 't.level', 't.started_at', db.raw("p.paper->>'time_s' as time_s"));
		for (const a of open) {
			if (!timeUp(a)) continue;
			try { await submitTest(db, a.user_id, a.id, 'vi-VN', { auto: true }); closed++; }
			catch (e) { onError(e); }
		}
	} catch (e) { onError(e); }
	return closed;
}

/** Where this week's test stands for the learner */
export async function testState(db: Db, userId: string, level: number, now = new Date()) {
	const weekStart = weekStartOf(now);
	const t = windowTimes(weekStart);
	const submitted = await db('test_attempts as a').join('test_windows as w', 'w.id', 'a.window_id')
		.where({ 'a.user_id': userId, 'w.week_start': weekStart, 'a.kind': 'weekly' }).whereNotNull('a.submitted_at').first('a.id');
	const running = await db('test_attempts').where('user_id', userId).whereNull('submitted_at').orderBy('date_created', 'desc').first();
	const inWindow = now >= t.opens && now <= t.closes;
	const due = !running && !submitted && inWindow;
	const enough = due && (await canSit(db, userId, level));
	// noQuestions: it is test time but there is nothing new to ask this learner, the pages say so
	return { weekStart, times: t, submitted: submitted?.id ?? null, running, open: !!running || enough, noQuestions: due && !enough };
}

/** Can this attempt be bought again today: last week's, not passed, Monday to Wednesday, not bought yet */
async function retakeOpen(db: Db, a: { user_id: string; window_id: unknown; passed: boolean }) {
	const weekStart = weekStartOf();
	if (a.passed || vnDay() > shift(weekStart, 2)) return false;
	if (!(await db('test_windows').where({ id: a.window_id, week_start: shift(weekStart, -7) }).first('id'))) return false;
	return !(await db('test_attempts').where({ user_id: a.user_id, window_id: a.window_id, kind: 'extra' }).first('id'));
}

export async function testInfo(db: Db, userId: string) {
	await closeExpired(db, userId);
	const profile = await db('learner_profile').where('user_id', userId).first('level', 'bar');
	if (!profile?.level) throw new LevelError(409, 'NEEDS_ENTRY_TEST');
	const s = await testState(db, userId, profile.level);
	let result = s.submitted;
	if (!s.running && !s.open && !result) {
		// Monday to Wednesday, last week's result stays up while it can still be bought again
		const last = await db('test_attempts as a').join('test_windows as w', 'w.id', 'a.window_id')
			.where({ 'a.user_id': userId, 'a.kind': 'weekly', 'w.week_start': shift(s.weekStart, -7) }).whereNotNull('a.submitted_at').first('a.*');
		if (last && (await retakeOpen(db, last))) result = last.id;
	}
	const [buy, placement] = await Promise.all([buyOffer(db, userId, profile.level), placementOffer(db, userId, profile.level)]);
	// the paper also holds the trial questions (up to trials_max), so the learner is told the full count
	const rules = await loadLevelRules(db);
	const trialCap = Math.max(0, Math.min(2, Math.round(rules.trials_max)));
	const trialFamilies = trialCap ? await familiesOfLevel(db, profile.level) : [];
	const trialRows = trialFamilies.length
		? await db('learn_items as i').where({ 'i.active': true, 'i.state': 'trial' }).whereIn('i.family', trialFamilies).whereRaw(PLAYABLE)
			.where('i.level', '<=', topOf(profile.level)).modify(notMetLately(db, userId, rules.test_reuse_days)).limit(trialCap).select('i.id')
		: [];
	return {
		bar: Number(profile.bar) || 0, buy_price: buy ? buy.price : null, can_skip: placement?.kind === 'easy',
		state: s.running || s.open ? 'open' : result ? 'taken' : 'upcoming',
		level: profile.level, questions: sizeOf(profile.level) + trialRows.length, minutes: minutesOf(profile.level),
		opens_at: s.times.opens.toISOString(), closes_at: s.times.closes.toISOString(), result_id: result, no_questions: s.noQuestions,
	};
}

type TestItem = { id: string; trial?: boolean; anchor?: boolean };

/** Questions everyone of a level gets in the same week, to compare one paper with another (system-design 6.2) */
const ANCHORS = 5;

/**
 * 75% on the level's skills (evenly), 25% on the level below, no item this learner met in the last test_reuse_days,
 * never a passage more than 2 levels above the learner.
 * With `week` (Saturday's test) 5 of them are the week's anchors: the same order for everyone, one skill after another.
 */
async function assemble(db: Db, userId: string, level: number, week?: string): Promise<TestItem[]> {
	const size = sizeOf(level);
	const notMet = notMetLately(db, userId, (await loadLevelRules(db)).test_reuse_days);
	const families = await familiesOfLevel(db, level);
	const lower = level > 1 ? (await familiesOfLevel(db, level - 1)).filter((f) => !families.includes(f)) : [];
	const taken: string[] = [];
	const draw = async (state: 'test' | 'trial', fams: string[], n: number) => {
		if (n <= 0 || !fams.length) return [];
		const rows = await db('learn_items as i').where({ 'i.active': true, 'i.state': state }).whereIn('i.family', fams).whereRaw(PLAYABLE)
			.whereNotIn('i.id', taken)
			.where('i.level', '<=', topOf(level))
			.modify(notMet)
			.orderByRaw('abs(i.level - ?), random()', [Math.min(9, level + 1)]).limit(n).select('i.id');
		const ids = rows.map((r: any) => r.id as string);
		taken.push(...ids);
		return ids;
	};
	const main = lower.length ? Math.round(size * 0.75) : size;
	const items: string[] = [];
	const anchors = new Set<string>();
	const had = new Map<string, number>();
	if (week && families.length) {
		const rows = await db('learn_items as i').where({ 'i.active': true, 'i.state': 'test' }).whereIn('i.family', families).whereRaw(PLAYABLE)
			.whereBetween('i.level', [level, topOf(level)])
			.modify(notMet)
			.orderByRaw('md5(?::text || i.id::text)', [`${week}:${level}`]).select('i.id', 'i.family');
		for (let i = 0; anchors.size < ANCHORS && i < ANCHORS * families.length; i++) {
			const family = families[i % families.length]!;
			const next = rows.find((r: any) => r.family === family && !anchors.has(r.id));
			if (!next) continue;
			anchors.add(next.id); items.push(next.id); taken.push(next.id);
			had.set(family, (had.get(family) ?? 0) + 1);
		}
	}
	for (let i = 0; i < families.length; i++) {
		const share = Math.floor(main / families.length) + (i < main % families.length ? 1 : 0);
		items.push(...(await draw('test', [families[i]!], Math.min(size - items.length, share - (had.get(families[i]!) ?? 0)))));
	}
	items.push(...(await draw('test', lower, size - items.length)));
	items.push(...(await draw('test', families, size - items.length)));
	if (items.length < size) throw new LevelError(409, 'NOT_ENOUGH_QUESTIONS');
	const out: TestItem[] = items.map((id) => (anchors.has(id) ? { id, anchor: true } : { id }));
	// anchors are not left in a block at the start
	for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
	for (const id of await draw('trial', families, Math.max(0, Math.min(2, Math.round((await loadLevelRules(db)).trials_max))))) out.splice(Math.floor(Math.random() * (out.length + 1)), 0, { id, trial: true });
	return out;
}

const parse = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v);
/** The attempt's own limit, fixed when it was issued (paper.time_s); a paper from before it keeps the level's minutes */
const limitS = (a: any) => (Number(a.time_s) > 0 ? Number(a.time_s) : minutesOf(a.level) * 60);
const timeUp = (a: any) => Date.now() - new Date(a.started_at).getTime() > (limitS(a) + GRACE_S) * 1000;
const secondsLeft = (a: any) => Math.max(0, limitS(a) - Math.floor((Date.now() - new Date(a.started_at).getTime()) / 1000));

type PaperQuestion = Pick<Question, 'id' | 'video_id' | 'start' | 'end' | 'burned' | 'prompt' | 'options' | 'answer_id'>;
type PaperItem = TestItem & { question: PaperQuestion; source: string; sourceId: string; key: string; family: string };
type Paper = { items: PaperItem[]; families: string[]; pass_total: number; pass_skill: number; time_s?: number };

const paperOf = async (db: Db, id: string): Promise<Paper | null> =>
	parse((await db('test_attempt_papers').where('attempt_id', id).first('paper'))?.paper) ?? null;

async function issueTest(db: Db, userId: string, windowId: string, kind: 'weekly' | 'extra' | 'skip', level: number, items: TestItem[], lang: string) {
	const ids = items.map((item) => item.id);
	const [questions, rows, families, rules] = await Promise.all([
		questionsOf(db, ids, lang),
		db('learn_items').whereIn('id', ids).select('id', 'source', 'source_id', 'source_key', 'family'),
		familiesOfLevel(db, level),
		loadLevelRules(db),
	]);
	const byId = new Map<string, any>(rows.map((row: any) => [row.id, row]));
	const trials = items.filter((item) => item.trial).length;
	const paper: Paper = {
		families, pass_total: rules.pass_total, pass_skill: rules.pass_skill,
		time_s: limitOf(minutesOf(level) * 60, items.length - trials, trials, rules.trial_time_on === 1),
		items: items.map((item) => {
			const question = questions.get(item.id);
			const row = byId.get(item.id);
			if (!question || !row || !question.options.some((option) => option.id === question.answer_id)) {
				throw new LevelError(409, 'NOT_ENOUGH_QUESTIONS');
			}
			const { id, video_id, start, end, burned, prompt, options, answer_id } = question;
			return { ...item, question: { id, video_id, start, end, burned, prompt, options, answer_id },
				source: row.source, sourceId: row.source_id, key: row.source_key, family: row.family };
		}),
	};
	const [attempt] = await db('test_attempts').insert({
		user_id: userId, window_id: windowId, kind, level, items: JSON.stringify(items), started_at: db.raw('clock_timestamp()'),
	}).returning('*');
	await db('test_attempt_papers').insert({ attempt_id: attempt.id, paper: JSON.stringify(paper) });
	return attempt;
}

/** The attempt as the page plays it: no answer, no explanation */
async function attemptOut(db: Db, a: any, lang: string) {
	const paper = await paperOf(db, a.id);
	const items: TestItem[] = paper?.items ?? parse(a.items);
	const questions = paper ? paper.items.map((item) => item.question)
		: [...(await questionsOf(db, items.map((item) => item.id), lang)).values()];
	const byId = new Map(questions.map((question) => [question.id, question]));
	return {
		attempt_id: a.id, level: a.level, seconds_left: secondsLeft({ ...a, time_s: paper?.time_s }),
		questions: items.map((i) => byId.get(i.id)).filter(Boolean).map((q) => ({
			id: q!.id, video_id: q!.video_id, start: q!.start, end: q!.end, burned: q!.burned, prompt: q!.prompt, options: q!.options, listens_max: listensOf(a.level),
		})),
		answers: Object.fromEntries(Object.entries(parse(a.answers) as Record<string, { option: string }>).map(([k, v]) => [k, v.option])),
	};
}

const oneAtATime = (trx: Db, userId: string) => trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`test:${userId}`]);

export async function startTest(db: Db, userId: string, lang: string) {
	await closeExpired(db, userId);
	const a = await db.transaction(async (trx: Db) => {
		await oneAtATime(trx, userId);
		const profile = await trx('learner_profile').where('user_id', userId).first('level');
		if (!profile?.level) throw new LevelError(409, 'NEEDS_ENTRY_TEST');
		const s = await testState(trx, userId, profile.level);
		if (s.running) return s.running;
		if (!s.open) throw new LevelError(409, 'NOT_OPEN');
		const window = await windowOf(trx, s.weekStart);
		return issueTest(trx, userId, window.id, 'weekly', profile.level, await assemble(trx, userId, profile.level, s.weekStart), lang);
	});
	return attemptOut(db, a, lang);
}

/** A bought attempt, Monday to Wednesday, for last week's test missed or not passed. One a week. */
export async function buyTest(db: Db, userId: string, lang: string) {
	await closeExpired(db, userId);
	const a = await db.transaction(async (trx: Db) => {
		await oneAtATime(trx, userId);
		const profile = await trx('learner_profile').where('user_id', userId).first('level');
		if (!profile?.level) throw new LevelError(409, 'NEEDS_ENTRY_TEST');
		const running = await trx('test_attempts').where('user_id', userId).whereNull('submitted_at').first();
		if (running) return running;
		const today = vnDay();
		const weekStart = weekStartOf();
		if (!(await buyOffer(trx, userId, profile.level))) throw new LevelError(409, 'NOT_ON_SALE');
		const window = await windowOf(trx, shift(weekStart, -7));
		const items = await assemble(trx, userId, profile.level);
		const rules = await loadLevelRules(trx);
		if (!freeBeta() && rules.retake_price > 0) {
			try { await spend(trx, userId, rules.retake_price, 'retest', `level:buy:${weekStart}`, null, today); }
			catch (e) { if (e instanceof CoinError) throw new LevelError(409, e.code); throw e; }
		}
		return issueTest(trx, userId, window.id, 'extra', profile.level, items, lang);
	});
	return attemptOut(db, a, lang);
}

/**
 * Last week's test can be bought Monday to Wednesday: once, by someone who was learning that week and did not
 * pass it. null = not on sale.
 */
export async function buyOffer(db: Db, userId: string, level: number, now = new Date()): Promise<{ price: number } | null> {
	const weekStart = weekStartOf(now);
	if (vnDay(now) > shift(weekStart, 2)) return null;
	const last = shift(weekStart, -7);
	if (!(await db('plan_weeks').where({ user_id: userId, week_start: last }).first('id'))) return null;
	if (await db('test_attempts').where('user_id', userId).whereNull('submitted_at').first('id')) return null;
	const taken = await db('test_attempts as a').join('test_windows as w', 'w.id', 'a.window_id')
		.where({ 'a.user_id': userId, 'w.week_start': last }).where((q: any) => q.where('a.passed', true).orWhere('a.kind', 'extra')).first('a.id');
	if (taken || !(await canSit(db, userId, level))) return null;
	const rules = await loadLevelRules(db);
	return { price: freeBeta() ? 0 : rules.retake_price };
}

const NEW_DAYS = 28;
const SKIPS = 2;
export type Placement = { kind: 'easy' } | { kind: 'hard'; to: number } | null;

/**
 * Was the learner placed wrong? Only in the first 4 weeks, only from what happened since the level was last set:
 * easy = 2 sessions over 90% right, 3 "too easy", or a pass with every skill at 90%
 * hard = 3 sessions under half right, 3 "too hard", or a first test under 40%
 */
export async function placementOffer(db: Db, userId: string, level: number): Promise<Placement> {
	const first = await db('plan_weeks').where('user_id', userId).min('date_created as at').first();
	if (first?.at && Date.now() - new Date(first.at).getTime() > NEW_DAYS * 86_400_000) return null;
	const profile = await db('learner_profile').where('user_id', userId).first('level_at');
	const since = profile?.level_at ?? new Date(0);
	const sessions = await db('plan_sessions').where({ user_id: userId, status: 'finished' }).where('finished_at', '>', since).orderBy('finished_at', 'desc').limit(3).select('stages', 'feel');
	const shares: (number | null)[] = sessions.map((s: any) => {
		const stages = (parse(s.stages) || []).filter((x: any) => x.total > 0 && !x.whole);
		const total = stages.reduce((n: number, x: any) => n + x.total, 0);
		return total ? stages.reduce((n: number, x: any) => n + (x.right || 0), 0) / total : null;
	});
	const felt = (f: string) => sessions.length === 3 && sessions.every((s: any) => s.feel === f);
	const test = await db('test_attempts').where('user_id', userId).whereNotNull('submitted_at').orderBy('submitted_at', 'desc').first('percent', 'result', 'submitted_at', 'kind');
	const result: Stored | null = test ? parse(test.result) : null;
	// a perfect pass invites the next test only until the learner has studied at the new level
	const aced = !sessions.length && !!result?.passed && result.new_level === level && result.skills.every((s) => s.pct >= 90);

	const easy = aced || felt('easy') || (shares.length >= 2 && shares.slice(0, 2).every((x) => x != null && x > 0.9));
	if (easy && level < 9) {
		const used = await db('test_attempts').where({ user_id: userId, kind: 'skip' }).select('window_id');
		const thisWeek = await db('test_windows').where('week_start', weekStartOf()).first('id');
		if (used.length < SKIPS && !used.some((u: any) => u.window_id === thisWeek?.id) && (await canSit(db, userId, level))) return { kind: 'easy' };
		return null;
	}
	const failedBadly = !!test && test.kind === 'weekly' && new Date(test.submitted_at) > new Date(since) && Number(test.percent) < 40;
	const hard = failedBadly || felt('hard') || (shares.length === 3 && shares.every((x) => x != null && x < 0.5));
	return hard && level > 1 ? { kind: 'hard', to: level - 1 } : null;
}

/** The free test to jump a level, any day */
export async function skipTest(db: Db, userId: string, lang: string) {
	await closeExpired(db, userId);
	const a = await db.transaction(async (trx: Db) => {
		await oneAtATime(trx, userId);
		const profile = await trx('learner_profile').where('user_id', userId).first('level');
		if (!profile?.level) throw new LevelError(409, 'NEEDS_ENTRY_TEST');
		const running = await trx('test_attempts').where('user_id', userId).whereNull('submitted_at').first();
		if (running) return running;
		if ((await placementOffer(trx, userId, profile.level))?.kind !== 'easy') throw new LevelError(409, 'NOT_OFFERED');
		const window = await windowOf(trx, weekStartOf());
		return issueTest(trx, userId, window.id, 'skip', profile.level, await assemble(trx, userId, profile.level), lang);
	});
	return attemptOut(db, a, lang);
}

/** The learner agreed the level is too high. The only way a level goes down. */
export async function moveDown(db: Db, userId: string) {
	const level = await db.transaction(async (trx: Db) => {
		await oneAtATime(trx, userId);
		const profile = await trx('learner_profile').where('user_id', userId).forUpdate().first('level');
		if (!profile?.level) throw new LevelError(409, 'NEEDS_ENTRY_TEST');
		const offer = await placementOffer(trx, userId, profile.level);
		if (offer?.kind !== 'hard') throw new LevelError(409, 'NOT_OFFERED');
		await trx('learner_profile').where('user_id', userId).update({ level: offer.to, level_at: trx.raw('clock_timestamp()') });
		await trx('level_history').insert({ user_id: userId, from_level: profile.level, to_level: offer.to, reason: 'moved_down' });
		await trx('plan_sessions').where({ user_id: userId, status: 'active' }).update({ status: 'dropped' });
		await updateBar(trx, userId, await loadLevelRules(trx));
		return offer.to;
	});
	await planWeek(db, userId, { force: true });
	return { level };
}

/** "Top x%" of a level, once the window is closed and enough people sat it (papers handed in by the learner). Safe to run again. */
export async function rankWindows(db: Db, atLeast = 50) {
	const res = await db.raw(`
		WITH r AS (
			SELECT a.id, GREATEST(1, ceil(100.0 * rank() OVER (PARTITION BY a.window_id, a.level ORDER BY a.percent DESC)
				/ count(*) OVER (PARTITION BY a.window_id, a.level)))::int AS p,
				count(*) OVER (PARTITION BY a.window_id, a.level) AS n
			FROM test_attempts a JOIN test_windows w ON w.id = a.window_id
			WHERE a.kind = 'weekly' AND a.submitted_at IS NOT NULL AND NOT a.auto_closed AND w.closes_at < now()
		)
		UPDATE test_attempts t SET rank_percent = r.p FROM r WHERE t.id = r.id AND r.n >= ? AND t.rank_percent IS NULL`, [atLeast]);
	return res.rowCount ?? 0;
}

async function ownAttempt(db: Db, userId: string, id: string) {
	const a = await db('test_attempts').where({ id, user_id: userId }).forUpdate().first();
	if (!a) throw new LevelError(404, 'NOT_FOUND');
	return a;
}

/** One pick. No going back: the first pick of a question stays. */
export async function saveTestAnswer(db: Db, userId: string, id: string, body: { question_id?: unknown; option_id?: unknown; listens?: unknown }) {
	const itemId = String(body.question_id || '');
	// the server's clock: the page sets its own by it after every answer
	return db.transaction(async (trx: Db) => {
		const a = await ownAttempt(trx, userId, id);
		if (a.submitted_at) throw new LevelError(409, 'SUBMITTED');
		const limited = { ...a, time_s: (await paperOf(trx, a.id))?.time_s };
		if (timeUp(limited)) throw new LevelError(409, 'TIME_UP');
		if (!(parse(a.items) as TestItem[]).some((i) => i.id === itemId)) throw new LevelError(404, 'NOT_IN_TEST');
		const answers = parse(a.answers);
		if (!answers[itemId]) {
			answers[itemId] = { option: String(body.option_id || '').slice(0, 20), listens: Math.max(0, Math.min(5, Math.round(Number(body.listens) || 0))), at: new Date().toISOString() };
			await trx('test_attempts').where('id', id).update({ answers: JSON.stringify(answers) });
		}
		return { seconds_left: secondsLeft(limited) };
	});
}

/**
 * "Report a problem" on a test question: POST /level/test/:id/report { question_id, issue, comment? }. What the learner
 * was given comes from the attempt's own paper (never the client); the answer stays on the server. A report moves no
 * score, ability or review date, and it is allowed while the test runs.
 */
export async function reportTestQuestion(db: Db, userId: string, id: string, body: { question_id?: unknown; issue?: unknown; comment?: unknown }) {
	const itemId = String(body.question_id || '');
	const issue = String(body.issue || '');
	if (!QUESTION_ISSUES.includes(issue)) throw new LevelError(422, 'INVALID_ISSUE');
	const a = await ownAttempt(db, userId, id);
	if (!(parse(a.items) as TestItem[]).some((i) => i.id === itemId)) throw new LevelError(404, 'NOT_IN_TEST');
	const paper = await paperOf(db, id);
	const paperItem = paper?.items.find((i) => i.id === itemId);
	const q: PaperQuestion | undefined = paperItem?.question ?? (await questionsOf(db, [itemId], 'vi-VN')).get(itemId);
	if (!q) throw new LevelError(404, 'NOT_IN_TEST');
	const row = paperItem ? { source: paperItem.source, source_id: paperItem.sourceId } : await db('learn_items').where('id', itemId).first('source', 'source_id');
	const submitted = (parse(a.answers) as Record<string, { option: string }>)[itemId]?.option ?? null;
	const delivery: IssueDelivery = {
		channel: 'test', attempt_id: id, pinned: !!paperItem, lang: a.lang ?? 'vi-VN', version_hash: null, bank_revision: null,
		source: row ? { type: row.source, id: row.source_id } : null,
		options: q.options, answer_id: q.answer_id, submitted_option_id: submitted, lines: [],
	};
	const answer = q.options.find((o) => o.id === q.answer_id)?.text ?? '';
	await db('level_issues').insert({
		item_id: itemId, user_id: userId, issue, comment: String(body.comment || '').trim().slice(0, 2000) || null,
		source: row?.source ?? null, question: String(q.prompt || '').slice(0, 1000), answer: answer.slice(0, 500),
		video_id: String(q.video_id || ''), start_ms: Math.round(Number(q.start) || 0),
		end_ms: q.video_id && Number(q.end) > Number(q.start) ? Math.round(Number(q.end)) : null,
		delivery: JSON.stringify(delivery),
	});
}

type Stored = { passed: boolean; level: number; new_level: number; pct: number; gems: number; skills: { family: string; pct: number }[]; next_focus: string | null };

/**
 * Grade and close. Safe to call again.
 * auto: handed in by the server after the time ran out with the page closed (closeExpired). No finishing reward,
 * not ranked. Either way a question left without an answer is wrong in the score, but it does not move the learner's
 * skills (nothing was heard); the one on screen when time ran out counts as met, the ones after it were never shown
 * and go back to the bank.
 */
export async function submitTest(db: Db, userId: string, id: string, lang: string, opts: { auto?: boolean } = {}) {
	const levelUp = await db.transaction(async (trx: Db) => {
		await oneAtATime(trx, userId);
		const a = await ownAttempt(trx, userId, id);
		if (a.submitted_at) return false;
		const rules = await loadLevelRules(trx);
		const paper = await paperOf(trx, a.id);
		const items: TestItem[] = paper?.items ?? parse(a.items);
		const answers: Record<string, { option: string }> = parse(a.answers);
		const pinned = new Map(paper?.items.map((item) => [item.id, item]));
		const questions = paper ? null : await questionsOf(trx, items.map((i) => i.id), 'vi-VN');
		const rows = paper ? [] : await trx('learn_items').whereIn('id', items.map((i) => i.id)).select('id', 'source', 'source_id', 'source_key', 'family');
		const by = new Map<string, any>(rows.map((row: any) => [row.id, row]));
		const tally = new Map<string, { right: number; total: number }>();
		let right = 0;
		let total = 0;
		const record = [];
		let onScreen = true;
		for (const item of items) {
			const issued = pinned.get(item.id);
			const q = issued?.question ?? questions?.get(item.id);
			const row = by.get(item.id);
			if (!q || (!issued && !row)) continue; // legacy attempt with a removed item
			const ok = answers[item.id]?.option === q.answer_id;
			const place = issued ? { source: issued.source, sourceId: issued.sourceId, key: issued.key }
				: { source: row.source, sourceId: row.source_id, key: row.source_key };
			// Trial answers only record exposure, so they cannot affect ability or schedule a review.
			if (answers[item.id]) record.push({ item: place, right: ok, assisted: !!item.trial });
			else if (onScreen) { record.push({ item: place, right: false, assisted: true }); onScreen = false; }
			if (item.trial) continue;
			const family = issued?.family ?? row.family;
			const t = tally.get(family) ?? { right: 0, total: 0 };
			t.total++;
			total++;
			if (ok) { t.right++; right++; }
			tally.set(family, t);
		}
		const own = paper?.families ?? await familiesOfLevel(trx, a.level);
		const skills = own.filter((f) => tally.has(f)).map((family) => ({ family, pct: Math.round((tally.get(family)!.right / tally.get(family)!.total) * 100) }));
		const pct = total ? Math.round((right / total) * 100) : 0;
		const passed = pct >= (paper?.pass_total ?? rules.pass_total) && skills.length > 0 && skills.every((s) => s.pct >= (paper?.pass_skill ?? rules.pass_skill));

		await recordAnswers(trx, userId, record, { test: true });
		const profile = await trx('learner_profile').where('user_id', userId).forUpdate().first('level');
		const up = passed && a.level < 9 && profile?.level === a.level;
		if (up) {
			await trx('learner_profile').where('user_id', userId).update({ level: a.level + 1, level_at: trx.fn.now() });
			await notify(trx, userId, 'level_up', `level:${a.id}`, { level: a.level + 1 });
			await trx('level_history').insert({ user_id: userId, from_level: a.level, to_level: a.level + 1, reason: 'test', attempt_id: a.id });
			await updateBar(trx, userId, rules);
		}
		let gems = 0;
		if (a.kind === 'weekly' && !opts.auto && pct >= rules.gems_min_pct) gems += (await earnCoins(trx, userId, { reason: 'skill_test', amount: rules.gems_test, dedupe: `level:test:${a.id}` })).added;
		if (up) gems += (await earnCoins(trx, userId, { reason: 'skill_test', amount: rules.gems_level_up, dedupe: `level:up:${a.level + 1}` })).added;
		const weakest = [...skills].sort((x, y) => x.pct - y.pct)[0];
		const result: Stored = { passed, level: a.level, new_level: up ? a.level + 1 : a.level, pct, gems, skills, next_focus: passed ? null : weakest?.family ?? null };
		await trx('test_attempts').where('id', a.id).update({ result: JSON.stringify(result), percent: pct, passed, submitted_at: trx.fn.now(), auto_closed: !!opts.auto });
		// any test handed in opens the week's lessons again
		await trx('plan_weeks').where({ user_id: userId, week_start: weekStartOf() }).update({ locked: false, unlocked_at: trx.fn.now() });
		return up;
	});
	// A new level: this week is written again for it
	if (levelUp) await planWeek(db, userId, { force: true });
	return testResult(db, userId, id, lang);
}

export async function testResult(db: Db, userId: string, id: string, lang: string) {
	const a = await db('test_attempts').where({ id, user_id: userId }).whereNotNull('submitted_at').first();
	if (!a) throw new LevelError(404, 'NOT_FOUND');
	const r: Stored = parse(a.result);
	const rules = await loadLevelRules(db);
	const name = await familyNames(db, lang);
	const paper = await paperOf(db, a.id);
	return {
		passed: r.passed, level: r.level, new_level: r.new_level, pct: r.pct, need_pct: paper?.pass_total ?? rules.pass_total, skill_min: paper?.pass_skill ?? rules.pass_skill,
		rank_top_pct: a.rank_percent ?? null, gems: r.gems,
		skills: r.skills.map((s) => ({ name: name(s.family), pct: s.pct })),
		fixed: [],
		next_focus: r.next_focus ? name(r.next_focus) : null,
		retake_price: freeBeta() ? 0 : rules.retake_price, retake_open: await retakeOpen(db, a),
	};
}
