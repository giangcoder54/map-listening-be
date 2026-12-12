import test from 'node:test'
import assert from 'node:assert/strict'
import { gapOf } from '../src/lib/diag/diagGap'

test('gapOf cuts the asked phrase out of its sentence', () => {
	assert.deepEqual(gapOf('Do you understand power?', 'understand power'), { before: 'Do you', after: '?' })
	assert.deepEqual(gapOf("Well, I guess it’s both.", "I guess it's both"), { before: 'Well,', after: '.' })
	assert.deepEqual(gapOf('A dog or a bird?', 'dog or a'), { before: 'A', after: 'bird?' })
	assert.equal(gapOf('Nothing here', 'absent words'), null)
})

import { typedRight } from '../src/lib/diag/diagTyped'
import { gradeItem } from '../src/lib/diag/diagScore'

test('typed answers: spelling slips pass, another real word does not, casual forms count', () => {
	assert.equal(typedRight(['understand power'], 'Understand Power.'), true)
	assert.equal(typedRight(['understand power'], 'understand pawer'), true)
	assert.equal(typedRight(['we want'], 'we won'), false)
	assert.equal(typedRight(["I'm gonna do that"], "I'm going to do that"), true)
	assert.equal(typedRight(['dog or a'], ''), false)
	assert.equal(typedRight(['dog or a'], 'dog a'), false)
})

test('a typed item grades from what was typed; a typed distractor names the rule it fell for', () => {
	const item = { id: 'i', part: 'decode', group: 'DECODE', family: 'D1', level: 1, level9: 5, weight: 1, mode: 'type' as const, target: 'we want',
		options: [{ id: 'a', is_right: true, text: 'we want' }, { id: 'b', is_right: false, text: 'we won', cause_group: 'DECODE', cause_family: 'D5' }] }
	assert.equal(gradeItem(item, { item_id: 'i', option_id: null, typed: 'We want' }).right, true)
	const wrong = gradeItem(item, { item_id: 'i', option_id: null, typed: 'we won', slow_typed: 'we want', asked_slow: true })
	assert.equal(wrong.right, false)
	assert.equal(wrong.final_right, true)
	assert.equal(wrong.evidence[0].family, 'D5')
	assert.equal(wrong.evidence[0].itemLevel, 5)
	assert.equal(gradeItem(item, { item_id: 'i', option_id: null, typed: 'blah' }).evidence[0].family, 'D1')
})

test("can't vs can is a miss; cant and can't are the same", () => {
	assert.equal(typedRight(["can't touch"], 'cant touch'), true)
	assert.equal(typedRight(["can't touch"], "Can't touch."), true)
	assert.equal(typedRight(["can't touch"], 'can touch'), false)
})
