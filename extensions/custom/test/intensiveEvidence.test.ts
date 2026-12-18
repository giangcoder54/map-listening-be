import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { bindIlVersion, type IlDeliveredContent } from '../src/lib/ilAttemptContent';
import { intensiveAnswers, intensiveEvidence } from '../src/lib/evidence';

test('Intensive evidence credits the passage the learner was given, not the passage as edited afterwards', async () => {
    assert.equal(process.env.DB_DATABASE, 'transcript_qa');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: { host: 'db', database: 'transcript_qa', user: 'transcript_qa', password: process.env.DB_PASSWORD } });
    const trx = await db.transaction();
    try {
        const user = randomUUID();
        const lesson = randomUUID();
        const video = randomUUID();
        const line = randomUUID();
        const sentence = randomUUID();
        const attempt = randomUUID();
        const legacy = randomUUID();
        await trx.raw('ALTER TABLE il_sentences ADD COLUMN IF NOT EXISTS wpm int, ADD COLUMN IF NOT EXISTS accent text');
        await trx.raw('ALTER TABLE il_lessons ADD COLUMN IF NOT EXISTS accent text, ADD COLUMN IF NOT EXISTS level9 int, ADD COLUMN IF NOT EXISTS level int');
        await trx.raw('CREATE TABLE IF NOT EXISTS diag_label_map (label text PRIMARY KEY, counted boolean, group_code text, family_code text)');
        await trx.raw('CREATE TABLE IF NOT EXISTS listening_skills (slug text PRIMARY KEY, diag_group text, diag_family text)');
        await trx('listening_skills').insert({ slug: 'linking', diag_group: 'DECODE', diag_family: 'D2' });
        const trap = { text: 'keys are', kind: 'linking', skill: 'linking' };
        await trx('source_videos').insert({ id: video, youtube_video_id: 'abcdefghijk' });
        await trx('il_lessons').insert({ id: lesson, source_video_id: video, status: 'published', start_ms: 1000, end_ms: 3000, is_premium: false, gist_prompt: 'q', gist_options: JSON.stringify(['a', 'b']), gist_answer: 0 });
        await trx('video_lines').insert({ id: line, source_video_id: video, kind: 'sentence', start_ms: 1000, end_ms: 3000, text: 'The keys are on the desk.' });
        await trx('il_sentences').insert({ id: sentence, lesson_id: lesson, line_id: line, n: 1, start_ms: 1000, end_ms: 3000, text: 'The keys are on the desk.', traps: JSON.stringify([trap]) });
        await trx('il_attempts').insert([{ id: attempt, user_id: user, lesson_id: lesson, seq: 1, gist_right: true }, { id: legacy, user_id: user, lesson_id: lesson, seq: 2, gist_right: true }]);
        const content: IlDeliveredContent = {
            video_id: 'abcdefghijk', start: 1000, end: 3000, burned_subs: false, lesson: { accent: 'us', level9: 3 },
            gist: { prompt: 'q', options: ['a', 'b'], answer: 0, explain: null, sentences: [] },
            sentences: [{ id: sentence, lesson_id: lesson, n: 1, text: 'The keys are on the desk.', start_ms: 1000, end_ms: 3000, part: 1, sub: null, traps: [trap], key_words: [], wpm: 150, accent: 'us' }],
        };
        await bindIlVersion(trx, attempt, content);
        await trx('il_results').insert([attempt, legacy].map((id) => ({ attempt_id: id, sentence_id: sentence, round: 1, typed: 'the keys are on the desk', words_total: 6, words_right: 6, listens: 1, labels: '[]' })));
        const before = await intensiveEvidence(trx, attempt, lesson);
        assert.deepEqual(before.map((e) => [e.group, e.family, e.value, e.wpm, e.accent, e.itemLevel]), [['DECODE', 'D2', 1, 150, 'us', 3]]);
        assert.equal((await intensiveAnswers(trx, attempt, lesson)).filter((a) => a.item.source === 'il_trap').length, 1);
        // The passage is edited after the attempt was given: new traps, another speed and accent, another level
        await trx('il_sentences').where('id', sentence).update({ traps: '[]', wpm: 220, accent: 'uk' });
        await trx('il_lessons').where('id', lesson).update({ accent: 'uk', level9: 8 });
        assert.deepEqual(await intensiveEvidence(trx, attempt, lesson), before);
        assert.equal((await intensiveAnswers(trx, attempt, lesson)).filter((a) => a.item.source === 'il_trap').length, 1);
        // An attempt given before versions existed reads the live passage, as before
        assert.deepEqual(await intensiveEvidence(trx, legacy, lesson), []);
    } finally {
        await trx.rollback();
        await db.destroy();
    }
});
