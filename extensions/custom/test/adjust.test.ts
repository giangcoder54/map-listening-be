import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';
import { adjustmentPlan, applyAdjustment, decidePass, scoreWithout } from '../src/lib/level/adjust';
import { kOf, loadLevelRules } from '../src/lib/level/ability';

const PNPM = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(PNPM).find((d) => d.startsWith('knex@'));
if (!knexDir) throw new Error('run this inside the API container');
const knex = createRequire(`${PNPM}/${knexDir}/node_modules/knex/package.json`)('knex');
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 2 } });
after(() => db.destroy());

test('scoreWithout drops one question and never counts trial ones', () => {
	const items = [{ id: 'a', family: 'F', question: { answer_id: '1' } }, { id: 'b', family: 'F', question: { answer_id: '1' } }, { id: 't', trial: true, family: 'F', question: { answer_id: '1' } }];
	const r = scoreWithout({ items }, { a: { option: '2' }, b: { option: '1' }, t: { option: '1' } }, 'a', { pass_total: 80, pass_skill: 70 });
	assert.deepEqual([r.pct, r.passed, r.skills.length], [100, true, 1]);
});

test('R8: a confirmed bad question gives back the score, the ability and the miss, once, and a new pass waits for staff', async () => {
	const trx = await db.transaction();
	try {
		const item = await trx('learn_items').where({ active: true }).whereNot('family', 'M2').whereNotNull('family').first('id', 'family');
		assert.ok(item, 'needs an indexed item');
		const rules = await loadLevelRules(trx);
		const user = async () => { const id = randomUUID(); await trx('directus_users').insert({ id, email: `r8-${id}@example.com`, status: 'active' }); await trx('learner_profile').insert({ user_id: id, level: 5 }); return id; };
		const [a, b] = [await user(), await user()];
		const others = Array.from({ length: 9 }, (_, i) => ({ id: randomUUID(), family: item.family, question: { answer_id: `o${i}` } }));
		const paper = { items: [{ id: item.id, family: item.family, question: { answer_id: 'x' } }, ...others], families: [item.family], pass_total: 95, pass_skill: 50 };
		const rightOthers = Object.fromEntries(others.map((o) => [o.id, { option: o.question.answer_id }]));
		const attempt = async (userId: string, target: string) => {
			const id = randomUUID();
			await trx('test_attempts').insert({ id, user_id: userId, kind: 'extra', level: 5, items: '[]', answers: JSON.stringify({ ...rightOthers, [item.id]: { option: target } }), result: JSON.stringify({ passed: false, pct: 90, level: 5, new_level: 5, gems: 0, skills: [{ family: item.family, pct: 90 }], next_focus: null }), percent: 90, passed: false, submitted_at: trx.fn.now() });
			await trx('test_attempt_papers').insert({ attempt_id: id, paper: JSON.stringify(paper) });
			return id;
		};
		const attemptA = await attempt(a, 'wrong');
		await attempt(b, 'x');
		await trx('learner_skill').insert({ user_id: a, family: item.family, theta: 0, n: 3 });
		await trx('learn_item_seen').insert({ user_id: a, item_id: item.id, passage_id: (await trx('learn_items').where('id', item.id).first('passage_id')).passage_id, last_right: false, counted_at: trx.fn.now(), in_test: true, owed: 2 });
		const issue = randomUUID();
		await trx('level_issues').insert({ id: issue, item_id: item.id, user_id: b, source: 'test_question', issue: 'wrong_answer', question: 'q', answer: 'a', video_id: '', start_ms: 0, status: 'new', delivery: JSON.stringify({ channel: 'test', answer_id: 'x' }) });

		const plan = await adjustmentPlan(trx, issue);
		assert.deepEqual([plan.tests.length, plan.tests[0]?.flips, plan.skills.length, plan.mistakes.length], [1, true, 1, 1]);
		assert.equal((await trx('test_attempts').where('id', attemptA).first('percent')).percent, 90, 'the plan changes nothing');

		const first = await applyAdjustment(trx, issue, null, 'câu sai đáp án');
		assert.deepEqual(first, { tests: 1, passWaiting: 1, skills: 1, mistakes: 1 });
		const row = await trx('test_attempts').where('id', attemptA).first('percent', 'passed', 'result');
		assert.equal(Number(row.percent), 100);
		assert.equal(row.passed, false, 'pass/fail waits for staff');
		const theta = Number((await trx('learner_skill').where({ user_id: a, family: item.family }).first('theta')).theta);
		assert.ok(Math.abs(theta - kOf(3, true, rules)) < 1e-6);
		assert.equal((await trx('learn_item_seen').where({ user_id: a, item_id: item.id }).first('owed')).owed, 0);

		const again = await applyAdjustment(trx, issue, null, null);
		assert.deepEqual(again, { tests: 0, passWaiting: 0, skills: 0, mistakes: 0 }, 'applying twice pays nobody twice');
		assert.equal(Number((await trx('learner_skill').where({ user_id: a, family: item.family }).first('theta')).theta), theta);

		const pending = await trx('result_adjustments').where({ issue_id: issue, scope: 'pass' }).first('id', 'status');
		assert.equal(pending.status, 'pending');
		await decidePass(trx, pending.id, true, null);
		assert.equal((await trx('test_attempts').where('id', attemptA).first('passed')).passed, true);
		assert.equal((await trx('learner_profile').where('user_id', a).first('level')).level, 6);
		await assert.rejects(() => decidePass(trx, pending.id, true, null), /NOT_PENDING/);
		assert.equal((await trx('learner_profile').where('user_id', b).first('level')).level, 5, 'the one who answered right is untouched');
	} finally {
		await trx.rollback();
	}
});
