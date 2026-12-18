import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeItem, gradeTest, updateGroups, climb, contexts, counts, DEFAULT_RULES as R, type Item, type Evidence } from '../src/lib/diag/diagScore';

const item = (id: string, part: string, group: string | null, family: string | null, level = 1): Item => ({
	id, part, group, family, level, weight: level === 2 ? 1.5 : 1,
	options: [{ id: id + 'r', is_right: true }, { id: id + 'w', is_right: false, cause_group: 'DECODE', cause_family: 'D2' }, { id: id + 'x', is_right: false }],
});
const form = { code: 'A', level_bands: [{ min: 85, level: 7 }, { min: 60, level: 6 }, { min: 35, level: 4 }, { min: 0, level: 3 }] };

test('right first time is one place for its family', () => {
	const g = gradeItem(item('a', 'decode', 'DECODE', 'D1'), { item_id: 'a', option_id: 'ar' });
	assert.equal(g.right, true);
	assert.deepEqual(g.evidence.map((e) => [e.group, e.family, e.value]), [['DECODE', 'D1', 1]]);
});
test('wrong option names the family it fell for; unknown words make it VOCAB', () => {
	const w = gradeItem(item('a', 'decode', 'DECODE', 'D1'), { item_id: 'a', option_id: 'aw' });
	assert.deepEqual(w.evidence.map((e) => [e.group, e.family, e.value]), [['DECODE', 'D2', 0]]);
	const v = gradeItem(item('a', 'decode', 'DECODE', 'D1'), { item_id: 'a', option_id: 'ax', unknown_words: ['cross off'] });
	assert.deepEqual(v.evidence.map((e) => [e.group, e.family]), [['VOCAB', 'V2']]);
});
test('anchors never give evidence; two anchors wrong stops early at level 1', () => {
	const items = [item('1', 'anchor', null, null), item('2', 'anchor', null, null), item('3', 'decode', 'DECODE', 'D1')];
	const r = gradeTest(form, items, [], [{ item_id: '1', option_id: '1x' }, { item_id: '2', option_id: null }, { item_id: '3', option_id: '3r' }], [], {}, R);
	assert.equal(r.stopped_early, true); assert.equal(r.level, 1); assert.equal(r.track, 'foundation'); assert.equal(r.primary, null);
});
test('a slow retry that is right saves the anchor from the early stop', () => {
	const items = [item('1', 'anchor', null, null), item('2', 'anchor', null, null)];
	const r = gradeTest(form, items, [], [{ item_id: '1', option_id: '1x', slow_option_id: '1r' }, { item_id: '2', option_id: '2x', slow_option_id: '2r' }], [], {}, R);
	assert.equal(r.stopped_early, false);
});
test('weak DECODE with the most misses in one family is the main error', () => {
	const items = ['a', 'b', 'c', 'd', 'e'].map((k, i) => item(k, 'decode', 'DECODE', i < 3 ? 'D2' : 'D1'));
	const ans = items.map((i, n) => ({ item_id: i.id, option_id: n < 4 ? i.id + 'x' : i.id + 'r' }));
	const r = gradeTest(form, items, [], ans, [], { VOCAB: 1, DECODE: 2, MEANING: 3 }, R);
	assert.equal(r.groups.DECODE!.status, 'weak');
	assert.equal(r.primary!.group, 'DECODE');
	assert.equal(r.primary!.family, 'D2'); // D2 has 3 misses, D1 has 1
});
test('passage: wrong then read-and-right is M1 (heard badly); read-and-wrong is M2, outside MEANING', () => {
	const qs = [{ id: 'q1', half: 1 as const, right_index: 0 }, { id: 'q2', half: 2 as const, right_index: 0 }];
	const r = gradeTest(form, [], qs, [], [{ question_id: 'q1', choice: 1, read_choice: 0 }, { question_id: 'q2', choice: 2, read_choice: 1 }], {}, R);
	assert.equal(r.groups.M1!.n, 1); assert.equal(r.groups.M2!.n, 1); assert.equal(r.groups.MEANING!.n, 1);
});
test('off-level places: far below counts only wrong, far above only right', () => {
	const e = (lv: number, v: 0 | 1): Evidence => ({ group: 'DECODE', family: 'D1', value: v, itemLevel: lv });
	assert.equal(counts(e(2, 1), 6), false); assert.equal(counts(e(2, 0), 6), true);
	assert.equal(counts(e(9, 0), 6), false); assert.equal(counts(e(9, 1), 6), true); assert.equal(counts(e(6, 0), 6), true);
});
test('a tier only goes up after enough places from enough lessons, but drops at once', () => {
	const ev = (v: 0 | 1): Evidence[] => Array.from({ length: 10 }, () => ({ group: 'DECODE', family: null, value: v }));
	let g = updateGroups({}, ev(0), 'l1', R, null);
	assert.equal(g.DECODE!.tier, 'weak');
	g = updateGroups(g, ev(1), 'l2', R, null); g = updateGroups(g, ev(1), 'l3', R, null);
	assert.notEqual(g.DECODE!.tier, 'strong'); // 3rd lesson not yet: window still mixed
	g = updateGroups(g, ev(1), 'l4', R, null);
	assert.equal(g.DECODE!.tier, 'strong');
	g = updateGroups(g, ev(0), 'l5', R, null);
	assert.notEqual(g.DECODE!.tier, 'strong');
});
test('contexts: fast and accent need a gap of 15 points over enough places', () => {
	const rows = [
		...Array.from({ length: 10 }, () => ({ value: 1, wpm: 120, accent: 'us' })),
		...Array.from({ length: 10 }, (_, i) => ({ value: i < 4 ? 1 : 0, wpm: 200, accent: 'uk' })),
	];
	const c = contexts(rows, R);
	assert.equal(c.FAST.status, 'weak'); assert.equal(c.ACCENT.status, 'weak');
	assert.equal(contexts(rows.slice(0, 12), R).FAST.status, 'unknown');
});
test('level climbs after 30 places above it, from 5 lessons, 80% right', () => {
	let c: any; let up = false;
	for (let l = 0; l < 6; l++) {
		const r = climb(c, Array.from({ length: 5 }, () => ({ group: 'DECODE', family: null, value: 1 as const, itemLevel: 6 })), 'l' + l, 5, R);
		c = r.climb; up = r.up;
	}
	assert.equal(up, true);
});

test('a weak family names the main error even when its root is only "attention"', () => {
	const items = [item('a', 'decode', 'DECODE', 'D1'), item('b', 'decode', 'DECODE', 'D1'), item('c', 'decode', 'DECODE', 'D1'),
		...['d', 'e', 'f', 'g', 'h', 'i', 'j'].map((k) => item(k, 'decode', 'DECODE', 'D2'))];
	const ans = items.map((i, n) => ({ item_id: i.id, option_id: n < 3 ? i.id + 'x' : i.id + 'r' }));
	const r = gradeTest(form, items, [], ans, [], { VOCAB: 1, DECODE: 2, MEANING: 3 }, R);
	assert.equal(r.groups.DECODE!.status, 'attention');
	assert.equal(r.primary!.group, 'DECODE');
});
test('updateGroups drops FAST/ACCENT context objects instead of crashing', () => {
	const g: any = { FAST: { status: 'ok', pct: 50 }, DECODE: { last: [1], n: 1, refs: [], tier: 'unknown' } };
	assert.doesNotThrow(() => updateGroups(g, [{ group: 'DECODE', family: null, value: 1 }], 'r', R, null));
});
test('a whole sentence: the skill is read from its phrase, the percent from the share of its words', () => {
	const i: Item = { ...item('a', 'decode', 'DECODE', 'D1', 2), mode: 'full', target: 'kind of', sentence: "I kind of knew we'd have to leave early." };
	const all = gradeItem(i, { item_id: 'a', option_id: null, typed: "i kind of knew wed have to leave early" });
	assert.deepEqual([all.right, all.share, all.evidence[0]!.value], [true, 1, 1]);
	const missed = gradeItem(i, { item_id: 'a', option_id: null, typed: "i knew we'd have to leave early", slow_typed: "i kind of knew" });
	assert.deepEqual([missed.right, missed.final_right, missed.evidence[0]!.family, missed.evidence[0]!.value], [false, true, 'D1', 0]);
	assert.ok(missed.share > 0.7 && missed.share < 0.8);
	const r = gradeTest(form, [i], [], [{ item_id: 'a', option_id: null, typed: "i knew we'd have to leave early" }], [], {}, R);
	assert.ok(r.percent > 70 && r.percent < 85);
	assert.equal(gradeItem(i, { item_id: 'a', option_id: null, typed: '' }).share, 0);
});
