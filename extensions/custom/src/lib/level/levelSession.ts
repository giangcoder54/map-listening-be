/**
 * Today and the session of the day, in the shapes the Level pages read (web repo src/services/levelService.ts).
 * The planner (lib/level/planner.ts) writes the session; this file shows it and takes the answers.
 * Practice is graded in the browser, and checked again here before it moves the learner's skills.
 */
import { familiesOfLevel, loadLevelRules, recordAnswers, skillsOf } from './ability';
import { updateReach } from './reach';
import { diffWords } from '../intensive';
import { dueWords, keepWord, pickWords } from './levelWords';
import { CoinError, earnCoins, spend } from '../gems/coins';
import { freeBeta } from '../growth/growthConfig';
import { vnDay } from '../days';
import { dayKind, focusOf, isPaid, planSession, sweepSessions, weekStartOf, type Stage } from './planner';
import { LevelError, familyNames, questionsOf } from './levelQuestions';
import { answerLines, proofLines } from '../answerLines';
import { saveFound } from './causes';
import { mistakeRows } from './mistakes';
import { buyOffer, closeExpired, placementOffer, testState, windowTimes } from './levelTest';

type Db = any;

/** The page calls the stage of mixed skills "mixed" */
const kindOf = (key: Stage['key']) => (key === 'mix' ? 'mixed' : key);
/** review: only sessions planned before 2026-12-13 */
export { WORD_REVIEW } from './levelWords';
const MINUTES: Record<Stage['key'], number> = { review: 3, words: 4, focus: 7, mix: 3, main: 5 };

const gemsOf = async (db: Db, userId: string) => Number((await db('user_xp').where('user_id', userId).first('coins'))?.coins) || 0;
const stagesOf = (session: any): Stage[] => (typeof session.stages === 'string' ? JSON.parse(session.stages) : session.stages) || [];
/** The skill this session works on (lib/level/planner.ts focusOf); a session without a focus stage has the week's */
const focusIn = (stages: Stage[], week: { focus: string }) => stages.find((s) => s.key === 'focus')?.family ?? week.focus;
const addDays = (day: string, n: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

type WeekDay = { date: string; kind: 'session' | 'review' | 'test' | 'self'; state: 'done' | 'missed' | 'todo'; today: boolean; price?: number };

/** Monday to Sunday (docs/level-week-model.md, section 2): four sessions, Friday review, Saturday test, Sunday self-study.
 *  `price`: what a missed day costs to open (0: already paid, or free for now); none: it cannot be bought now */
function weekDays(weekStart: string, now: string, finished: Set<string>, tested: boolean, priceOf: (date: string) => number | undefined): WeekDay[] {
	return (['session', 'session', 'session', 'session', 'review', 'test', 'self'] as const).map((kind, i) => {
		const date = addDays(weekStart, i);
		const hasSession = kind === 'session' || kind === 'review';
		const done = hasSession ? finished.has(date) : kind === 'test' && tested;
		const state = done ? 'done' : hasSession && date < now ? 'missed' : 'todo';
		return { date, kind, state, today: date === now, ...(state === 'missed' ? { price: priceOf(date) } : {}) };
	});
}

export async function today(db: Db, userId: string, lang: string) {
	// first: a test handed in now can move the level the week is planned for
	await closeExpired(db, userId);
	const [profile, gems] = await Promise.all([db('learner_profile').where('user_id', userId).first('level', 'bar'), gemsOf(db, userId)]);
	const weekStart = weekStartOf();
	const opens_at = windowTimes(weekStart).opens.toISOString();
	if (!profile?.level) return { needs_test: true, level: 0, bar: 0, gems, week: [], test: { opens_at, state: 'upcoming' }, session: null };

	const now = vnDay();
	await sweepSessions(db, userId);
	const weekRows = () => db('plan_sessions').where({ user_id: userId }).whereRaw('day >= ?::date', [weekStart])
		.select('*', db.raw(`to_char(day, 'YYYY-MM-DD') AS day_text`));
	const before = (await weekRows().whereIn('status', ['finished', 'missed']).orderBy('date_created')) as any[];
	const finished = before.filter((s) => s.status === 'finished');
	// The session being worked on (a bought one too) comes first; then today's, done or to do
	let session: any = await db('plan_sessions').where({ user_id: userId, status: 'active' }).first();
	let locked = false;
	let rest = false;
	if (!session) {
		const todays = finished.filter((s) => s.day_text === now);
		if (todays.some((s) => !isPaid(s))) session = todays.pop();
		else {
			const plan = await planSession(db, userId);
			if (plan.state === 'ready') session = plan.session;
			locked = plan.state === 'locked';
			rest = plan.state === 'rest';
		}
	}

	const state = await testState(db, userId, profile.level);
	const rules = await loadLevelRules(db);
	const price = freeBeta() ? 0 : rules.extra_price;
	const paid = new Set(before.filter((s) => s.status === 'missed' && isPaid(s)).map((s) => s.day_text));
	const buyPrice = freeBeta() ? 0 : rules.buy_price;
	const days = weekDays(weekStart, now, new Set(finished.map((s) => s.day_text)), state.submitted, (date) => (locked ? undefined : paid.has(date) ? 0 : buyPrice));
	const bar = Number(profile.bar) || 0;
	let out = null;
	if (session) {
		const stages = stagesOf(session);
		const week = await db('plan_weeks').where('id', session.week_id).first('focus');
		const main = stages.find((s) => s.key === 'main');
		const title = main ? (await questionsOf(db, main.items.slice(0, 1), lang)).get(main.items[0]!)?.title ?? '' : '';
		const scale = (Number(session.minutes) || 20) / 20;
		// The words stage first reviews up to WORD_REVIEW old words that are due (the page asks GET /daily-review?kinds=word)
		const due = await dueWords(db, userId);
		const focus = focusIn(stages, week);
		const parts = await partsOf(db, stages);
		const rows = await mistakeRows(db, userId, profile.level, [...new Set([focus, ...parts.filter((x) => x.code !== HOLD).map((x) => x.code)])], lang, rules);
		const rowOf = (code: string) => rows.find((r) => r.code === code);
		out = {
			id: session.id,
			focus: rowOf(focus)!.name,
			/** the mistake worked on: how often the learner hears it right now, and what it needs */
			mistake: { ...rowOf(focus)!, target: rules.bar_full_at },
			/** the Friday review */
			review: stages.some((s) => s.weekly),
			// how far into the session: a closed stage counts whole
			total: stages.reduce((n, s) => n + s.items.length, 0),
			answered: stages.reduce((n, s) => n + (s.done_at ? s.items.length : s.items.filter((i) => s.answers?.[i]).length), 0),
			// an empty title: the page writes the stage's own name
			stages: stages.map((s) => ({ kind: kindOf(s.key), title: s.key === 'focus' ? rowOf(focus)!.name : s.key === 'main' ? title : '', format: s.format ?? null, count: s.key === 'words' && !s.done_at ? s.items.length + due : s.items.length,
				// the mix, mistake by mistake; 'memory' = the short stretches of lib/level/hold.ts (the page has its name)
				parts: s.key === 'mix' ? parts.map((x) => ({ code: x.code, name: rowOf(x.code)?.name ?? '', percent: rowOf(x.code)?.percent ?? null, count: x.count })) : [],
				minutes: (s.key === 'words' && !s.items.length ? 0 : Math.round(MINUTES[s.key] * scale)) + (s.key === 'words' && !s.done_at ? Math.ceil(due * 0.4) : 0), done: !!s.done_at })),
		};
	}
	const [buy, placement] = await Promise.all([buyOffer(db, userId, profile.level), placementOffer(db, userId, profile.level)]);
	return {
		level: profile.level, bar, gems, week: days, session: out,
		/** the weekend: nothing planned */
		rest,
		/** last week's test was skipped: no new lessons until a test (off unless level_rules.lock_skipped_test) */
		locked,
		test: { opens_at, state: state.open ? 'open' : state.submitted ? 'done' : 'upcoming', no_questions: state.noQuestions },
		extra_price: price,
		/** what the paid things cost once the free beta ends (the pages show it while they are free) */
		prices: { extra: rules.extra_price, buy: rules.buy_price },
		/** last week's test, to be bought (Monday to Wednesday) */
		buy,
		/** the level may be wrong (first 4 weeks) */
		placement,
	};
}

const HOLD = 'memory';
/** What the mix stage works on and how many questions each, most first */
async function partsOf(db: Db, stages: Stage[]): Promise<{ code: string; count: number }[]> {
	const mix = stages.find((s) => s.key === 'mix');
	if (!mix?.items.length) return [];
	const family = new Map<string, string>((await db('learn_items').whereIn('id', mix.items).select('id', 'family')).map((i: any) => [i.id, i.family as string]));
	const count = new Map<string, number>();
	for (const id of mix.items) {
		const code = mix.cut?.[id] ? HOLD : family.get(id);
		if (code) count.set(code, (count.get(code) ?? 0) + 1);
	}
	return [...count].map(([code, n]) => ({ code, count: n })).sort((a, b) => b.count - a.count);
}

async function own(db: Db, userId: string, id: string, lock = false) {
	const q = db('plan_sessions').where({ id, user_id: userId });
	const row = await (lock ? q.forUpdate() : q).first();
	if (!row) throw new LevelError(404, 'NOT_FOUND');
	return row;
}

/** Where the learner stood before the session, for its end screen */
async function stateNow(db: Db, userId: string, focus: string) {
	const profile = await db('learner_profile').where('user_id', userId).first('level', 'bar');
	const level = profile?.level ?? 5;
	// every skill of the level too: the bar is their mean, so the end screen can show which one moved it
	const all = await skillsOf(db, userId, level, [...new Set([focus, ...(await familiesOfLevel(db, level))])]);
	const skills: Record<string, number> = Object.fromEntries(all.map((s) => [s.family, s.percent]));
	return { bar: Number(profile?.bar) || 0, skill: skills[focus]!, skills, at: new Date().toISOString() };
}

export async function getSession(db: Db, userId: string, id: string, lang: string) {
	const session = await own(db, userId, id);
	const stages = stagesOf(session);
	if (!session.start_state) {
		const week = await db('plan_weeks').where('id', session.week_id).first('focus');
		await db('plan_sessions').where('id', id).update({ start_state: JSON.stringify(await stateNow(db, userId, focusIn(stages, week))) });
	}
	const questions = await questionsOf(db, stages.flatMap((s) => s.items), lang);
	// only a short stretch of these is played (lib/level/hold.ts)
	for (const s of stages) for (const [item, cut] of Object.entries(s.cut ?? {})) { const q = questions.get(item); if (q) Object.assign(q, cut); }
	const name = await familyNames(db, lang);
	const said = await answerLines(db, [...questions.values()], lang);
	const proof = await proofLines(db, [...questions.values()], said, lang);
	return {
		id: session.id,
		number: session.n,
		stages: stages.map((s) => {
			const list = s.items.map((x) => questions.get(x)).filter(Boolean) as NonNullable<ReturnType<typeof questions.get>>[];
			return {
				kind: kindOf(s.key),
				title: s.key === 'focus' ? name(s.family!) : s.key === 'main' ? list[0]?.title ?? '' : '',
				format: s.format ?? null,
				done: !!s.done_at,
				// a new word's sentence is shown on its card (and read aloud when it has no video)
				// fix: a stand-in for yesterday's miss, tagged "Yesterday's slip" on the page
				questions: list.map(({ family, line, title, ...q }) => ({ ...q, ...(q.word ? { line } : {}), ...(s.key === 'mix' ? { mistake: { code: s.cut?.[q.id] ? HOLD : family, name: s.cut?.[q.id] ? '' : name(family) } } : {}), said: said.get(q.id) ?? null, proof: proof.get(q.id) ?? null, answered: !!s.answers?.[q.id], ...(s.fix?.[q.id] ? { fix: true } : {}) })),
			};
		}),
	};
}

const ISSUES = ['subtitle_off', 'wrong_answer', 'marked_wrong', 'video_issue', 'other'];

/** "Report a problem" on the question on screen. The question is copied in, so the team reads what the learner saw */
export async function reportQuestion(db: Db, userId: string, id: string, body: { question_id?: unknown; issue?: unknown; comment?: unknown; typed?: unknown }) {
	const itemId = String(body.question_id || '');
	const issue = String(body.issue || '');
	if (!ISSUES.includes(issue)) throw new LevelError(422, 'INVALID_ISSUE');
	const session = await own(db, userId, id);
	if (!stagesOf(session).some((s) => s.items.includes(itemId))) throw new LevelError(404, 'NOT_IN_SESSION');
	const q: any = (await questionsOf(db, [itemId], 'vi-VN')).get(itemId);
	const item = await db('learn_items').where('id', itemId).first('source');
	const answer = q?.typed?.answer ?? q?.options?.find((o: any) => o.id === q.answer_id)?.text ?? '';
	await db('level_issues').insert({
		item_id: itemId, user_id: userId, issue,
		comment: String(body.comment || '').trim().slice(0, 2000) || null,
		typed: String(body.typed || '').trim().slice(0, 300) || null,
		source: item?.source ?? (q?.word ? 'word' : null),
		question: String(q?.word || q?.prompt || (q?.typed ? `${q.typed.before}___${q.typed.after}` : '')).slice(0, 1000),
		answer: String(answer).slice(0, 500),
		video_id: String(q?.video_id || ''), start_ms: Math.round(Number(q?.start) || 0),
	});
}

/**
 * "Skip this question", offered once it has been reported: it leaves the stage, so it is neither right nor wrong and
 * moves no skill. A new word still joins "My words", except when the report says the answer itself is wrong.
 * An answered question keeps its answer (the page only drops the steps left).
 */
export async function skipQuestion(db: Db, userId: string, id: string, body: { question_id?: unknown }) {
	const itemId = String(body.question_id || '');
	await db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status !== 'active') throw new LevelError(409, 'SESSION_CLOSED');
		const stages = stagesOf(session);
		// sent twice: already gone
		if (stages.some((s) => s.skipped?.includes(itemId))) return;
		const stage = stages.find((s) => s.items.includes(itemId));
		if (!stage) throw new LevelError(404, 'NOT_IN_SESSION');
		const reports: { issue: string }[] = await trx('level_issues').where({ item_id: itemId, user_id: userId }).select('issue');
		if (!reports.length) throw new LevelError(409, 'NOT_REPORTED');
		if (stage.answers?.[itemId]) return;
		const item = await trx('learn_items').where('id', itemId).first('id');
		if (!item && !reports.some((r) => r.issue === 'wrong_answer')) await keepWord(trx, userId, itemId);
		stage.items = stage.items.filter((x) => x !== itemId);
		stage.skipped = [...(stage.skipped ?? []), itemId];
		await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify(stages), last_at: trx.fn.now() });
	});
}

/** Every word heard; a spelling slip still counts (lib/ilGrade.ts, the web checks with the same code) */
const typedRight = (answer: string, typed: string) => { const d = diffWords(answer, typed); return d.total > 0 && d.right === d.total; };

export async function saveAnswer(db: Db, userId: string, id: string, body: { question_id?: unknown; option_id?: unknown; typed?: unknown; listens?: unknown; slow?: unknown; found?: unknown }) {
	const itemId = String(body.question_id || '');
	const option = String(body.option_id || '').slice(0, 20);
	const typed = String(body.typed || '').slice(0, 120);
	await db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status !== 'active') throw new LevelError(409, 'SESSION_CLOSED');
		const stages = stagesOf(session);
		const stage = stages.find((s) => s.items.includes(itemId));
		if (!stage) throw new LevelError(404, 'NOT_IN_SESSION');
		const was = stage.answers?.[itemId];
		// A second call on a missed question: the replay step it was found at (web docs/archive/one-daily-path-plan.md 6). Else sent twice
		if (was) {
			const found = Math.round(Number(body.found));
			if (!was.right && !was.found && found >= 1 && found <= 3) {
				was.found = found as 1 | 2 | 3;
				await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify(stages), last_at: trx.fn.now() });
				const item = await trx('learn_items').where('id', itemId).first('id', 'family');
				if (item) await saveFound(trx, userId, 'session', `${id}:${itemId}`, item, found);
			}
			return;
		}
		const question = (await questionsOf(trx, [itemId], 'vi-VN')).get(itemId);
		const item = await trx('learn_items').where('id', itemId).first('source', 'source_id', 'source_key');
		if (!question || (!item && !question.word)) throw new LevelError(404, 'QUESTION_GONE');
		const right = question.typed ? typedRight(question.typed.answer, typed) : option === question.answer_id;
		const listens = Math.max(1, Math.min(20, Math.round(Number(body.listens) || 1)));
		// played at 0.75x before answering: heard with help, so it moves no skill and settles no miss (lib/level/ability.ts)
		const slow = body.slow === true;
		stage.answers = { ...stage.answers, [itemId]: { option: question.typed ? typed : option, right, listens, ...(slow ? { slow } : {}) } };
		await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify(stages), last_at: trx.fn.now() });
		// A new word says nothing about the learner's ear: it only joins their word list, to be reviewed
		if (!item) { await keepWord(trx, userId, itemId); return; }
		// A shortened stretch (lib/level/hold.ts) is easier than the question's difficulty says: it moves no skill.
		// a stand-in for yesterday's miss settles that miss (lib/level/fixes.ts)
		await recordAnswers(trx, userId, [{ item: { source: item.source, sourceId: item.source_id, key: item.source_key }, right, assisted: slow || stage.key === 'review' || !!stage.cut?.[itemId], fixes: stage.fix?.[itemId] }]);
	});
}

/** New words given in place of known ones, at most, in one session */
const MAX_SWAPS = 5;

/**
 * "I know this word": it is not taught or reviewed, now or later, and another new word takes its place.
 * `question` is that word, or null when there is none left to give.
 */
export async function knownWord(db: Db, userId: string, id: string, body: { question_id?: unknown }, lang: string) {
	const itemId = String(body.question_id || '');
	return db.transaction(async (trx: Db) => {
		const session = await own(trx, userId, id, true);
		if (session.status !== 'active') throw new LevelError(409, 'SESSION_CLOSED');
		const stages = stagesOf(session);
		const stage = stages.find((s) => s.key === 'words' && s.items.includes(itemId));
		if (!stage) throw new LevelError(404, 'NOT_IN_SESSION');
		if (stage.answers?.[itemId]) throw new LevelError(409, 'ALREADY_ANSWERED');
		const place = await trx('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').where('o.id', itemId).first('o.entry_id', 'e.kind');
		if (!place) throw new LevelError(404, 'QUESTION_GONE');
		await trx('lex_known').insert({ user_id: userId, entry_id: place.entry_id }).onConflict(['user_id', 'entry_id']).ignore();
		const week = await trx('plan_weeks').where('id', session.week_id).first('level');
		const videos = (await trx('learn_items as i').join('learn_passages as p', 'p.id', 'i.passage_id')
			.whereIn('i.id', stages.filter((s) => s.key !== 'words').flatMap((s) => s.items)).distinct('p.source_video_id')).map((x: any) => x.source_video_id);
		// The same kind, so the session keeps its mix. After MAX_SWAPS no more: the listening is the main part
		const swaps = stage.swaps ?? 0;
		const [next] = swaps < MAX_SWAPS ? await pickWords(trx, userId, week.level, videos, 1, place.kind === 'word' ? 'word' : 'phrase') : [];
		if (next) stage.swaps = swaps + 1;
		stage.items = stage.items.flatMap((x) => (x !== itemId ? [x] : next ? [next] : []));
		await trx('plan_sessions').where('id', id).update({ stages: JSON.stringify(stages), last_at: trx.fn.now() });
		const q = next ? (await questionsOf(trx, [next], lang)).get(next) : undefined;
		if (!q) return { question: null };
		const { family, title, ...question } = q;
		return { question: { ...question, said: null, proof: null, answered: false } };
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
		if (ids.length && s.right * 100 >= ids.length * rules.gems_min_pct && !stages.some((x) => x.extra)) await earnCoins(trx, userId, { reason: 'lesson', amount: rules.gems_stage, dedupe: `level:${session.id}:stage:${i}` });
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
		// Paid only for a session really worked: at least gems_min_pct of its answers right
		const answered = stages.reduce((n, s) => n + (s.total ?? 0), 0);
		const right = stages.reduce((n, s) => n + (s.right ?? 0), 0);
		if (!stages.some((s) => s.extra) && answered > 0 && right * 100 >= answered * rules.gems_min_pct) await earnCoins(trx, userId, { reason: 'lesson', amount: rules.gems_session, dedupe: `level:${id}:done` });
		await trx('plan_sessions').where('id', id).update({ status: 'finished', finished_at: trx.fn.now(), last_at: trx.fn.now() });
		// faster or longer audio next time, or a step back (lib/level/reach.ts)
		await updateReach(trx, userId, rules);
	});

	const session = await own(db, userId, id);
	const rules = await loadLevelRules(db);
	const week = await db('plan_weeks').where('id', session.week_id).first('focus', 'level');
	const stages = stagesOf(session);
	const focus = focusIn(stages, week);
	const after = await stateNow(db, userId, focus);
	const before = session.start_state ?? after;
	const level = Number((await db('learner_profile').where('user_id', userId).first('level'))?.level) || week.level;
	const name = await familyNames(db, lang);
	const gems = await db('coin_events').where('user_id', userId).where('dedupe_key', 'like', `level:${id}:%`).sum('amount as n').first();
	const now = vnDay();
	const nextDay = addDays(now, 1);
	const next = dayKind(nextDay);
	// "one more" only on a weekday whose own session is done (else it is that session, at no price)
	const more = !!dayKind(now) && ((await db('plan_sessions').where({ user_id: userId, status: 'finished' }).whereRaw('day = ?::date', [now])) as any[]).some((s) => !isPaid(s));
	const right = stages.flatMap((s) => Object.entries(s.answers || {}).filter(([, a]) => a.right).map(([item]) => item));
	const heard = [...(await questionsOf(db, right, lang)).values()].find((q) => q.line && q.video_id);
	// sessions started before this was kept have no skills to compare
	const skills = before.skills
		? (await familiesOfLevel(db, week.level)).filter((f) => before.skills![f] != null && after.skills[f] != null).map((f) => ({ name: name(f), before: before.skills![f]!, after: after.skills[f]! }))
		: [];
	// a test handed in while this session was open moves the same numbers: the page says so
	const since = before.at ?? session.date_created;
	const test = await db('test_attempts').where('user_id', userId).where('submitted_at', '>', since).orderBy('submitted_at', 'desc').first('percent');
	return {
		number: session.n,
		gems: Number(gems?.n) || 0,
		skill: { name: name(focus), before: before.skill, after: after.skill },
		level: week.level,
		bar: { before: before.bar, after: after.bar },
		skills,
		right: right.length,
		total: stages.reduce((n, s) => n + Object.keys(s.answers || {}).length, 0),
		test_between: test ? Math.round(Number(test.percent)) : null,
		heard: heard ? { video_id: heard.video_id, start: heard.start, end: heard.end, burned: heard.burned, text: heard.line! } : null,
		tomorrow: next ? { title: name((await focusOf(db, userId, level, rules, { focus })).focus), minutes: session.minutes, review: next === 'review' } : null,
		more,
		extra_price: freeBeta() ? 0 : rules.extra_price,
		prices: { extra: rules.extra_price },
	};
}

/** One more session today, paid with Kim cương. An unfinished one comes back and costs nothing. */
export async function extraSession(db: Db, userId: string): Promise<{ id: string }> {
	return db.transaction(async (trx: Db) => {
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`plan:${userId}`]);
		const active = await trx('plan_sessions').where({ user_id: userId, status: 'active' }).first('id');
		if (active) return { id: active.id };
		const doneToday = ((await trx('plan_sessions').where({ user_id: userId, status: 'finished' }).whereRaw('day = ?::date', [vnDay()])) as any[]).some((s) => !isPaid(s));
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

/** Open the session of an earlier day of this week: paid once, and it pays nothing back */
export async function buySession(db: Db, userId: string, date: unknown): Promise<{ id: string }> {
	const day = String(date || '');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new LevelError(400, 'BAD_DATE');
	return db.transaction(async (trx: Db) => {
		const plan = await planSession(trx, userId, { buy: day });
		if (plan.state !== 'ready') throw new LevelError(409, plan.state === 'needs_test' ? 'NEEDS_ENTRY_TEST' : plan.state === 'locked' ? 'LOCKED' : 'NOT_FOR_SALE');
		const stages = stagesOf(plan.session);
		if (!stages.length) throw new LevelError(409, 'NOTHING_LEFT');
		if (isPaid(plan.session)) return { id: plan.session.id };
		const rules = await loadLevelRules(trx);
		if (!freeBeta() && rules.buy_price > 0) {
			try { await spend(trx, userId, rules.buy_price, 'unlock', `level:buy:${plan.session.id}`, null, vnDay()); }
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
