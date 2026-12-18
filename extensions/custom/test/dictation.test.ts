/** The typing stage (src/lib/level/dictation.ts): steps, choice of sentences, grading. npm run test:dictation */
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseFrom, findWords, gradeWhole, mixOf, nextStep, stepOfLevel, type Place } from '../src/lib/level/dictation';
import { tokens } from '../src/lib/ilGrade';

const r = { dictation_up: 0.85, dictation_down: 0.5 };
test('step: the level decides first, the last stage moves it by one at most', () => {
	assert.deepEqual([1, 3, 4, 5, 6, 7, 9].map(stepOfLevel), [0, 0, 1, 2, 3, 4, 5]);
	assert.equal(nextStep(4, null, null, r), 1);
	assert.equal(nextStep(4, 1, 0.9, r), 2);
	assert.equal(nextStep(4, 2, 0.95, r), 2, 'never more than one over the level');
	assert.equal(nextStep(4, 1, 0.3, r), 0);
	assert.equal(nextStep(4, 1, 0.7, r), 1);
	assert.equal(nextStep(9, 5, 1, r), 5);
	assert.equal(nextStep(8, 1, 0.7, r), 4, 'a new level brings its own step');
});
test('mix of a four-question stage', () => {
	const m = [0, 1, 2, 3, 4, 5].map((s) => Object.values(mixOf(s, 4)));
	assert.deepEqual(m, [[4, 0, 0], [2, 2, 0], [1, 3, 0], [0, 4, 0], [0, 2, 1], [0, 0, 2]]);
});
const place = (n: number, x: Partial<Place> = {}): Place => ({ id: `s${n}`, n, start: n * 1000, end: n * 1000 + 900, alone: true, run: 0, items: [{ id: `i${n}`, score: 1 }, { id: `j${n}`, score: 0.5 }], ...x });
test('one sentence is asked once, gaps come first, a run takes its sentences', () => {
	for (let k = 0; k < 50; k++) {
		const got = chooseFrom([1, 2, 3, 4, 5, 6].map((n) => place(n)), mixOf(1, 4))!;
		assert.equal(new Set(got.map((c) => c.start)).size, 4);
		assert.deepEqual([...got].map((c) => c.start), got.map((c) => c.start).sort((a, b) => a - b));
		assert.equal(got.filter((c) => c.whole).length, 2);
		const runs = chooseFrom([place(1, { run: 2 }), place(2), place(3), place(4)], mixOf(4, 4))!;
		assert.deepEqual(runs.map((c) => c.whole!.sentences), [['s1', 's2'], ['s3'], ['s4']]);
		assert.deepEqual(runs[0]!.whole!.items, ['i1', 'j1', 'i2', 'j2']);
	}
	assert.equal(chooseFrom([place(1), place(2, { alone: false }), place(3, { alone: false })], mixOf(3, 4)), null);
});
test('grading: each trap on its own, a small word outside them moves nothing', () => {
	const answer = "I kind of knew we'd have to leave early.";
	const all = tokens(answer);
	const at = (id: string, p: string) => { const from = findWords(all, tokens(p)); return { id, from, to: from + tokens(p).length }; };
	const spots = [at('kind', 'kind of'), at('have', 'have to')];
	const g = gradeWhole(answer, "I kind knew we'd have to leave early", spots);
	assert.deepEqual(g.spots.map((s) => [s.id, s.right]), [['kind', false], ['have', true]]);
	assert.equal(g.right, true);
	assert.ok(g.share > 0.85 && g.share < 1);
	assert.equal(gradeWhole(answer, '', spots).share, 0);
	assert.ok(gradeWhole(answer, '', spots).spots.every((s) => !s.right));
});
