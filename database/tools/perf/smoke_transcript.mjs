// Checks over HTTP, on the sim copy only, that every screen writing or reading spoken words goes through the shared lines.
// It writes to the copy: run it after the measurements.   sim.sh smoke smoke_transcript.mjs
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const store = '/directus/node_modules/.pnpm';
const pg = createRequire(import.meta.url)(`${store}/${readdirSync(store).find((d) => /^pg@/.test(d))}/node_modules/pg`);
const db = new pg.Client(process.env.DB); await db.connect();
const cfg = JSON.parse(readFileSync(new URL('./.sim.json', import.meta.url)));
const q = async (s, p) => (await db.query(s, p)).rows;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id, role) => { const now = Math.floor(Date.now() / 1000); const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id, role, app_access: false, admin_access: false, iss: 'directus', iat: now, exp: now + 7200 })}`; return `${t}.${createHmac('sha256', process.env.SECRET).update(t).digest('base64url')}`; };
const staff = token(cfg.staff, cfg.staff_role), learner = token(cfg.light, cfg.role);
const call = async (t, method, path, body) => { const r = await fetch('http://sim-api:8055' + path, { method, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {} return { s: r.status, j, text }; };
let bad = 0;
const ok = (name, right, more = '') => { if (!right) bad++; console.log(`${right ? 'ok ' : 'SAI'} ${name}${right ? '' : ' | ' + String(more).slice(0, 300)}`); };
const linesOfClip = (id) => q('SELECT v.text, v.id FROM listening_clip_lines l JOIN video_lines v ON v.id = l.line_id WHERE l.clip_id = $1 ORDER BY l.sort', [id]);

// Words: the clip points at a line; words the video does not say are refused
const [w] = await q(`SELECT o.id, o.entry_id, o.start_ms, o.end_ms, v.text, sv.youtube_video_id AS yt FROM lex_occurrences o JOIN video_lines v ON v.id = o.line_id JOIN source_videos sv ON sv.id = o.source_video_id WHERE o.owner_type = 'word' ORDER BY o.id LIMIT 1`);
const word = (await call(staff, 'GET', `/v1/admin/words/${w.entry_id}`)).j?.data;
const place = word?.places?.find((p) => p.id === w.id);
ok('Từ: mở được, có lời từ dòng chung', place?.clip?.text === w.text || JSON.stringify(place).includes(JSON.stringify(w.text)), JSON.stringify(place));
const senses = word?.senses ?? [];
const saveWord = (text, tr) => call(staff, 'PUT', `/v1/admin/words/${w.entry_id}`, { level: word.level ?? word.cefr, ipa: word.ipa, senses, places: [{ ...place, clip: { video: w.yt, start: w.start_ms / 1000, end: w.end_ms / 1000, text, tr } }] });
let r = await saveWord(w.text, 'Bản dịch thử.');
ok('Từ: lưu clip đúng lời', r.s === 200, r.text);
ok('Từ: bản dịch vào bảng chung', (await q(`SELECT t.text FROM lex_occurrences o JOIN video_line_translations t ON t.line_id = o.line_id AND t.languages_code = 'vi-VN' WHERE o.id = $1`, [w.id]))[0]?.text === 'Bản dịch thử.');
r = await saveWord('words that nobody says here', '');
ok('Từ: lời lạ bị từ chối', r.s >= 400 && r.s < 500, r.s + r.text);

// Clips: translations by order, words refused when they differ
const [c] = await q(`SELECT id FROM listening_clips WHERE status = 'published' AND role = 'pool' AND jsonb_typeof(cues) = 'array' AND jsonb_array_length(cues) = 2 ORDER BY id LIMIT 1`);
const before = await linesOfClip(c.id);
r = await call(staff, 'PUT', `/v1/admin/clips/${c.id}/subs`, { lang: 'vi-VN', lines: before.map((l, i) => ({ text: l.text, tr: `Dịch thử ${i + 1}`, origin: 'human' })) });
ok('Clip: lưu bản dịch', r.s === 200, r.text);
ok('Clip: đọc lại bản dịch', (await call(staff, 'GET', `/v1/admin/clips/${c.id}/subs?lang=vi-VN`)).text.includes('Dịch thử 2'));
r = await call(staff, 'PUT', `/v1/admin/clips/${c.id}/subs`, { lang: 'vi-VN', lines: before.map(() => ({ text: 'other words', tr: 'x' })) });
ok('Clip: lời khác bị từ chối', r.s === 409, r.s + r.text);
// Through Directus itself, as ClipEditor does. An editor changes only the clips of their own lessons
await q('UPDATE listening_lessons SET user_created = $1 WHERE id = (SELECT lesson_id FROM listening_clips WHERE id = $2)', [cfg.staff, c.id]);
r = await call(staff, 'PATCH', `/items/listening_clips/${c.id}`, { transcript: 'only one of the two columns' });
ok('Clip: sửa lệch qua Directus bị chặn', r.s >= 400 && r.s !== 403, r.s + r.text);
const cues = [{ start_ms: 0, text: 'We changed [this] line' }, { start_ms: 1500, text: 'and that one.' }];
r = await call(staff, 'PATCH', `/items/listening_clips/${c.id}`, { transcript: cues.map((x) => x.text).join(' '), cues });
ok('Clip: dòng tự dựng theo lời mới', (await linesOfClip(c.id)).map((l) => l.text).join('|') === 'We changed this line|and that one.', r.s + JSON.stringify(await linesOfClip(c.id)));
ok('Video: sửa thẳng qua Directus bị chặn', (await call(staff, 'PATCH', `/items/source_videos/${(await q('SELECT id FROM source_videos LIMIT 1'))[0].id}`, { title: 'x' })).s === 403);

// Intensive: a new sentence is a line
await q(`DELETE FROM il_attempts WHERE lesson_id IN (SELECT id FROM il_lessons WHERE status = 'draft')`); await q(`DELETE FROM il_vocab WHERE lesson_id IN (SELECT id FROM il_lessons WHERE status = 'draft')`); await q(`DELETE FROM il_translations WHERE lesson_id IN (SELECT id FROM il_lessons WHERE status = 'draft')`);
const [il] = await q(`SELECT l.id, l.source_video_id, max(s.n)::int AS n FROM il_lessons l JOIN il_sentences s ON s.lesson_id = l.id WHERE l.status = 'draft' AND NOT EXISTS (SELECT 1 FROM il_attempts a WHERE a.lesson_id = l.id) AND NOT EXISTS (SELECT 1 FROM il_vocab a WHERE a.lesson_id = l.id) AND NOT EXISTS (SELECT 1 FROM il_translations a WHERE a.lesson_id = l.id) GROUP BY 1, 2 LIMIT 1`);
if (il) {
	r = await call(staff, 'POST', `/v1/admin/intensive/${il.id}/sentences`, { after: il.n, text: 'A brand new test sentence.', start_ms: 900000, end_ms: 902000 });
	ok('Intensive: thêm câu', r.s === 200 && (await q(`SELECT text FROM il_sentences_v WHERE lesson_id = $1 AND n = $2`, [il.id, il.n + 1]))[0]?.text === 'A brand new test sentence.', r.s + r.text);
} else console.log('--  Intensive: không có bài nháp trống để thử thêm câu');

// Learners: an Extensive lesson with lines and one whose video has none
for (const [name, has] of [['có lời', true], ['chưa có lời', false]]) {
	const [e] = await q(`SELECT short_id FROM el_lessons l WHERE status = 'published' AND NOT is_premium AND ${has ? '' : 'NOT '}EXISTS (SELECT 1 FROM video_lines v WHERE v.source_video_id = l.source_video_id AND v.kind = 'sentence') LIMIT 1`);
	if (!e) { console.log(`--  Extensive ${name}: không có bài miễn phí`); continue; }
	const a = await call(learner, 'GET', `/v1/extensive/lessons/${e.short_id}`), s = await call(learner, 'POST', `/v1/extensive/lessons/${e.short_id}/start`, {});
	ok(`Extensive ${name}: mở và bắt đầu`, a.s === 200 && s.s === 200, `${a.s} ${s.s} ${s.text}`);
}
const [v] = await q(`SELECT source_video_id AS id FROM il_lessons WHERE status = 'published' LIMIT 1`);
for (const [name, path] of [['tab Transcript', `/v1/admin/videos/${v.id}/lines`], ['nơi dùng video', `/v1/admin/library/videos/${v.id}/usage`], ['câu thi', '/v1/admin/test-questions'], ['báo lỗi', '/v1/admin/level-issues'], ['danh sách từ', '/v1/admin/words']]) {
	const x = await call(staff, 'GET', path); ok(`Admin: ${name}`, x.s === 200, x.s + x.text);
}
console.log(bad ? `${bad} phép thử sai` : 'tất cả đúng'); await db.end(); process.exitCode = bad ? 1 : 0;
