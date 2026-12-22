import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after } from 'node:test';

/** A clip's caption lines follow its words and its place in the video (clip_lines_sync). On the local database, all rolled back. */
const modules = '/directus/node_modules/.pnpm';
const knexDir = readdirSync(modules).find((name) => name.startsWith('knex@'));
const db = createRequire(import.meta.url)(modules + '/' + knexDir + '/node_modules/knex')({ client: 'pg', connection: process.env.DB_CONNECTION_STRING });
after(() => db.destroy());

const ROLLBACK = new Error('rollback');
const A = 'We say it here.', B = 'And then this.';
const cuesAt = (at: number) => [{ start_ms: at * 1000, text: A }, { start_ms: at * 1000 + 2000, text: B }];
const lines = (trx: any, clip: string) => trx('listening_clip_lines as l').join('video_lines as v', 'v.id', 'l.line_id').where('l.clip_id', clip).orderBy('l.sort').select('v.id', 'v.start_ms', 'v.text');
/** A video with one clip at 10 s, its first line translated */
const withClip = async (fn: (trx: any, video: string, clip: string, before: any[]) => Promise<void>, cues: any = cuesAt(10)) => {
	try {
		await db.transaction(async (trx: any) => {
			const video = randomUUID(), clip = randomUUID();
			await trx('source_videos').insert({ id: video, status: 'published', youtube_video_id: 'qaClipLines', title: '[TEST]' });
			await trx('listening_clips').insert({ id: clip, source_video_id: video, status: 'archived', start_ms: 10000, end_ms: 14000, transcript: cues ? `${A} ${B}` : A, cues: cues && JSON.stringify(cues) });
			const before = await lines(trx, clip);
			await trx.raw(`SELECT line_sub_put(?::uuid, 'vi-VN', 'Bản dịch thử.')`, [before[0].id]);
			await fn(trx, video, clip, before);
			throw ROLLBACK;
		});
	} catch (e) { if (e !== ROLLBACK) throw e; }
};
const move = (trx: any, clip: string, at: number) => trx('listening_clips').where('id', clip).update({ start_ms: at * 1000, end_ms: at * 1000 + 4000, cues: JSON.stringify(cuesAt(at)) });
const subOf = async (trx: any, line: string) => (await trx('video_line_translations').where({ line_id: line, languages_code: 'vi-VN' }).first('text'))?.text;

test('moved far, same words: its lines are at the new place, with the translation', () => withClip(async (trx, _video, clip, before) => {
	await move(trx, clip, 60);
	const now = await lines(trx, clip);
	assert.deepEqual(now.map((l: any) => [l.start_ms, l.text]), [[60000, A], [62000, B]]);
	assert.ok(now.every((l: any) => !before.some((b) => b.id === l.id)));
	assert.equal(await subOf(trx, now[0].id), 'Bản dịch thử.');
	assert.equal((await trx('video_lines').where('id', before[0].id).first('start_ms')).start_ms, 10000, 'the old line may belong to other clips: it is not moved');
}));

test('moved to where the video already has that line: that line, with its own translation', () => withClip(async (trx, video, clip) => {
	const [there] = await trx('video_lines').insert({ source_video_id: video, kind: 'caption', start_ms: 60500, end_ms: 62000, text: A, origin: 'edit' }).returning('id');
	await trx.raw(`SELECT line_sub_put(?::uuid, 'vi-VN', 'Nghĩa ở chỗ này.')`, [there.id]);
	await move(trx, clip, 60);
	const [first] = await lines(trx, clip);
	assert.equal(first.id, there.id);
	assert.equal(await subOf(trx, first.id), 'Nghĩa ở chỗ này.');
}));

test('nudged by a second: the same lines', () => withClip(async (trx, _video, clip, before) => {
	await move(trx, clip, 11);
	assert.deepEqual((await lines(trx, clip)).map((l: any) => l.id), before.map((l) => l.id));
}));

test('a clip without cues follows its start time', () => withClip(async (trx, _video, clip) => {
	await trx('listening_clips').where('id', clip).update({ start_ms: 90000, end_ms: 93000 });
	assert.deepEqual((await lines(trx, clip)).map((l: any) => l.start_ms), [90000]);
}, null));

test('one cue moved far, the rest left: only that line changes', () => withClip(async (trx, _video, clip, before) => {
	await trx('listening_clips').where('id', clip).update({ end_ms: 24000, cues: JSON.stringify([{ start_ms: 10000, text: A }, { start_ms: 20000, text: B }]) });
	const now = await lines(trx, clip);
	assert.equal(now[0].id, before[0].id);
	assert.equal(now[1].start_ms, 20000);
}));

test('subtitle lines timed in seconds are refused', () => withClip(async (trx, _video, clip) => {
	await assert.rejects(trx('listening_clips').where('id', clip).update({ cues: JSON.stringify([{ start: 10, text: A }, { start: 12, text: B }]) }), /start_ms/);
}));

const ends = async (trx: any, clip: string) => (await trx('listening_clip_lines as l').join('video_lines as v', 'v.id', 'l.line_id').where('l.clip_id', clip).orderBy('l.sort').select('v.end_ms')).map((l: any) => l.end_ms);

test('only the end moves: the last line ends with the clip, the line and its translation stay', () => withClip(async (trx, _video, clip, before) => {
	for (const end of [13000, 15500]) {
		await trx('listening_clips').where('id', clip).update({ end_ms: end });
		assert.deepEqual(await ends(trx, clip), [12000, end]);
	}
	assert.deepEqual((await lines(trx, clip)).map((l: any) => l.id), before.map((l) => l.id));
	assert.equal(await subOf(trx, before[0].id), 'Bản dịch thử.');
}));

test('only the end moves, no cues: its one line follows', () => withClip(async (trx, _video, clip) => {
	await trx('listening_clips').where('id', clip).update({ end_ms: 12500 });
	assert.deepEqual(await ends(trx, clip), [12500]);
}, null));

test('only the end moves: a line another clip uses keeps its times', () => withClip(async (trx, video, clip) => {
	await trx('listening_clips').insert({ id: randomUUID(), source_video_id: video, status: 'archived', start_ms: 10000, end_ms: 14000, transcript: `${A} ${B}`, cues: JSON.stringify(cuesAt(10)) });
	await trx('listening_clips').where('id', clip).update({ end_ms: 13000 });
	assert.deepEqual(await ends(trx, clip), [12000, 14000]);
}));

test('an end before the last subtitle line starts is refused', () => withClip(async (trx, _video, clip) => {
	await assert.rejects(trx('listening_clips').where('id', clip).update({ end_ms: 12000 }), /clip_cues_in_clip|kết thúc trước/);
}));

test('a transcript imported again, cut another way: no line is said twice', () => withClip(async (trx, video) => {
	const line = (start_ms: number, end_ms: number, text: string) => ({ source_video_id: video, kind: 'sentence', start_ms, end_ms, text, origin: 'asr', src_start_ms: start_ms });
	await trx('video_lines').insert([line(1000, 3000, 'One two'), line(3000, 5000, 'three four.')]);
	await trx('source_videos').where('id', video).update({ transcript: JSON.stringify([{ start: 1200, end: 4900, text: 'One two three four.' }, { start: 5200, end: 7000, text: 'Something new.' }]) });
	await trx('video_lines').where({ source_video_id: video, kind: 'sentence', src_start_ms: 1200 }).orWhere({ source_video_id: video, kind: 'sentence', src_start_ms: 5200 }).delete();
	await trx('video_lines').where({ source_video_id: video, kind: 'sentence' }).delete();
	await trx('video_lines').insert([line(1000, 3000, 'One two'), line(3000, 5000, 'three four.')]);
	await trx.raw('SELECT ensure_lines(?::uuid)', [video]);
	assert.deepEqual((await trx('video_lines').where({ source_video_id: video, kind: 'sentence' }).orderBy('start_ms')).map((l: any) => l.text), ['One two', 'three four.', 'Something new.']);
}));

test('a line goes only when the lines that stay say every word and nothing points to it', () => withClip(async (trx, video) => {
	const add = async (start_ms: number, end_ms: number, text: string) => (await trx('video_lines').insert({ source_video_id: video, kind: 'sentence', start_ms, end_ms, text, origin: 'asr', src_start_ms: start_ms }).returning('id'))[0].id;
	const a = await add(1000, 3000, "I don't have"), b = await add(3000, 5000, 'an ATM card.'), same = await add(1100, 4900, "I don't have an ATM card."), other = await add(1200, 4900, "I don't have an ATM guy.");
	const merge = (gone: string, keep = [a, b]) => trx.transaction((t: any) => t.raw('SELECT line_merge(?::uuid, ?::uuid[], ?)', [gone, keep, 'qa']));
	await assert.rejects(merge(other), /line_merge_not_same|chưa chắc/);
	await assert.rejects(merge(same, [a]), /line_merge_not_same|chưa chắc/);
	const question = randomUUID();
	await trx('question_lines').insert({ source: 'el_question', source_id: question, line_id: same });
	await assert.rejects(merge(same), /line_merge_not_same|chưa chắc/);
	await trx('question_lines').where('source_id', question).delete();
	await merge(same);
	assert.equal(await trx('video_lines').where('id', same).first('id'), undefined);
}));
