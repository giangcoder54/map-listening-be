/**
 * One daily path (web docs/archive/one-daily-path-plan.md): no review stage, old words in the words stage, the step a
 * missed question was found at, miss causes steering the plan, and the skill moves shown at the end of a lesson.
 *
 *   npm run test:daily      (needs the local stack: map-listening-api and map-listening-db running)
 *
 * The library tests run against the real database in a transaction that is rolled back, for a throw-away learner.
 * The last tests call the running API over HTTP with a throw-away user that is deleted at the end.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import { DEFAULT_LEVEL_RULES, bOfLevel, chance, familiesOfLevel, loadLevelRules, recordAnswers } from '../src/lib/level/ability';
import { bForChoice, nextB, pOf, sampleKey, targetOf, weightOf } from '../src/lib/level/fit';
import { causeOfLabel, causeRules, saveCause, saveElFound, saveFound, saveIlLabels, soundFromCauses } from '../src/lib/level/causes';
import { focusOf, planSession, planWeek } from '../src/lib/level/planner';
import { HOLD_STEPS, cutOf, holdStep, needsHold, stepAfter } from '../src/lib/level/hold';
import { foundStatus, mistakes, speedStatus } from '../src/lib/level/mistakes';
import { getSession, saveAnswer, saveStage, reportQuestion, skipQuestion, today } from '../src/lib/level/levelSession';
import { dueWords, keepWord, meaningChoices, pickWords, WORD_REVIEW } from '../src/lib/level/levelWords';
import { namedMoves, LevelError } from '../src/lib/level/levelQuestions';
import { PLAYABLE } from '../src/lib/level/playable';
import { reviewItem, reviewList } from '../src/lib/level/itemReview';
import { processAnswerLog } from '../src/lib/level/itemStats';

const PLAYABLE_SQL = PLAYABLE;

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
if (!knexDir) throw new Error(`knex not found in ${PNPM}: run this inside the API container (npm run test:daily)`);
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

/** A learner of this level, inside the transaction (gone with the rollback) */
async function learner(trx: any, level: number | null = 4) {
	const id = randomUUID();
	await trx('directus_users').insert({ id, email: `daily-${id}@test.local`, status: 'active' });
	if (level) await trx('learner_profile').insert({ user_id: id, level, minutes: 20 });
	return id;
}
/** Runs a test body in a transaction that is always rolled back */
async function rolledBack(body: (trx: any) => Promise<void>) {
	const trx = await db.transaction();
	try { await body(trx); } finally { await trx.rollback(); }
}
const causesOf = (trx: any, user: string) => trx('miss_causes').where('user_id', user).orderBy('ref').select('source', 'ref', 'cause', 'family');
const addCause = (trx: any, user: string, cause: string, family: string | null, daysAgo: number, ref = randomUUID()) =>
	trx('miss_causes').insert({ user_id: user, source: 'session', ref, cause, family, created_at: trx.raw('now() - make_interval(days => ?)', [daysAgo]) });

// ── Miss causes ─────────────────────────────────────────────────────────

test('a miss has one cause: a later label overwrites it, a spelling label takes it away', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	await saveCause(trx, user, 'il', 'a:1', 'decode', 'D2');
	await saveCause(trx, user, 'il', 'a:1', 'vocab', null);
	assert.deepEqual(await causesOf(trx, user), [{ source: 'il', ref: 'a:1', cause: 'vocab', family: null }]);
	await saveCause(trx, user, 'il', 'a:1', null, null);
	assert.deepEqual(await causesOf(trx, user), []);

	assert.equal(causeOfLabel('blur'), 'decode');
	assert.equal(causeOfLabel('other'), 'decode');
	assert.equal(causeOfLabel('new'), 'vocab');
	assert.equal(causeOfLabel('spell'), null);
}));

test('the step a missed question was found at: 1 = lost the thread, 2 = did not hear the words, 3 = shown', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const item = await trx('learn_items').where({ source: 'el_question', active: true }).first('id', 'family');
	await saveFound(trx, user, 'el', 'x:1', item, 1);
	await saveFound(trx, user, 'el', 'x:2', item, 2);
	await saveFound(trx, user, 'el', 'x:3', item, 3);
	const rows = await causesOf(trx, user);
	assert.deepEqual(rows.map((r: any) => r.cause), ['lost', 'decode', 'shown']);
	assert.equal(rows[0].family, 'M1');
	assert.ok(rows[1].family === null || rows[1].family.startsWith('D'), 'a sound skill, or none known');
	assert.equal(rows[2].family, item.family);
}));

test('causes point at a sound skill only when there are enough, on enough days, more than "lost", within the window', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const need = { min: 3, days: 2 };
	const sounds = ['D2', 'D3'];
	const ask = () => soundFromCauses(trx, user, sounds, 14, need);

	await addCause(trx, user, 'decode', 'D3', 0);
	await addCause(trx, user, 'decode', 'D3', 0);
	assert.equal(await ask(), null, 'two are too few');
	await addCause(trx, user, 'decode', 'D3', 0);
	assert.equal(await ask(), null, 'three on one day is one bad day');
	await addCause(trx, user, 'decode', 'D3', 1);
	assert.equal(await ask(), 'D3');

	for (let i = 0; i < 4; i++) await addCause(trx, user, 'lost', 'M1', 0);
	assert.equal(await ask(), null, 'as many "lost the thread" as "did not hear": the ear is not the problem');
	await trx('miss_causes').where({ user_id: user, cause: 'lost' }).delete();

	await addCause(trx, user, 'decode', 'D9', 0);
	assert.equal(await ask(), 'D3', 'a skill the learner does not have is not counted');
	await trx('miss_causes').where('user_id', user).delete();
	for (const d of [20, 21, 22]) await addCause(trx, user, 'decode', 'D3', d);
	assert.equal(await ask(), null, 'too old');

	await trx('miss_causes').where('user_id', user).delete();
	for (const d of [0, 1, 1]) await addCause(trx, user, 'decode', null, d);
	assert.equal(await ask(), 'D2', 'a skill not known counts for the weakest');
	await addCause(trx, user, 'decode', 'D3', 0);
	await addCause(trx, user, 'decode', 'D3', 0);
	assert.equal(await ask(), 'D2', 'a tie goes to the weakest');
}));

test('the thresholds are rules in growth_settings.level_rules, so they change without a release', () => rolledBack(async (trx) => {
	const r = DEFAULT_LEVEL_RULES;
	assert.deepEqual(causeRules(r), { week: { min: 3, days: 2, windowDays: 14 }, mix: { min: 2, days: 1, windowDays: 7 } });
	await trx('growth_settings').update({ level_rules: trx.raw(`coalesce(level_rules, '{}'::jsonb) || '{"cause_min": 5, "cause_mix_days": 3}'::jsonb`) });
	const rules = causeRules(await loadLevelRules(trx));
	assert.equal(rules.week.min, 5);
	assert.equal(rules.mix.windowDays, 3);
	assert.equal(rules.week.days, 2, 'the others keep their default');
}));

test('Extensive "found at" and Intensive labels: written for the learner\'s own attempt only', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const other = await learner(trx);
	const q = await trx('learn_items as i').join('el_questions as q', 'q.id', 'i.source_id').where({ 'i.source': 'el_question', 'i.active': true }).first('q.id', 'q.lesson_id');
	const [el] = await trx('el_attempts').insert({ user_id: user, lesson_id: q.lesson_id }).returning('id');
	const status = async (p: Promise<unknown>) => { try { await p; return 200; } catch (e) { assert.ok(e instanceof LevelError); return (e as LevelError).status; } };

	assert.equal(await status(saveElFound(trx, user, { attempt_id: el.id, question_id: q.id, found: 7 })), 400);
	assert.equal(await status(saveElFound(trx, user, { attempt_id: 'x', question_id: q.id, found: 2 })), 400);
	assert.equal(await status(saveElFound(trx, other, { attempt_id: el.id, question_id: q.id, found: 2 })), 404, 'not their attempt');
	assert.equal(await status(saveElFound(trx, user, { attempt_id: el.id, question_id: q.id, found: 2 })), 200);
	assert.deepEqual((await causesOf(trx, user)).map((r: any) => [r.source, r.ref, r.cause]), [['el', `${el.id}:${q.id}`, 'decode']]);

	const lesson = await trx('il_lessons').first('id');
	const [il] = await trx('il_attempts').insert({ user_id: user, lesson_id: lesson.id }).returning('id');
	const skill = (await trx('listening_skills as s').join('learn_items as i', 'i.skill_id', 's.id').where('i.family', 'like', 'D%').first('s.slug')).slug;
	assert.equal(await status(saveIlLabels(trx, other, { attempt_id: il.id, items: [{ key: '1:2', kind: 'blur' }] })), 404);
	await saveIlLabels(trx, user, { attempt_id: il.id, items: [{ key: '1:2', kind: 'blur', skill }, { key: '1:5', kind: 'new' }, { key: '2:1', kind: 'spell' }, { key: '', kind: 'blur' }] });
	let rows = (await causesOf(trx, user)).filter((r: any) => r.source === 'il');
	assert.equal(rows.length, 2, 'a spelling slip and a row with no key leave nothing');
	assert.equal(rows.find((r: any) => r.ref === `${il.id}:1:2`).cause, 'decode');
	assert.match(rows.find((r: any) => r.ref === `${il.id}:1:2`).family, /^D/, 'the sound skill of the rule');
	assert.equal(rows.find((r: any) => r.ref === `${il.id}:1:5`).cause, 'vocab');
	await saveIlLabels(trx, user, { attempt_id: il.id, items: [{ key: '1:2', kind: 'spell' }] });
	rows = (await causesOf(trx, user)).filter((r: any) => r.source === 'il');
	assert.deepEqual(rows.map((r: any) => r.cause), ['vocab'], 'relabelled as spelling: the cause is gone');
}));

// ── The plan ────────────────────────────────────────────────────────────

test('the week\'s focus turns to the sound skill the misses point at; this week\'s one goes first in the mix', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const before = await planWeek(trx, user, { force: true });
	const sound = (before.review_families as string[]).find((f) => f.startsWith('D'));
	if (!sound) return assert.fail(`no other sound skill to turn to at level 4 (focus ${before.focus})`);

	// two misses: not enough for the week, enough for the mix
	await addCause(trx, user, 'decode', sound, 0);
	await addCause(trx, user, 'decode', sound, 0);
	const same = await planWeek(trx, user, { force: true });
	assert.equal(same.focus, before.focus);
	const plan: any = await planSession(trx, user);
	assert.equal(plan.state, 'ready');
	const mixItems = plan.session.stages.find((s: any) => s.key === 'mix')?.items ?? [];
	const mixFamilies = (await trx('learn_items').whereIn('id', mixItems).select('family')).map((x: any) => x.family);
	assert.ok(mixFamilies.includes(sound), `the mix practises ${sound}: ${mixFamilies}`);

	// a third, on another day: now the week
	await addCause(trx, user, 'decode', sound, 1);
	const turned = await planWeek(trx, user, { force: true });
	assert.equal(turned.focus, sound);
	assert.ok(!turned.review_families.includes(sound), 'the focus is not also kept up');
	assert.ok(turned.review_families.includes(before.focus), 'the old focus is kept up');
}));

test('a session has no review stage: words, focus, mix, main', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const plan: any = await planSession(trx, user);
	assert.equal(plan.state, 'ready');
	const keys = plan.session.stages.map((s: any) => s.key);
	assert.ok(!keys.includes('review'));
	assert.deepEqual(keys, ['words', 'focus', 'mix', 'main'].filter((k) => keys.includes(k)), 'in this order');
	assert.equal(keys[0], 'words');
}));

test('no new word left: the words stage still comes when old words are due, and closes with no gems for nothing done', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	await trx('lex_entries').update({ cefr: null }); // nothing left to teach
	assert.deepEqual(await pickWords(trx, user, 4, [], 5), []);
	let plan: any = await planSession(trx, user);
	assert.ok(!plan.session.stages.some((s: any) => s.key === 'words'), 'no old word due either: no stage');

	await trx('plan_sessions').where('user_id', user).delete();
	const [w] = await trx('user_words').insert({ user_id: user, word: 'share', shown: 'share', source: 'dict' }).returning('id');
	await trx('review_cards').where({ user_id: user, kind: 'word', ref_id: w.id }).update({ due: trx.raw(`now() - interval '1 hour'`) });
	assert.equal(await dueWords(trx, user), 1);
	plan = await planSession(trx, user);
	assert.deepEqual(plan.session.stages[0], { key: 'words', items: [] });

	const day: any = await today(trx, user, 'vi-VN');
	assert.equal(day.session.stages[0].kind, 'words');
	assert.equal(day.session.stages[0].minutes, 1, 'only the old word: under half a minute, rounded up');

	await saveStage(trx, user, plan.session.id, 0);
	const stage = (await trx('plan_sessions').where('id', plan.session.id).first()).stages[0];
	assert.ok(stage.done_at, 'closed');
	assert.equal(await trx('coin_events').where({ user_id: user, dedupe_key: `level:${plan.session.id}:stage:0` }).first(), undefined, 'no gems');
}));

test('at most WORD_REVIEW old words a session', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	for (let i = 0; i < WORD_REVIEW + 3; i++) await trx('user_words').insert({ user_id: user, word: `w${i}`, shown: `w${i}`, source: 'dict' });
	await trx('review_cards').where({ user_id: user }).update({ due: trx.raw(`now() - interval '1 hour'`) });
	assert.equal(await dueWords(trx, user), WORD_REVIEW);
}));

test('a missed question found at a replay step is kept once and written as a cause; a right one takes no step', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const plan: any = await planSession(trx, user);
	const page = await getSession(trx, user, plan.session.id, 'vi-VN');
	const asked = page.stages.filter((s: any) => s.kind !== 'words').flatMap((s: any) => s.questions)
		.filter((q: any) => !q.typed && !q.word && !q.pair && q.prompt && q.options.length >= 2);
	assert.ok(asked.length >= 2, 'two meaning questions to answer');
	const [missed, hit] = asked;
	const stagesNow = async () => (await trx('plan_sessions').where('id', plan.session.id).first()).stages;
	const answerOf = async (id: string) => (await stagesNow()).find((s: any) => s.items.includes(id)).answers[id];

	await saveAnswer(trx, user, page.id, { question_id: missed.id, option_id: 'none', listens: 1 });
	await saveAnswer(trx, user, page.id, { question_id: missed.id, found: 2 });
	assert.equal((await answerOf(missed.id)).found, 2);
	assert.equal((await answerOf(missed.id)).right, false, 'the first pick still counts');
	await saveAnswer(trx, user, page.id, { question_id: missed.id, found: 1 });
	assert.equal((await answerOf(missed.id)).found, 2, 'sent twice: the first stays');
	assert.deepEqual((await causesOf(trx, user)).map((r: any) => [r.source, r.ref, r.cause]), [['session', `${page.id}:${missed.id}`, 'decode']]);

	await saveAnswer(trx, user, page.id, { question_id: hit.id, option_id: hit.answer_id, listens: 1 });
	await saveAnswer(trx, user, page.id, { question_id: hit.id, found: 1 });
	assert.equal((await answerOf(hit.id)).found, undefined);
	assert.equal((await causesOf(trx, user)).length, 1);
}));

// ── Words ───────────────────────────────────────────────────────────────

test('a question heard at 0.75x is graded but moves no skill and is not a miss to fix', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const plan: any = await planSession(trx, user);
	const stage = JSON.parse(JSON.stringify(plan.session.stages)).find((s: any) => s.key === 'focus');
	const [a, b] = stage.items;
	await saveAnswer(trx, user, plan.session.id, { question_id: a, option_id: 'zz', typed: 'zz', slow: true });
	const stored = async () => (await trx('plan_sessions').where('id', plan.session.id).first('stages')).stages.find((s: any) => s.key === 'focus').answers;
	assert.equal((await stored())[a].slow, true);
	assert.equal((await stored())[a].right, false);
	assert.equal((await trx('learner_skill').where('user_id', user)).length, 0);
	assert.equal(Number((await trx('learn_item_seen').where({ user_id: user, item_id: a }).first()).owed) || 0, 0);
	await saveAnswer(trx, user, plan.session.id, { question_id: b, option_id: 'zz', typed: 'zz' });
	assert.equal((await trx('learner_skill').where('user_id', user)).length, 1);
	assert.ok(Number((await trx('learn_item_seen').where({ user_id: user, item_id: b }).first()).owed) > 0);
}));

test('a word missed in the session joins My words, due for review', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const [occ] = await pickWords(trx, user, 4, [], 1);
	await keepWord(trx, user, occ!);
	const card = await trx('review_cards as c').join('user_words as w', 'w.id', 'c.ref_id').where({ 'c.user_id': user, 'c.kind': 'word' }).first('c.reps');
	assert.equal(card.reps, 0);
}));

test('the meaning choices of an old word: common meanings of the same kind, never the answer, the same each time', () => rolledBack(async (trx) => {
	const words = (await trx.raw(`
		SELECT e.norm, t.short FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id AND s.source = 'basic_words'
		JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN' AND t.short <> ''
		WHERE e.kind = 'word' ORDER BY e.norm LIMIT 30`)).rows;
	assert.ok(words.length >= 10);
	for (const w of words) {
		const wrong = await meaningChoices(trx, w.norm, w.short);
		assert.ok(wrong && wrong.length === 3, `${w.norm}: ${wrong}`);
		assert.equal(new Set(wrong.map((x) => x.toLowerCase())).size, 3, 'all different');
		assert.ok(!wrong.some((x) => x.toLowerCase() === String(w.short).trim().toLowerCase()), 'never the answer');
		assert.ok(wrong.every((x) => x.length <= w.short.length * 2 + 10), 'none much longer than the answer');
		assert.deepEqual(await meaningChoices(trx, w.norm, w.short), wrong, 'asked again: the same');
	}
	assert.equal(await meaningChoices(trx, 'zzqqxxnotaword', 'gì đó'), null);
}));

// ── Skill moves ─────────────────────────────────────────────────────────

test('a lesson tells which skills it moved, before and after, with their names', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const item = await trx('learn_items').where({ source: 'el_question', active: true }).whereNotNull('family').whereNot('family', 'M2').first('source_id', 'family');
	const answer = { item: { source: 'el_question' as const, sourceId: item.source_id }, right: true };
	const first = await recordAnswers(trx, user, [answer]);
	assert.equal(first.counted, 1);
	assert.equal(first.moves.length, 1);
	assert.equal(first.moves[0]!.family, item.family);
	assert.ok(first.moves[0]!.after > first.moves[0]!.before, 'a right answer moves it up');
	const named = await namedMoves(trx, first.moves, 'vi-VN');
	assert.ok(named[0]!.name && named[0]!.name !== item.family, `a name, not the code: ${named[0]!.name}`);
	assert.deepEqual((await recordAnswers(trx, user, [answer])).moves, [], 'the same question again moves nothing');

	const wrong = await trx('learn_items').where({ source: 'el_question', active: true, family: item.family }).whereNot('source_id', item.source_id).first('source_id');
	const down = await recordAnswers(trx, user, [{ item: { source: 'el_question', sourceId: wrong.source_id }, right: false }]);
	assert.ok(down.moves[0]!.after < down.moves[0]!.before, 'a wrong one moves it down');

	const noLevel = await learner(trx, null);
	const other = await trx('learn_items').where({ source: 'el_question', active: true }).whereNot('family', 'M2').offset(5).first('source_id');
	assert.deepEqual((await recordAnswers(trx, noLevel, [{ item: { source: 'el_question', sourceId: other.source_id }, right: true }])).moves, [], 'no Level yet: no percent to show');
	assert.deepEqual(await namedMoves(trx, [], 'vi-VN'), []);
}));

// ── Yesterday's misses (adaptive-practice-spec 2) ───────────────────────

const setRules = (trx: any, rules: object) => trx('growth_settings').update({ level_rules: trx.raw(`coalesce(level_rules, '{}'::jsonb) || ?::jsonb`, [JSON.stringify(rules)]) });
const owedOf = async (trx: any, user: string, item: string) => (await trx('learn_item_seen').where({ user_id: user, item_id: item }).first('owed'))?.owed ?? null;
const yesterday = (trx: any, user: string) => trx('learn_item_seen').where('user_id', user).where('owed', '>', 0).update({ owed_at: trx.raw(`now() - interval '1 day'`) });
const mixOf = (plan: any) => plan.session.stages.find((s: any) => s.key === 'mix');

test('a first, unassisted miss is one to fix, from any practice; a right, helped, word or M2 answer is not', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const items = await trx('learn_items').where({ source: 'el_question', active: true }).whereNot('family', 'M2').limit(3).select('id', 'source_id');
	const [a, b, c] = items;
	await recordAnswers(trx, user, [
		{ item: { source: 'el_question', sourceId: a.source_id }, right: false },
		{ item: { source: 'el_question', sourceId: b.source_id }, right: false, assisted: true },
		{ item: { source: 'el_question', sourceId: c.source_id }, right: true },
	]);
	assert.equal(await owedOf(trx, user, a.id), 3, 'missed: 3 tries');
	assert.equal(await owedOf(trx, user, b.id), 0, 'helped: not counted');
	assert.equal(await owedOf(trx, user, c.id), 0, 'right');
	const m2 = await trx('learn_items').where({ active: true, family: 'M2' }).first('source', 'source_id', 'source_key', 'id');
	if (m2) {
		await recordAnswers(trx, user, [{ item: { source: m2.source, sourceId: m2.source_id, key: m2.source_key }, right: false }]);
		assert.notEqual(await owedOf(trx, user, m2.id), 3);
	}
	await setRules(trx, { fix_on: 0 });
	const d = (await trx('learn_items').where({ source: 'el_question', active: true }).whereNot('family', 'M2').offset(7).first('id', 'source_id'));
	await recordAnswers(trx, user, [{ item: { source: 'el_question', sourceId: d.source_id }, right: false }]);
	assert.equal(await owedOf(trx, user, d.id), 0, 'fix_on = 0: nothing kept');
}));

test('a miss comes back the next day, never the same day, as another question of its spot, first in the mix', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const missed = await trx('learn_items as i').where({ 'i.source': 'clip', 'i.active': true, 'i.state': 'practice', 'i.level': 4 }).whereNot('i.family', 'M2')
		.whereRaw(PLAYABLE_SQL).first('i.id', 'i.source_id', 'i.family', 'i.skill_id', 'i.format');
	await recordAnswers(trx, user, [{ item: { source: 'clip', sourceId: missed.source_id }, right: false }]);

	let plan: any = await planSession(trx, user);
	assert.equal(mixOf(plan)?.fix, undefined, 'not the same day');
	await trx('plan_sessions').where('user_id', user).delete();

	await yesterday(trx, user);
	plan = await planSession(trx, user);
	const mix = mixOf(plan);
	assert.ok(mix?.fix, 'the next day');
	const [standIn, of] = Object.entries(mix.fix)[0] as [string, string];
	assert.equal(of, missed.id);
	assert.notEqual(standIn, missed.id, 'another question');
	assert.equal(mix.items[0], standIn, 'first in the mix');
	const s = await trx('learn_items').where('id', standIn).first('family', 'skill_id', 'format');
	assert.equal(s.family, missed.family, 'the same skill');
	assert.equal(mix.items.length, 6, 'in place of a usual mix question: the mix keeps its size');

	const page = await getSession(trx, user, plan.session.id, 'vi-VN');
	assert.equal(page.stages.flatMap((x: any) => x.questions).find((q: any) => q.id === standIn)?.fix, true, 'tagged for the page');
}));

test('a stand-in right fixes the miss; wrong takes a try and waits a day; it never becomes a miss of its own', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const run = async (right: boolean) => {
		await trx('plan_sessions').where('user_id', user).delete();
		await yesterday(trx, user);
		const plan: any = await planSession(trx, user);
		const mix = mixOf(plan);
		if (!mix?.fix) return null;
		const [standIn, of] = Object.entries(mix.fix)[0] as [string, string];
		const page = await getSession(trx, user, plan.session.id, 'vi-VN');
		const q = page.stages.flatMap((x: any) => x.questions).find((x: any) => x.id === standIn)!;
		await saveAnswer(trx, user, page.id, { question_id: q.id, option_id: right ? q.answer_id : 'none', typed: right ? q.typed?.answer : 'zzz', listens: 1 });
		return { standIn, of };
	};
	const missed = await trx('learn_items as i').where({ 'i.source': 'clip', 'i.active': true, 'i.state': 'practice', 'i.level': 4 }).whereNot('i.family', 'M2').whereRaw(PLAYABLE_SQL).first('i.id', 'i.source_id');
	await recordAnswers(trx, user, [{ item: { source: 'clip', sourceId: missed.source_id }, right: false }]);

	const first = (await run(false))!;
	assert.equal(first.of, missed.id);
	assert.equal(await owedOf(trx, user, missed.id), 2, 'one try less');
	assert.equal(await owedOf(trx, user, first.standIn), 0, 'the stand-in is not a new miss');
	const second = (await run(true))!;
	assert.notEqual(second.standIn, first.standIn, 'another stand-in again');
	assert.equal(await owedOf(trx, user, missed.id), 0, 'fixed');
	assert.equal(await run(true), null, 'nothing left to fix');

	// three wrong: dropped
	const other = await trx('learn_items as i').where({ 'i.source': 'clip', 'i.active': true, 'i.state': 'practice', 'i.level': 4 }).whereNot('i.family', 'M2').whereNot('i.id', missed.id)
		.whereNotIn('i.id', [first.standIn, second.standIn]).whereRaw(PLAYABLE_SQL).first('i.id', 'i.source_id');
	await recordAnswers(trx, user, [{ item: { source: 'clip', sourceId: other.source_id }, right: false }]);
	for (let k = 0; k < 3; k++) await run(false);
	assert.equal(await owedOf(trx, user, other.id), 0, 'three tries: dropped');
}));

test('old misses are dropped; "did not hear the words" on a sound skill brings a question of that skill', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const old = await trx('learn_items as i').where({ 'i.source': 'clip', 'i.active': true, 'i.state': 'practice', 'i.level': 4 }).whereNot('i.family', 'M2').whereRaw(PLAYABLE_SQL).first('i.id', 'i.source_id');
	await recordAnswers(trx, user, [{ item: { source: 'clip', sourceId: old.source_id }, right: false }]);
	await trx('learn_item_seen').where({ user_id: user, item_id: old.id }).update({ owed_at: trx.raw(`now() - interval '20 days'`) });
	let plan: any = await planSession(trx, user);
	assert.equal(mixOf(plan)?.fix, undefined, 'over 14 days');
	await trx('plan_sessions').where('user_id', user).delete();
	await trx('learn_item_seen').where({ user_id: user }).update({ owed: 0 });

	// an Extensive gist question, missed and found only with the subtitle: the ear, on a sound skill
	const sound = (await trx('learn_items').where({ active: true, state: 'practice' }).where('family', 'like', 'D%').whereBetween('level', [3, 5]).first('family')).family;
	const q = await trx('learn_items as i').where({ 'i.source': 'el_question', 'i.active': true, 'i.level': 4 }).where('i.family', 'like', 'M%').whereNot('i.family', 'M2').first('i.id', 'i.source_id', 'i.family');
	await recordAnswers(trx, user, [{ item: { source: 'el_question', sourceId: q.source_id }, right: false }]);
	await saveCause(trx, user, 'el', `${randomUUID()}:${q.source_id}`, 'decode', sound);
	await yesterday(trx, user);
	plan = await planSession(trx, user);
	const [standIn, of] = Object.entries(mixOf(plan)?.fix ?? {})[0] as [string, string];
	assert.equal(of, q.id);
	assert.equal((await trx('learn_items').where('id', standIn).first('family')).family, sound, 'the skill the ear missed');
}));

// ── Questions that fit (adaptive-practice-spec 3) ───────────────────────

test('fit: the chance curve is the skills\' one, the weight peaks at the target, the aim moves with the last sessions', () => {
	const r = DEFAULT_LEVEL_RULES;
	assert.equal(pOf(0.3, -0.2), chance(0.3, -0.2));
	const at = weightOf(0.72, 0.72, false, r);
	assert.equal(at, 1);
	assert.ok(weightOf(0.6, 0.72, false, r) < at && weightOf(0.85, 0.72, false, r) < at);
	assert.ok(weightOf(0.6, 0.72, false, r) > weightOf(0.5, 0.72, false, r), 'less the further away');
	assert.equal(weightOf(0.72, 0.72, true, r), r.fit_topic_boost, 'a favourite topic counts more');
	assert.equal(targetOf([0.5, 0.55], r), 0.8);
	assert.equal(targetOf([0.95, 0.92], r), 0.62);
	assert.equal(targetOf([0.5, 0.95], r), 0.72);
	assert.equal(targetOf([0.5], r), 0.72, 'one session says nothing yet');
	// weighted sampling: a heavier one comes first more often
	let first = 0;
	for (let i = 0; i < 2000; i++) if (sampleKey(4) < sampleKey(1)) first++;
	assert.ok(first > 1450 && first < 1750, `about 80%: ${first}`);
});

test('fit: a question\'s own difficulty moves fast at first, then slowly, never far from its level, trusted after 10 answers', () => {
	const r = DEFAULT_LEVEL_RULES;
	const home = bOfLevel(4);
	const fresh = nextB({ b: home, level: 4, uses: 0 }, home, true, r);
	const used = nextB({ b: home, level: 4, uses: 40 }, home, true, r);
	assert.ok(fresh < home, 'answered right by a learner of its level: easier');
	assert.ok(home - fresh > (home - used) * 4, 'a question with many answers moves much less');
	assert.ok(Math.abs(home - fresh - 0.15) < 1e-9, 'k0 x (1 - 0.5)');
	let b = home;
	for (let i = 0; i < 200; i++) b = nextB({ b, level: 4, uses: 0 }, 3, false, r);
	assert.ok(Math.abs(b - (home + r.fit_item_cap)) < 1e-9, 'kept within the cap');
	assert.equal(bForChoice({ b: 1.2, level: 4, uses: 9 }, r), home, 'too few answers: its level\'s');
	assert.equal(bForChoice({ b: 1.2, level: 4, uses: 10 }, r), 1.2);
});

test('fit: a skill the learner is strong at gets harder questions than one they are weak at; the aim is kept on each question', () => rolledBack(async (trx) => {
	const meanLevel = async (theta: number) => {
		const user = await learner(trx, 4);
		for (const family of await familiesOfLevel(trx, 4)) await trx('learner_skill').insert({ user_id: user, family, theta, n: 30 });
		const plan: any = await planSession(trx, user);
		const stages = plan.session.stages.filter((s: any) => s.key === 'focus' || s.key === 'mix');
		const ids = stages.flatMap((s: any) => s.items);
		for (const s of stages) for (const id of s.items) assert.ok(typeof s.p?.[id] === 'number', 'p kept for every question');
		const rows = await trx('learn_items').whereIn('id', ids).select('level');
		return rows.reduce((a: number, x: any) => a + x.level, 0) / rows.length;
	};
	const strong = await meanLevel(1.5);
	const weak = await meanLevel(-2);
	assert.ok(strong > weak + 0.8, `strong ${strong.toFixed(2)} vs weak ${weak.toFixed(2)}`);
	assert.ok(strong <= 5 && weak >= 2, 'within 2 under and 1 over the learner\'s level');

	await setRules(trx, { fit_on: 0 });
	const user = await learner(trx, 4);
	const plan: any = await planSession(trx, user);
	assert.ok(plan.session.stages.every((s: any) => !s.p), 'fit_on = 0: the old way, no aim kept');
}));

test('a first answer moves the question\'s own difficulty by the shrinking step, in the night job', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	const item = await trx('learn_items').where({ source: 'el_question', active: true }).whereNot('family', 'M2').where('uses', 0).first('id', 'source_id', 'b', 'level', 'family');
	await recordAnswers(trx, user, [{ item: { source: 'el_question', sourceId: item.source_id }, right: true }]);
	assert.equal(Number((await trx('learn_items').where('id', item.id).first('uses')).uses), 0, 'not at answer time');
	await trx('learn_answer_log').whereNull('processed_at').whereNot('item_id', item.id).update({ processed_at: trx.fn.now() });
	await processAnswerLog(trx);
	const after = await trx('learn_items').where('id', item.id).first('b', 'uses');
	assert.equal(after.uses, 1);
	const theta = bOfLevel(4);
	assert.ok(Math.abs(Number(after.b) - nextB({ b: Number(item.b), level: item.level, uses: 0 }, theta, true, DEFAULT_LEVEL_RULES)) < 1e-5);
}));

// ── Over HTTP (the running API) ─────────────────────────────────────────

const API = 'http://localhost:8055';
const tokenOf = (id: string) => {
	const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
	const now = Math.floor(Date.now() / 1000);
	const body = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ id, role: null, app_access: false, admin_access: false, iat: now, exp: now + 600, iss: 'directus' })}`;
	return `${body}.${createHmac('sha256', String(process.env.SECRET)).update(body).digest('base64url')}`;
};
const call = async (path: string, user: string | null, body?: object) => {
	const res = await fetch(`${API}/v1/${path}`, {
		method: body ? 'POST' : 'GET',
		headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${tokenOf(user)}` } : {}) },
		body: body ? JSON.stringify(body) : undefined,
	});
	return { status: res.status, json: (await res.json().catch(() => null)) as any };
};

test('review questions: listed when its difficulty moved a level or it was reported; Level, hide and "fine" take it off', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const item = await trx('learn_items').where({ source: 'el_question', active: true, state: 'practice' }).first('id', 'level', 'source_id');
	const mine = async (opts: any = {}) => (await reviewList(trx, { limit: 50, min: 10, ...opts })).items.find((x) => x.id === item.id);
	const set = () => trx('learn_items').where('id', item.id).update({ b: (item.level - 5) * 0.5 + 0.7, uses: 12, correct: 3, checked_uses: null });
	// first in the list whatever else is in the database
	await trx('level_issues').insert({ item_id: item.id, user_id: user, issue: 'other' });
	await set();
	assert.deepEqual((await mine())!.flags, ['hard', 'reported']);

	await reviewItem(trx, item.id, { ok: true });
	assert.equal(await mine(), undefined);
	assert.equal((await trx('level_issues').where({ item_id: item.id, status: 'new' })).length, 0);

	await reviewItem(trx, item.id, { hidden: true });
	assert.equal((await mine({ hidden: true }))!.hidden, true);
	await reviewItem(trx, item.id, { hidden: false });
	assert.equal((await trx('learn_items').where('id', item.id).first('state')).state, 'practice');

	// retired somewhere else: not listed here, and not brought back from here
	await trx('learn_items').where('id', item.id).update({ state: 'retired' });
	assert.equal(await mine({ hidden: true }), undefined);
	await reviewItem(trx, item.id, { hidden: false });
	assert.equal((await trx('learn_items').where('id', item.id).first('state')).state, 'retired');
	await trx('learn_items').where('id', item.id).update({ state: 'practice' });

	const level = item.level === 9 ? 8 : item.level + 1;
	await reviewItem(trx, item.id, { level });
	// the team's Level stays through the sync from the lesson
	await trx.raw('SELECT learn_index_sync()');
	const after = await trx('learn_items').where('id', item.id).first('level', 'b', 'uses', 'level_locked');
	assert.deepEqual([after.level, after.b, after.uses, after.level_locked], [level, (level - 5) * 0.5, 0, true]);
	await assert.rejects(reviewItem(trx, item.id, { level: 12 }), LevelError);
}));

test('review questions: one wrong answer picked more than the rest is flagged', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const plan: any = await planSession(trx, user);
	const page = await getSession(trx, user, plan.session.id, 'vi-VN');
	const q: any = page.stages.flatMap((s: any) => s.questions).find((x: any) => !x.typed && !x.word && x.options.length >= 2);
	const wrong = q.options.find((o: any) => o.id !== q.answer_id);
	const [week] = await trx('plan_weeks').where('user_id', user).select('id');
	for (let i = 0; i < 10; i++) {
		await trx('plan_sessions').insert({ week_id: week.id, user_id: user, n: 50 + i, minutes: 20, status: 'finished', stages: JSON.stringify([{ key: 'focus', items: [q.id], answers: { [q.id]: { option: wrong.id, right: false, listens: 1 } } }]) });
	}
	await trx('level_issues').insert({ item_id: q.id, user_id: user, issue: 'other' });
	const row = (await reviewList(trx, { limit: 50, min: 10 })).items.find((x) => x.id === q.id)!;
	assert.ok(row.flags.includes('wrong_pick'));
	assert.equal(row.wrong!.text, wrong.text);
	assert.ok(row.wrong!.count >= 10);
}));

test('skip: only a reported question; it leaves the stage unanswered, and its word is kept unless the answer is wrong', () => rolledBack(async (trx) => {
	const user = await learner(trx);
	const plan: any = await planSession(trx, user);
	const id = plan.session.id;
	const words: any[] = (await getSession(trx, user, id, 'vi-VN')).stages.find((s: any) => s.kind === 'words')!.questions;
	const [a, b] = words;
	const kept = async () => Number((await trx('user_words').where('user_id', user).count('* as n').first()).n);
	await assert.rejects(skipQuestion(trx, user, id, { question_id: a.id }), LevelError);

	await reportQuestion(trx, user, id, { question_id: a.id, issue: 'video_issue' });
	await skipQuestion(trx, user, id, { question_id: a.id });
	await skipQuestion(trx, user, id, { question_id: a.id });
	assert.equal(await kept(), 1);
	await reportQuestion(trx, user, id, { question_id: b.id, issue: 'wrong_answer' });
	await skipQuestion(trx, user, id, { question_id: b.id });
	assert.equal(await kept(), 1);

	const stored = (await trx('plan_sessions').where('id', id).first('stages')).stages.find((s: any) => s.key === 'words');
	assert.deepEqual(stored.skipped, [a.id, b.id]);
	assert.ok(!stored.items.includes(a.id) && !stored.items.includes(b.id));
	assert.equal(Object.keys(stored.answers || {}).length, 0);
}));

test('over HTTP: the routes ask for a learner, and old words come back with the right exercise', async () => {
	const user = randomUUID();
	await db('directus_users').insert({ id: user, email: `daily-http-${user}@test.local`, status: 'active' });
	try {
		await db('learner_profile').insert({ user_id: user, level: 4, minutes: 20 });
		assert.equal((await call('level/found', null, {})).status, 401);
		assert.equal((await call('daily-review?kinds=word', null)).status, 401);
		assert.equal((await call('level/found', user, { attempt_id: randomUUID(), question_id: randomUUID(), found: 2 })).status, 404);
		assert.equal((await call('level/found', user, { found: 2 })).status, 400);
		assert.equal((await call('level/il-labels', user, { attempt_id: randomUUID(), items: [] })).status, 404);

		// words taught in a session come back as review: asked straight away, no definition card first
		const occs = await pickWords(db, user, 4, [], 6, 'word');
		for (const o of occs) await keepWord(db, user, o);
		await db('review_cards').where({ user_id: user }).update({ due: db.raw(`now() - interval '1 hour'`) });
		const { status, json } = await call('daily-review?kinds=word&size=6&lang=vi-VN', user);
		assert.equal(status, 200);
		const items = json.data.items as any[];
		assert.ok(items.length >= 1 && items.every((i) => i.kind === 'word'), 'only words');
		assert.ok(items.every((i) => !i.learn), 'an old word is asked straight away');
		for (const i of items.filter((x) => x.prompt === 'meaning')) {
			assert.equal(i.mode, 'choose');
			assert.ok(i.options.length >= 3 && new Set(i.options).size === i.options.length, JSON.stringify(i.options));
			assert.ok(!JSON.stringify(i).match(/"(answer|correct)"\s*:/), 'the answer is not sent');
		}
	} finally {
		await db('directus_users').where('id', user).delete();
	}
});

// ── The focus of each session, and "I forget the last sentence" ─────────

test('each session works on the skill that is weakest that day', () => rolledBack(async (trx) => {
	const user = await learner(trx, 3);
	const set = (family: string, theta: number) => trx('learner_skill').insert({ user_id: user, family, theta, n: 20 }).onConflict(['user_id', 'family']).merge();
	for (const [f, t] of [['D1', 0.5], ['D3', 0.2], ['D6', 0.2], ['M1', -1.5]] as const) await set(f, t);
	const week = await planWeek(trx, user);
	assert.equal(week.focus, 'M1');
	const rules = await loadLevelRules(trx);
	assert.equal((await focusOf(trx, user, 3, rules, week)).focus, 'M1');
	await set('M1', 0.4);
	await set('D3', -1.5);
	const { focus, others } = await focusOf(trx, user, 3, rules, week);
	assert.equal(focus, 'D3', 'the week keeps M1, the session follows the learner');
	assert.ok(!others.includes('D3') && others.includes('M1'));
	const report: any = await mistakes(trx, user, 'vi-VN');
	assert.equal(report.skills[0].code, 'D3');
	assert.equal(report.skills[0].weakest, true);
	assert.ok(!report.skills.some((s: any) => s.code === 'M1'), 'the main idea has its own place');
}));

test('a stretch to keep in mind: whole sentences, about the length asked, something said after the answer', () => {
	const lines = Array.from({ length: 20 }, (_, i) => ({ start: i * 4000, end: i * 4000 + 3800 }));
	const cut = cutOf(lines, { start: 8000, end: 11800 }, 20)!;
	assert.equal(cut.start, 4000, 'one sentence before the answer');
	assert.ok(Math.abs(cut.end - cut.start - 20000) <= 2000 && cut.end >= 16800);
	assert.equal(cutOf(lines, { start: 76000, end: 79800 }, 20), null, 'the answer is the last thing said');
	assert.equal(stepAfter(0, 2, 3), 1);
	assert.equal(stepAfter(1, 1, 3), 1);
	assert.equal(stepAfter(1, 0, 3), 0);
	assert.equal(stepAfter(0, 0, 3), 0);
	assert.equal(stepAfter(HOLD_STEPS.length - 1, 3, 3), HOLD_STEPS.length - 1);
	assert.equal(foundStatus(3, 5), 'watch');
	assert.equal(foundStatus(4, 10), 'yes');
	assert.equal(speedStatus({ right: 8, n: 10 }, { right: 5, n: 10 }), 'yes');
});

test('answers lost in long audio bring short stretches, which grow and move no percent', () => rolledBack(async (trx) => {
	const user = await learner(trx, 4);
	assert.equal(await needsHold(trx, user, await loadLevelRules(trx)), false);
	for (const d of [0, 1]) await addCause(trx, user, 'lost', 'M1', d);
	const plan: any = await planSession(trx, user);
	const mix = plan.session.stages.find((s: any) => s.key === 'mix');
	const ids = Object.keys(mix.cut);
	assert.equal(ids.length, 3);
	assert.equal(mix.hold, 0);
	const page = await getSession(trx, user, plan.session.id, 'vi-VN');
	const asked = page.stages.flatMap((s: any) => s.questions).filter((q: any) => ids.includes(q.id));
	for (const q of asked) assert.ok(q.end - q.start <= 26000 && q.end - q.start >= 14000, `${q.end - q.start} ms`);
	const day: any = await today(trx, user, 'vi-VN');
	assert.equal(day.session.mistake.code, plan.session.stages.find((s: any) => s.key === 'focus').family);
	assert.deepEqual(day.session.stages.find((s: any) => s.kind === 'mixed').parts.find((x: any) => x.code === 'memory').count, 3);
	const before = await trx('learner_skill').where({ user_id: user, family: 'M3' }).first('n');
	for (const q of asked) await saveAnswer(trx, user, page.id, { question_id: q.id, option_id: q.answer_id, listens: 1 });
	assert.deepEqual(await trx('learner_skill').where({ user_id: user, family: 'M3' }).first('n'), before, 'no percent moved');
	await trx('plan_sessions').where('id', page.id).update({ status: 'finished', finished_at: trx.fn.now() });
	assert.equal(await holdStep(trx, user), 1, 'all right: 30 seconds next');
}));
