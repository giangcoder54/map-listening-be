/**
 * Today and the session of the day, in the shapes the Level pages read (web repo src/services/levelService.ts).
 * The planner (lib/planner.ts) writes the session; this file shows it and takes the answers.
 * Practice is graded in the browser, and checked again here before it moves the learner's skills.
 */
import { loadLevelRules, recordAnswers, skillsOf } from './ability';
import { diffWords } from './intensive';
import { keepWord } from './levelWords';
import { CoinError, earnCoins, spend } from './coins';
import { freeBeta } from './growthConfig';
import { vnDay } from './days';
import { planSession, weekStartOf, type Stage } from './planner';
import { LevelError, familyNames, questionsOf } from './levelQuestions';
import { buyOffer, placementOffer, testState, windowTimes } from './levelTest';

type Db = any;

/** The page calls the stage of mixed skills "mixed" */
const kindOf = (key: Stage['key']) => (key === 'mix' ? 'mixed' : key);
const MINUTES: Record<Stage['key'], number> = { review: 3, words: 2, focus: 7, mix: 3, main: 5 };

const gemsOf = async (db: Db, userId: string) => Number((await db('user_xp').where('user_id', userId).first('coins'))?.coins) || 0;
const stagesOf = (session: any): Stage[] => (typeof session.stages === 'string' ? JSON.parse(session.stages) : session.stages) || [];
const addDays = (day: string, n: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

export async function today(db: Db, userId: string, lang: string) {
	const [profile, gems] = await Promise.all([db('learner_profile').where('user_id', userId).first('level', 'bar'), gemsOf(db, userId)]);
	const weekStart = weekStartOf();
	const opens_at = windowTimes(weekStart).opens.toISOString();
	if (!profile?.level) return { needs_test: true, level: 0, bar: 0, gems, week: [], test: { opens_at, state: 'upcoming' }, session: null };

	const now = vnDay();
	const finished = await db('plan_sessions').where({ user_id: userId, status: 'finished' })
		.whereRaw(`(finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ?`, [weekStart])
		.orderBy('finished_at').select('*', db.raw(`to_char(finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day`));
	// One session a day is offered: once it is done, today shows it done (an unfinished one always comes back)
	const doneToday = finished.filter((s: any) => s.day === now).pop();
	const active = await db('plan_sessions').where({ user_id: userId, status: 'active' }).first('id');
	let session: any = null;
	let locked = false;
	if (!active && doneToday) session = doneToday;
	else {
		const plan = await planSession(db, userId);
		if (plan.state === 'ready') session = plan.session;
		locked = plan.state === 'locked';
	}

	// Four session days: the ones done, then today and the days after it (Saturday is the test)
	const days: { date: string; state: 'done' | 'today' | 'todo' }[] = [...new Set<string>(finished.map((s: any) => s.day))].slice(0, 4).map((date) => ({ date, state: 'done' as const }));
	for (let d = now; days.length < 4 && d <= addDays(weekStart, 6); d = addDays(d, 1)) {
		if (days.some((x) => x.date === d)) continue;
		days.push({ date: d, state: d === now ? 'today' : 'todo' });
	}

	const state = await testState(db, userId, profile.level);
	const bar = Number(profile.bar) || 0;
	let out = null;
	if (session) {
		const stages = stagesOf(session);
		const week = await db('plan_weeks').where('id', session.week_id).first('focus');
		const name = await familyNames(db, lang);
		const main = stages.find((s) => s.key === 'main');
		const title = main ? (await questionsOf(db, main.items.slice(0, 1), lang)).get(main.items[0]!)?.title ?? '' : '';
		const scale = (Number(session.minutes) || 20) / 20;
		out = {
			id: session.id,
			focus: name(week.focus),
			// an empty title: the page writes the stage's own name
			stages: stages.map((s) => ({ kind: kindOf(s.key), title: s.key === 'focus' ? name(s.family!) : s.key === 'main' ? title : '', minutes: Math.round(MINUTES[s.key] * scale), done: !!s.done_at })),
		};
	}
	const rules = await loadLevelRules(db);
	const [buy, placement] = await Promise.all([buyOffer(db, userId, profile.level), placementOffer(db, userId, profile.level)]);
	return {
		level: profile.level, bar, gems, week: days, session: out,
		/** last week's test was skipped: no new lessons until a test (off unless level_rules.lock_skipped_test) */
		locked,
		test: { opens_at, state: state.open ? 'open' : state.submitted ? 'done' : 'upcoming' },
		extra_price: freeBeta() ? 0 : rules.extra_price,
		/** last week's test, to be bought (Monday to Wednesday) */
		buy,
		/** the level may be wrong (first 4 weeks) */
		placement,
	};
}

async function own(db: Db, userId: string, id: string, lock = false) {
	const q = db('plan_sessions').where({ id, user_id: userId });
	const row = await (lock ? q.forUpdate() : q).first();
	if (!row) throw new LevelError(404, 'NOT_FOUND');
	return row;
}

/** Where the learner stood before the session, for its end screen */
async function stateNow(db: Db, userId: string, weekId: string) {
	const profile = await db('learner_profile').where('user_id', userId).first('level', 'bar');
	const week = await db('plan_weeks').where('id', weekId).first('focus');
	const [skill] = await skillsOf(db, userId, profile?.level ?? 5, [week.focus]);
	return { bar: Number(profile?.bar) || 0, skill: skill!.percent };
}

export async function getSession(db: Db, userId: string, id: string, lang: string) {
	const session = await own(db, userId, id);
	if (!session.start_state) await db('plan_sessions').where('id', id).update({ start_state: JSON.stringify(await stateNow(db, userId, session.week_id)) });
	const stages = stagesOf(session);
	const questions = await questionsOf(db, stages.flatMap((s) => s.items), lang);
	const name = await familyNames(db, lang);
	return {
		id: session.id,
		number: session.n,
		stages: stages.map((s) => {
			const list = s.items.map((x) => questions.get(x)).filter(Boolean) as NonNullable<ReturnType<typeof questions.get>>[];
			return {
				kind: kindOf(s.key),
				title: s.key === 'focus' ? name(s.family!) : s.key === 'main' ? list[0]?.title ?? '' : '',
				done: !!s.done_at,
				questions: list.map(({ family, line, title, ...q }) => ({ ...q, answered: !!s.answers?.[q.id] })),
			};
		}),
	};
}

/** Every word heard; a spelling slip still counts (lib/ilGrade.ts, the web checks with the same code) */
const typedRight = (answer: string, typed: string) => { const d = diffWords(answer, typed); return d.total > 0 && d.right === d.total; };

export async function saveAnswer(db: Db, userId: string, id: string, body: { question_id?: unknown; option_id?: unknown; typed?: unknown; listens?: unknown }) {
	const itemId = String(body.question_id || '');
	const option = String(body.option_id || '').slice(0, 20);
	const typed = String(body.typed || '').slice(0, 120);
	await db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status !== 'active') throw new LevelError(409, 'SESSION_CLOSED');
		const stages = stagesOf(session);
		const stage = stages.find((s) => s.items.includes(itemId));
		if (!stage) throw new LevelError(404, 'NOT_IN_SESSION');
		if (stage.answers?.[itemId]) return; // sent twice
		const question = (await questionsOf(trx, [itemId], 'vi-VN')).get(itemId);
		const item = await trx('learn_items').where('id', itemId).first('source', 'source_id', 'source_key');
		if (!question || (!item && !question.word)) throw new LevelError(404, 'QUESTION_GONE');
		const right = question.typed ? typedRight(question.typed.answer, typed) : option === question.answer_id;
		const listens = Math.max(1, Math.min(20, Math.round(Number(body.listens) || 1)));
		stage.answers = { ...stage.answers, [itemId]: { option: question.typed ? typed : option, right, listens } };
		await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify(stages), last_at: trx.fn.now() });
		// A new word says nothing about the learner's ear: it only joins their word list when missed
		if (!item) { if (!right) await keepWord(trx, userId, itemId); return; }
		await recordAnswers(trx, userId, [{ item: { source: item.source, sourceId: item.source_id, key: item.source_key }, right, assisted: stage.key === 'review' }]);
	});
}

/** Close every stage whose questions are all answered, paying each once. Returns the stages. */
async function closeStages(trx: Db, userId: string, session: any) {
	const rules = await loadLevelRules(trx);
	const stages = stagesOf(session);
	const questions = await questionsOf(trx, stages.flatMap((s) => s.items), 'vi-VN');
	let changed = false;
	for (let i = 0; i < stages.length; i++) {
		const s = stages[i]!;
		if (s.done_at) continue;
		const ids = s.items.filter((x) => questions.has(x));
		if (!ids.every((x) => s.answers?.[x])) continue;
		s.done_at = new Date().toISOString();
		s.total = ids.length;
		s.right = ids.filter((x) => s.answers![x]!.right).length;
		changed = true;
		if (ids.length && !stages.some((x) => x.extra)) await earnCoins(trx, userId, { reason: 'lesson', amount: rules.gems_stage, dedupe: `level:${session.id}:stage:${i}` });
	}
	if (changed) {
		await trx('plan_sessions').where('id', session.id).update({ stages: JSON.stringify(stages), position: stages.filter((s) => s.done_at).length, last_at: trx.fn.now() });
	}
	return stages;
}

export async function saveStage(db: Db, userId: string, id: string, index: number) {
	await db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status !== 'active') return;
		const stages = await closeStages(trx, userId, session);
		if (!stages[index]?.done_at) throw new LevelError(409, 'STAGE_NOT_DONE');
	});
}

/** Safe to call again: a finished session only reads */
export async function finishSession(db: Db, userId: string, id: string, lang: string) {
	await db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status === 'finished') return;
		if (session.status !== 'active') throw new LevelError(409, 'SESSION_CLOSED');
		const stages = await closeStages(trx, userId, session);
		if (stages.some((s) => !s.done_at)) throw new LevelError(409, 'STAGE_NOT_DONE');
		const rules = await loadLevelRules(trx);
		if (!stages.some((s) => s.extra)) await earnCoins(trx, userId, { reason: 'lesson', amount: rules.gems_session, dedupe: `level:${id}:done` });
		await trx('plan_sessions').where('id', id).update({ status: 'finished', finished_at: trx.fn.now(), last_at: trx.fn.now() });
	});

	const session = await own(db, userId, id);
	const rules = await loadLevelRules(db);
	const week = await db('plan_weeks').where('id', session.week_id).first('focus', 'level');
	const after = await stateNow(db, userId, session.week_id);
	const before = session.start_state ?? after;
	const name = await familyNames(db, lang);
	const gems = await db('coin_events').where('user_id', userId).where('dedupe_key', 'like', `level:${id}:%`).sum('amount as n').first();
	const stages = stagesOf(session);
	const right = stages.flatMap((s) => Object.entries(s.answers || {}).filter(([, a]) => a.right).map(([item]) => item));
	const heard = [...(await questionsOf(db, right, lang)).values()].find((q) => q.line);
	return {
		number: session.n,
		gems: Number(gems?.n) || 0,
		skill: { name: name(week.focus), before: before.skill, after: after.skill },
		level: week.level,
		bar: { before: before.bar, after: after.bar },
		heard: heard ? { video_id: heard.video_id, start: heard.start, end: heard.end, burned: heard.burned, text: heard.line! } : null,
		tomorrow: { title: name(week.focus), minutes: session.minutes },
		extra_price: freeBeta() ? 0 : rules.extra_price,
	};
}

/** One more session today, paid with Kim cương. An unfinished one comes back and costs nothing. */
export async function extraSession(db: Db, userId: string): Promise<{ id: string }> {
	return db.transaction(async (trx: Db) => {
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`plan:${userId}`]);
		const active = await trx('plan_sessions').where({ user_id: userId, status: 'active' }).first('id');
		if (active) return { id: active.id };
		const doneToday = await trx('plan_sessions').where({ user_id: userId, status: 'finished' })
			.whereRaw(`(finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?`, [vnDay()]).first('id');
		const plan = await planSession(trx, userId, { extra: !!doneToday });
		if (plan.state !== 'ready') throw new LevelError(409, plan.state === 'needs_test' ? 'NEEDS_ENTRY_TEST' : 'NOTHING_LEFT');
		const stages = stagesOf(plan.session);
		if (!stages.length) throw new LevelError(409, 'NOTHING_LEFT');
		// today's own session not done yet: it is the free one
		if (!doneToday) return { id: plan.session.id };
		const rules = await loadLevelRules(trx);
		if (!freeBeta() && rules.extra_price > 0) {
			try { await spend(trx, userId, rules.extra_price, 'unlock', `level:extra:${plan.session.id}`, null, vnDay()); }
			catch (e) { if (e instanceof CoinError) throw new LevelError(409, e.code); throw e; }
		}
		stages[0]!.extra = true;
		await trx('plan_sessions').where('id', plan.session.id).update({ stages: JSON.stringify(stages) });
		return { id: plan.session.id };
	});
}

export async function saveFeel(db: Db, userId: string, id: string, feel: unknown) {
	if (feel !== 'easy' && feel !== 'ok' && feel !== 'hard') throw new LevelError(400, 'BAD_FEEL');
	await own(db, userId, id);
	await db('plan_sessions').where('id', id).update({ feel });
}
