/** A transcript corrected while a session is open: what the session takes from it and what it keeps (lib/level/levelSession.ts) */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getSession, withNewLines } from '../src/lib/level/levelSession';

const base = { id: 'x', family: 'V1', video_id: 'v', start: 0, end: 1000, prompt: '', options: [{ id: 'o0', text: 'a' }, { id: 'o1', text: 'b' }], answer_id: 'o1', explain: null };
const entry = (q: any, more: any = {}) => ({ question: { ...base, ...q }, indexed: false, ...more }) as any;

test('a word takes the new sentence, and keeps its options and answer, answered or not', () => {
	const old = entry({ word: 'institution', line: 'old' });
	const fresh = entry({ word: 'institution', line: 'new', answer_id: 'o0', options: [{ id: 'o0', text: 'c' }] });
	for (const answered of [false, true]) {
		const next = withNewLines(old, fresh, answered)!;
		assert.equal(next.question.line, 'new');
		assert.equal(next.question.answer_id, 'o1');
		assert.deepEqual(next.question.options, base.options);
	}
	assert.equal(withNewLines(old, entry({ word: 'institution', line: 'old' }), false), null);
	assert.equal(withNewLines(old, undefined, false), null);
});

test('typed: new words before the answer; after it the mark stands', () => {
	const typed = (answer: string, before = '') => entry({ options: [], answer_id: '', typed: { before, after: '', answer } });
	assert.equal(withNewLines(typed('a b'), typed('a you know b'), false)!.question.typed!.answer, 'a you know b');
	assert.equal(withNewLines(typed('a b'), typed('a you know b'), true), null);
	assert.equal(withNewLines(typed('a b', 'x'), typed('a b', 'y'), true)!.question.typed!.before, 'y');
});

/** Dev database, rolled back: an open session whose stored word sentence is put back to another text */
test('an open session shows the corrected sentence when its page loads', async (t) => {
	const modules = '/directus/node_modules/.pnpm';
	const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
	const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
	const trx = await db.transaction();
	try {
		const row = (await trx.raw(`
			SELECT s.id, s.user_id, e.key AS item, e.value->'question' AS q FROM plan_sessions s JOIN plan_session_content p ON p.session_id = s.id
			CROSS JOIN LATERAL jsonb_each(p.content->'entries') e
			WHERE s.status = 'active' AND s.start_state IS NOT NULL AND e.value->'question'->>'word' IS NOT NULL AND e.value->'question'->>'video_id' <> ''
			ORDER BY (e.value->'question'->>'word' = 'institution') DESC LIMIT 1`)).rows[0];
		if (!row) return t.skip('no open session with a word');
		const line = await trx('video_lines as l').join('source_videos as v', 'v.id', 'l.source_video_id').where({ 'v.youtube_video_id': row.q.video_id, 'l.start_ms': row.q.start, 'l.end_ms': row.q.end, 'l.kind': 'sentence' }).first('l.id', 'l.text');
		assert.ok(line);
		const shown = async () => (await getSession(trx, row.user_id, row.id, 'vi-VN')).stages;
		const word = (stages: any[]) => stages.flatMap((s) => s.questions).find((q: any) => q.id === row.item);
		console.log('stored:', row.q.line, '| as the session is now:', word(await shown()).line);
		await trx('plan_session_content').where('session_id', row.id).update({ content: trx.raw("jsonb_set(content, ARRAY['entries', ?, 'question', 'line']::text[], ?::jsonb)", [row.item, '"Old words."']) });
		await trx('video_lines').where('id', line.id).update({ date_updated: trx.fn.now() });
		const first = await shown();
		console.log('shown:', word(first).line, '|', word(first).line_tr);
		assert.equal(word(first).line, line.text);
		assert.deepEqual(word(first).options, row.q.options);
		assert.deepEqual(await shown(), first);
	} finally {
		await trx.rollback();
		await db.destroy();
	}
});
