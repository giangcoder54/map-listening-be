/**
 * R8 (web repo docs/quy-tac-nghiep-vu.md): when staff confirm a question was wrong, the results it spoiled are adjusted.
 * Nothing here runs on its own: staff look at `adjustmentPlan` (changes nothing), then press apply.
 *  - a weekly test: the question is taken out of the paper and the score worked out again on the questions left. Only
 *    ever raised. A test that would now pass is NOT changed: it waits as a 'pass' row until staff approve it.
 *  - a skill: a first answer marked wrong gives the learner back what it took (about one full step of theta). The ability
 *    keeps no per-answer record, so this is near, not exact; it is written down with before and after.
 *  - a review: the miss of this question is taken out of "to fix". The learner's answer itself is never rewritten.
 * Every change is a row of result_adjustments, unique per (report, learner, kind, ref): applying again changes nothing.
 */
import { notify } from '../notify';
import { earnCoins } from '../gems/coins';
import { kOf, loadLevelRules, updateBar, type LevelRules } from './ability';
import { planWeek } from './planner';

type Db = any;

type Pinned = { id: string; trial?: boolean; family: string; question: { answer_id: string } };
type Paper = { items: Pinned[]; pass_total?: number; pass_skill?: number };
const parse = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v);

export type TestChange = { user_id: string; attempt_id: string; before: { pct: number; passed: boolean }; after: { pct: number; skills: { family: string; pct: number }[] }; flips: boolean };
export type SkillChange = { user_id: string; family: string; before: number; after: number };
export type Plan = {
	item: { id: string; family: string | null } | null;
	reason: string | null;
	tests: TestChange[];
	skills: SkillChange[];
	mistakes: { user_id: string }[];
	done: { applied: number; pending: number };
};

/** The paper's score with one question taken out. Trial questions never score. */
export function scoreWithout(paper: Paper, answers: Record<string, { option: string } | undefined>, itemId: string, rules: Pick<LevelRules, 'pass_total' | 'pass_skill'>) {
	const tally = new Map<string, { right: number; total: number }>();
	let right = 0;
	let total = 0;
	for (const item of paper.items) {
		if (item.trial || item.id === itemId) continue;
		const t = tally.get(item.family) ?? { right: 0, total: 0 };
		t.total++;
		total++;
		if (answers[item.id]?.option === item.question.answer_id) { t.right++; right++; }
		tally.set(item.family, t);
	}
	const skills = [...tally].map(([family, t]) => ({ family, pct: Math.round((t.right / t.total) * 100) }));
	const pct = total ? Math.round((right / total) * 100) : 0;
	const passed = pct >= (paper.pass_total ?? rules.pass_total) && skills.length > 0 && skills.every((s) => s.pct >= (paper.pass_skill ?? rules.pass_skill));
	return { pct, skills, passed };
}

async function loadIssue(db: Db, issueId: string) {
	return db('level_issues').where({ id: issueId }).first('id', 'item_id', 'delivery');
}

export async function adjustmentPlan(db: Db, issueId: string, until: Date = new Date()): Promise<Plan> {
	const empty = (reason: string): Plan => ({ item: null, reason, tests: [], skills: [], mistakes: [], done: { applied: 0, pending: 0 } });
	const issue = await loadIssue(db, issueId);
	if (!issue) return empty('Không có báo lỗi này');
	const doneRows = await db('result_adjustments').where('issue_id', issueId).select('status').count('* as n').groupBy('status');
	const done = { applied: 0, pending: 0 };
	for (const r of doneRows) { if (r.status === 'pending') done.pending += Number(r.n); else done.applied += Number(r.n); }
	const item = issue.item_id ? await db('learn_items').where('id', issue.item_id).first('id', 'family') : null;
	if (!item) return { ...empty('Câu này chưa có trong chỉ mục học, nên không có kết quả nào để điều chỉnh'), done };
	const rules = await loadLevelRules(db);
	const delivery = parse(issue.delivery) ?? {};
	const answerId: string = delivery.answer_id || '';

	const attempts = await db('test_attempts as a').join('test_attempt_papers as p', 'p.attempt_id', 'a.id')
		.whereNotNull('a.submitted_at').where('a.submitted_at', '<=', until)
		.whereRaw("p.paper->'items' @> ?::jsonb", [JSON.stringify([{ id: item.id }])])
		.select('a.id', 'a.user_id', 'a.answers', 'a.result', 'a.percent', 'a.passed', 'p.paper');
	const tests: TestChange[] = [];
	for (const a of attempts) {
		const paper: Paper = parse(a.paper);
		const pinned = paper.items.find((i) => i.id === item.id);
		if (!pinned || pinned.trial) continue;
		if (answerId && pinned.question.answer_id !== answerId) continue; // another version of the question than the one reported
		const answers = parse(a.answers) ?? {};
		if (answers[item.id]?.option === pinned.question.answer_id) continue; // answered right: nothing was lost
		const result = parse(a.result) ?? {};
		const now = scoreWithout(paper, answers, item.id, rules);
		const before = { pct: Number(a.percent ?? result.pct ?? 0), passed: !!a.passed };
		if (now.pct <= before.pct) continue; // never lowered
		tests.push({ user_id: a.user_id, attempt_id: a.id, before, after: { pct: now.pct, skills: now.skills }, flips: now.passed && !before.passed });
	}

	const seen = await db('learn_item_seen as s').join('learner_skill as k', function (this: any) { this.on('k.user_id', 's.user_id').andOn('k.family', db.raw('?', [item.family])); })
		.where({ 's.item_id': item.id, 's.last_right': false }).whereNotNull('s.counted_at').where('s.counted_at', '<=', until)
		.select('s.user_id', 's.in_test', 'k.theta', 'k.n');
	const skills: SkillChange[] = !item.family || item.family === 'M2' ? [] : seen.map((s: any) => ({
		user_id: s.user_id, family: item.family, before: Number(s.theta), after: Number(s.theta) + kOf(Number(s.n), !!s.in_test, rules),
	}));
	const mistakes = await db('learn_item_seen').where('item_id', item.id).where('owed', '>', 0).select('user_id');
	// what is already written for this report is not offered again
	const written = new Set((await db('result_adjustments').where('issue_id', issueId).select('user_id', 'scope', 'ref')).map((r: any) => `${r.user_id}|${r.scope}|${r.ref}`));
	return { item: { id: item.id, family: item.family }, reason: null, tests: tests.filter((t) => !written.has(`${t.user_id}|test|${t.attempt_id}`)),
		skills: skills.filter((x) => !written.has(`${x.user_id}|skill|${x.family}`)), mistakes: mistakes.filter((m: any) => !written.has(`${m.user_id}|mistake|${item.id}`)), done };
}

/** Apply the plan. Safe to call again: a change already written is skipped. */
export async function applyAdjustment(db: Db, issueId: string, staffId: string | null, note: string | null, until: Date = new Date()) {
	const counts = { tests: 0, passWaiting: 0, skills: 0, mistakes: 0 };
	await db.transaction(async (trx: Db) => {
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`adjust:${issueId}`]);
		const plan = await adjustmentPlan(trx, issueId, until);
		if (!plan.item) return;
		const log = async (userId: string, scope: string, ref: string, before: unknown, after: unknown, status = 'applied') => {
			const rows = await trx('result_adjustments').insert({ issue_id: issueId, item_id: plan.item!.id, user_id: userId, scope, ref, before: JSON.stringify(before), after: JSON.stringify(after), status, note, adjusted_by: staffId })
				.onConflict(['issue_id', 'user_id', 'scope', 'ref']).ignore().returning('id');
			return rows.length > 0;
		};
		for (const t of plan.tests) {
			if (!(await log(t.user_id, 'test', t.attempt_id, t.before, { pct: t.after.pct, skills: t.after.skills }))) continue;
			const row = await trx('test_attempts').where('id', t.attempt_id).forUpdate().first('result');
			const result = parse(row?.result) ?? {};
			await trx('test_attempts').where('id', t.attempt_id).update({ percent: t.after.pct, result: JSON.stringify({ ...result, pct: t.after.pct, skills: t.after.skills }) });
			counts.tests++;
			if (t.flips && (await log(t.user_id, 'pass', t.attempt_id, { passed: false }, { passed: true, pct: t.after.pct }, 'pending'))) counts.passWaiting++;
		}
		for (const s of plan.skills) {
			await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`ability:${s.user_id}`]);
			const row = await trx('learner_skill').where({ user_id: s.user_id, family: s.family }).forUpdate().first('theta', 'n');
			if (!row) continue;
			const after = Number(row.theta) + (s.after - s.before);
			if (!(await log(s.user_id, 'skill', s.family, { theta: Number(row.theta) }, { theta: after }))) continue;
			await trx('learner_skill').where({ user_id: s.user_id, family: s.family }).update({ theta: after });
			await updateBar(trx, s.user_id);
			counts.skills++;
		}
		for (const m of plan.mistakes) {
			if (!(await log(m.user_id, 'mistake', plan.item.id, { owed: 'open' }, { owed: 0 }))) continue;
			await trx('learn_item_seen').where({ user_id: m.user_id, item_id: plan.item.id }).update({ owed: 0 });
			counts.mistakes++;
		}
	});
	return counts;
}

/** Staff decide a 'pass' row: approve = the test counts as passed (level up and gems as if it had passed in the first place), reject = it stays as it is */
export async function decidePass(db: Db, adjustmentId: string, approve: boolean, staffId: string | null) {
	let levelUpFor: string | null = null;
	await db.transaction(async (trx: Db) => {
		const adj = await trx('result_adjustments').where('id', adjustmentId).forUpdate().first();
		if (!adj || adj.scope !== 'pass' || adj.status !== 'pending') throw new Error('NOT_PENDING');
		await trx('result_adjustments').where('id', adj.id).update({ status: approve ? 'approved' : 'rejected', adjusted_by: staffId, date_decided: trx.fn.now() });
		if (!approve) return;
		await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`test:${adj.user_id}`]);
		const a = await trx('test_attempts').where('id', adj.ref).forUpdate().first('id', 'kind', 'level', 'result', 'percent');
		if (!a) return;
		const rules = await loadLevelRules(trx);
		const result = parse(a.result) ?? {};
		const profile = await trx('learner_profile').where('user_id', adj.user_id).forUpdate().first('level');
		const up = a.level < 9 && profile?.level === a.level;
		let gems = Number(result.gems) || 0;
		if (up) {
			await trx('learner_profile').where('user_id', adj.user_id).update({ level: a.level + 1, level_at: trx.fn.now() });
			await notify(trx, adj.user_id, 'level_up', `level:${a.id}`, { level: a.level + 1 });
			await trx('level_history').insert({ user_id: adj.user_id, from_level: a.level, to_level: a.level + 1, reason: 'test', attempt_id: a.id });
			await updateBar(trx, adj.user_id, rules);
			gems += (await earnCoins(trx, adj.user_id, { reason: 'skill_test', amount: rules.gems_level_up, dedupe: `level:up:${a.level + 1}` })).added;
			levelUpFor = adj.user_id;
		}
		if (a.kind === 'weekly' && Number(a.percent) >= rules.gems_min_pct) gems += (await earnCoins(trx, adj.user_id, { reason: 'skill_test', amount: rules.gems_test, dedupe: `level:test:${a.id}` })).added;
		await trx('test_attempts').where('id', a.id).update({ passed: true, result: JSON.stringify({ ...result, passed: true, new_level: up ? a.level + 1 : a.level, gems, next_focus: null }) });
	});
	if (levelUpFor) await planWeek(db, levelUpFor, { force: true });
}
