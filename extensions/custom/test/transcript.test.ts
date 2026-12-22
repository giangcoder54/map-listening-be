import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { registerAdminLinesRoutes } from '../src/v1/adminLinesRoutes';
import { registerAdminIntensiveRoutes } from '../src/v1/adminIntensiveRoutes';
import { linesOf, putSub, saveLine, subsOfLines } from '../src/lib/lines';

test('shared edits preserve IDs, guard stale editors and approve only the chosen language', async () => {
    assert.equal(process.env.DB_HOST, 'db');
    assert.equal(process.env.DB_DATABASE, 'transcript_qa');
    const modules = '/directus/node_modules/.pnpm';
    const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@3.1.0_'));
    assert.ok(knexDir);
    const knex = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex');
    const db = knex({ client: 'pg', connection: {
        host: 'db', database: 'transcript_qa', user: 'transcript_qa',
        password: process.env.DB_PASSWORD,
    } });
    const video = randomUUID();
    const id = randomUUID();
    const lesson = randomUUID();
    const sentence = randomUUID();
    const previousExtensive = randomUUID();
    const nextExtensive = randomUUID();
    const adjacentExtensive = randomUUID();
    const linkedQuestion = randomUUID();
    const asrVideo = randomUUID();
    const asrLesson = randomUUID();
    const expected = { text: 'The keys are on the desk.', start_ms: 1000, end_ms: 3000 };
    try {
        const legacyCue = { text: 'A cue from the original transcript.', start: 3100, end: 4000 };
        await db('source_videos').insert({ id: video, transcript: JSON.stringify([legacyCue]) });
        // The import alone is not shown to anybody
        assert.deepEqual(await linesOf(db, video, 3000, 5000), []);
        await db('video_lines').insert({ id, source_video_id: video, kind: 'sentence', ...expected });
        await db('il_lessons').insert({ id: lesson, title: 'QA Intensive', status: 'draft' });
        await db('il_sentences').insert({ id: sentence, lesson_id: lesson, line_id: id, n: 1 });
        await putSub(db, id, 'vi-VN', 'Chìa khóa ở trên bàn.');
        await putSub(db, id, 'ja-JP', '鍵は机の上です。');
        assert.deepEqual(await linesOf(db, video, 3000, 5000), []);
        assert.equal((await subsOfLines(db, [id], 'fr-FR')).size, 0);
        await db('el_lessons').insert([
            { id: previousExtensive, source_video_id: video, start_ms: 500, end_ms: 1500, title: 'Previous', status: 'draft' },
            { id: nextExtensive, source_video_id: video, start_ms: 4000, end_ms: 4700, title: 'Next', status: 'draft' },
            { id: adjacentExtensive, source_video_id: video, start_ms: 4900, end_ms: 5500, title: 'Adjacent', status: 'draft' },
        ]);
        await db('el_questions').insert({ id: linkedQuestion, lesson_id: adjacentExtensive });
        await db('question_lines').insert({ line_id: id, source_id: linkedQuestion, source: 'el_question' });
        const handlers = new Map<string, (req: any, res: any) => Promise<void>>();
        const router = {
            put: (path: string, handler: (req: any, res: any) => Promise<void>) => handlers.set(path, handler),
            post: (path: string, handler: (req: any, res: any) => Promise<void>) => handlers.set(path, handler),
            get() {}, delete() {},
        };
        const context = { database: db, logger: console };
        registerAdminLinesRoutes(router, context);
        registerAdminIntensiveRoutes(router, context);
        const request = async (path: string, params: Record<string, string>, body: object, admin = true) => {
            let status = 200;
            let payload: any;
            const res = { status(code: number) { status = code; return res; }, json(data: unknown) { payload = data; } };
            await handlers.get(path)!({ params, body, accountability: { user: 'qa', admin, role: '6f1c2b3a-9d4e-4c5b-8a7f-3e2d1c0b9a01' } }, res);
            return { status, payload };
        };
        const put = async (path: string, params: Record<string, string>, body: object) => (await request(path, params, body)).status;
        const impactPath = '/admin/lines/:id/impact';
        const impact = await request(impactPath, { id }, { expected, start_ms: 4100, end_ms: 4900 });
        assert.equal(impact.status, 200);
        assert.deepEqual(impact.payload.data.used_in.filter((use: any) => use.kind === 'extensive').map((use: any) => use.id).sort(),
            [previousExtensive, nextExtensive, adjacentExtensive].sort());
        assert.equal(impact.payload.data.used_in.some((use: any) => use.id === lesson), true);
        assert.equal((await linesOf(db, video))[0]?.start, expected.start_ms);
        assert.equal((await request(impactPath, { id }, { expected, end_ms: 1010 })).status, 422);
        assert.equal((await request(impactPath, { id }, { expected: { ...expected, text: 'Old editor' }, end_ms: 4500 })).status, 409);
        const transcriptPath = '/admin/lines/:id';
        const intensivePath = '/admin/intensive/:id/sentences/:sid';
        const editTranscript = (snapshot: typeof expected) => put(transcriptPath, { id }, {
            text: 'The keys are on the table.', end_ms: 3200, expected: snapshot,
            subtitle: { lang: 'vi-VN', text: 'Chìa khóa ở trên bàn.', expected_text: 'Chìa khóa ở trên bàn.' },
        });
        const edits = await Promise.all([
            editTranscript(expected),
            put(intensivePath, { id: lesson, sid: sentence }, { start_ms: 1100, expected }),
        ]);
        assert.deepEqual(edits.toSorted(), [200, 409]);
        const current = await db('video_lines').where({ id }).first('text', 'start_ms', 'end_ms');
        if (current.text === expected.text) assert.equal(await editTranscript(current), 200);
        const [line] = await linesOf(db, video);
        assert.equal(line.id, id);
        assert.equal(line.end, 3200);
        assert.equal((await db('il_sentences_v').where({ id: sentence }).first()).end_ms, 3200);
        assert.equal((await subsOfLines(db, [id], 'vi-VN')).get(id)?.text, 'Chìa khóa ở trên bàn.');
        assert.equal((await subsOfLines(db, [id], 'ja-JP')).size, 0);
        assert.equal((await subsOfLines(db, [id], 'ja-JP', { stale: true })).get(id)?.stale, true);
        await assert.rejects(
            saveLine(db, id, { end_ms: 3500 }, {
                subtitle: { lang: 'vi-VN', text: 'Bản cũ', expectedText: 'Khác với dữ liệu hiện tại' },
            }),
            { status: 409 },
        );
        assert.equal((await linesOf(db, video))[0]?.end, 3200);
        const latest = await db('video_lines').where({ id }).first('text', 'start_ms', 'end_ms');
        const invalidSubtitle = await put(intensivePath, { id: lesson, sid: sentence }, {
            part: 2, end_ms: 3500, expected: latest, sub: 'Bản sửa', expected_sub: 'Một phiên bản khác',
        });
        assert.equal(invalidSubtitle, 409);
        assert.equal((await db('il_sentences').where({ id: sentence }).first()).part, 1);
        assert.equal((await linesOf(db, video))[0]?.end, 3200);
        const confirmVietnamese = await put(intensivePath, { id: lesson, sid: sentence }, {
            text: 'The keys are on the table!', expected: latest,
            sub: 'Chìa khóa ở trên bàn.', expected_sub: 'Chìa khóa ở trên bàn.', confirm_sub: true,
        });
        assert.equal(confirmVietnamese, 200);
        assert.equal((await subsOfLines(db, [id], 'vi-VN')).size, 1);
        assert.equal((await subsOfLines(db, [id], 'ja-JP')).size, 0);
        const asrLine = randomUUID();
        await db('source_videos').insert({ id: asrVideo });
        await db('el_lessons').insert({ id: asrLesson, source_video_id: asrVideo, title: 'ASR lesson', status: 'hidden', start_ms: 8000, end_ms: 9500 });
        await db('video_lines').insert({ id: asrLine, source_video_id: asrVideo, kind: 'sentence', origin: 'asr', start_ms: 8100, end_ms: 9000, text: 'Existing ASR.' });
        await db('il_lessons').where({ id: lesson }).update({ status: 'published' });
        await db('source_videos').where({ id: asrVideo }).update({ transcript: JSON.stringify([{ text: 'Incoming ASR.', start: 8100, end: 9000 }]) });
        assert.equal((await db('video_lines').where({ id: asrLine }).first()).text, 'Existing ASR.');
        assert.ok(await db('video_lines_outdated').where({ source_video_id: asrVideo }).first());
        await assert.rejects(db('video_lines').where({ id }).update({ text: 'Direct import cannot publish.' }),
            { constraint: 'published_transcript_review' });
        await assert.rejects(db('video_lines').where({ id }).delete(), { constraint: 'published_transcript_review' });
        const queued = await request(intensivePath, { id: lesson, sid: sentence }, { end_ms: 4000, part: 2 });
        assert.equal(queued.status, 200);
        assert.ok(queued.payload.data.pending_review);
        assert.equal((await linesOf(db, video))[0]?.end, 3200);
        assert.equal((await db('il_sentences').where({ id: sentence }).first()).part, 1);
        const resolvePath = '/admin/line-reviews/:id/resolve';
        const review = { id: queued.payload.data.pending_review };
        assert.equal((await request(resolvePath, review, { decision: 'published' }, false)).status, 403);
        await db('il_lessons').where({ id: lesson }).update({ status: 'hidden' });
        assert.equal((await request(resolvePath, review, { decision: 'published' })).status, 409);
        await db('il_lessons').where({ id: lesson }).update({ status: 'published' });
        assert.equal((await request(resolvePath, review, { decision: 'published' })).status, 200);
        assert.equal((await linesOf(db, video))[0]?.end, 4000);
        assert.equal((await db('il_sentences').where({ id: sentence }).first()).part, 2);

    } finally {
        await db('transcript_line_reviews').where('line_id', id).delete();
        await db('question_lines').where({ line_id: id }).delete();
        await db('el_questions').where({ id: linkedQuestion }).delete();
        await db('el_lessons').whereIn('source_video_id', [video, asrVideo]).delete();
        await db('il_sentences').where({ id: sentence }).delete();
        await db('il_lessons').where({ id: lesson }).delete();
        await db('video_line_translations').where({ line_id: id }).delete();
        await db('video_lines').whereIn('source_video_id', [video, asrVideo]).delete();
        await db('video_lines_outdated').whereIn('source_video_id', [video, asrVideo]).delete();
        await db('source_videos').whereIn('id', [video, asrVideo]).delete();
        await db.destroy();
    }
});
