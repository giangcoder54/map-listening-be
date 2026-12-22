// Before / after measurements of the data clean-up (web docs/PLAN-TRIEN-KHAI-CHUAN-HOA-DU-LIEU.md, 4.3). Run by sim.sh:
//   sim.sh bench [runs=100] [name regexp]
// Each request alone `runs` times, then 10 and 30 at once (admin pages: 30 times, then 3 at once). Next to the time it reports what a request costs the database
// (queries, ms, rows, buffers from pg_stat_statements): those hardly move between runs, so compare them first.
// Plans are made, so take a fresh copy (or `sim.sh sql reset_plans.sql`) before each run.
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const store = '/directus/node_modules/.pnpm';
const pg = createRequire(import.meta.url)(`${store}/${readdirSync(store).find((d) => /^pg@/.test(d))}/node_modules/pg`);
const db = new pg.Client(process.env.DB); await db.connect();
const cfg = JSON.parse(readFileSync(new URL('./.sim.json', import.meta.url)));
const API = process.env.API || 'http://sim-api:8055/v1';
const RUNS = Number(process.argv[2]) || 100, ONLY = process.argv[3];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id, role) => {
	const now = Math.floor(Date.now() / 1000);
	const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id, role, app_access: false, admin_access: false, iss: 'directus', iat: now, exp: now + 7200 })}`;
	return `${body}.${createHmac('sha256', process.env.SECRET).update(body).digest('base64url')}`;
};
const call = async (t, method, path, body) => {
	const start = performance.now();
	try {
		const r = await fetch(API + path, { method, signal: AbortSignal.timeout(20000), headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
		const text = await r.text();
		return { ok: r.status < 400, s: r.status, ms: performance.now() - start, bytes: text.length, text };
	} catch (e) { return { ok: false, s: e.name, ms: performance.now() - start, bytes: 0, text: '' }; }
};
const light = token(cfg.light, cfg.role), heavy = token(cfg.heavy, cfg.role), staff = token(cfg.staff, cfg.staff_role);
const all = cfg.learners.map((id) => token(id, cfg.role));
const at = (list, i) => list[i % list.length];
const get = (who, path) => (i) => call(typeof who === 'function' ? who(i) : who, 'GET', typeof path === 'function' ? path(i) : path);

const session = {};
for (const [k, t] of [['light', light], ['heavy', heavy]]) {
	const r = await call(t, 'GET', '/level/today'); const d = JSON.parse(r.text).data;
	session[k] = d?.session?.id; if (!session[k]) console.log(`no session for ${k}: ${r.s} ${r.text.slice(0, 200)}`);
}
// name: [request, { once: only one run per learner }]
const OPS = {
	'plan a session (first open of the day)': [(i) => call(all[i], 'GET', '/level/today'), { once: true }],
	'today, new learner': [get(light, '/level/today')],
	'today, long history': [get(heavy, '/level/today')],
	'session open, new learner': [get(light, `/level/session/${session.light}`)],
	'session open, long history': [get(heavy, `/level/session/${session.heavy}`)],
	'weekly test info': [get(heavy, '/level/test')],
	'word review, long history': [get(heavy, '/daily-review?kinds=word&lang=vi-VN')],
	'my words, long history': [get(heavy, '/words?page=1')],
	'intensive lesson': [get(light, (i) => `/intensive/lessons/${at(cfg.il, i).key}`)],
	'intensive start': [(i) => call(at(all, i), 'POST', `/intensive/lessons/${at(cfg.il, i).key}/start`, { fresh: true })],
	'extensive lesson': [get(light, (i) => `/extensive/lessons/${at(cfg.el, i).key}`)],
	'extensive start': [(i) => call(at(all, i), 'POST', `/extensive/lessons/${at(cfg.el, i).key}/start`, { mode: 'fresh' })],
	'bank list': [get(light, '/listening-lab/practice?page=1')],
	'look a word up': [get(light, (i) => `/dict/${at(cfg.lex_words, i)}`)],
	'admin words, exact': [get(staff, (i) => `/admin/words?q=${at(cfg.lex_words, i)}`)],
	'admin words, part of a word': [get(staff, '/admin/words?q=ing')],
	'admin words, page 200': [get(staff, '/admin/words?page=200')],
	'admin videos': [get(staff, '/admin/library/videos?page=1')],
	'admin lines of the longest video': [get(staff, `/admin/videos/${cfg.long_video}/lines`)],
	'admin bank questions': [get(staff, '/admin/practice/questions?page=1')],
	'admin test questions': [get(staff, '/admin/test-questions?page=1')],
	'admin reports': [get(staff, '/admin/reports')],
};
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)].toFixed(1) : null; };
const cost = async () => (await db.query(`SELECT sum(calls)::float8 AS calls, sum(total_exec_time)::float8 AS ms, sum(rows)::float8 AS rows, sum(shared_blks_hit + shared_blks_read)::float8 AS blocks
	FROM pg_stat_statements WHERE query !~ 'pg_stat_statements'`)).rows[0];

const rows = [];
for (const [name, [op, { once = false } = {}]] of Object.entries(OPS)) {
	if (ONLY && !new RegExp(ONLY).test(name)) continue;
	const admin = name.startsWith('admin');
	const n = Math.min(RUNS, once ? all.length : admin ? 30 : RUNS);
	const res = [];
	if (!once) for (let i = 0; i < 5; i++) await op(i);
	const a = await cost();
	for (let i = 0; i < n; i++) res.push(await op(i));
	const b = await cost();
	const bad = res.filter((r) => !r.ok);
	const row = { name, n, p50: pct(res.map((r) => r.ms), 0.5), p95: pct(res.map((r) => r.ms), 0.95), p99: pct(res.map((r) => r.ms), 0.99), kb: +(res.reduce((s, r) => s + r.bytes, 0) / n / 1024).toFixed(1),
		queries: +((b.calls - a.calls) / n).toFixed(1), db_ms: +((b.ms - a.ms) / n).toFixed(1), rows: Math.round((b.rows - a.rows) / n), blocks: Math.round((b.blocks - a.blocks) / n), failed: bad.length };
	for (const c of once ? [] : admin ? [3] : [10, 30]) {
		let k = 0; const t = []; let f = 0; const start = performance.now(), total = Math.max(20, c * 3);
		await Promise.all(Array.from({ length: c }, async () => { while (k < total) { const r = await op(k++); t.push(r.ms); if (!r.ok) f++; } }));
		row[`p95_${c}`] = pct(t, 0.95); row[`per_s_${c}`] = Math.round(t.length / ((performance.now() - start) / 1000)); row.failed += f;
	}
	rows.push(row);
	console.log(`${name.padEnd(40)} p50 ${String(row.p50).padStart(6)} p95 ${String(row.p95).padStart(6)} p99 ${String(row.p99).padStart(6)} | at once ${[3, 10, 30].filter((c) => row[`p95_${c}`]).map((c) => `${c}: ${row[`p95_${c}`]}`).join(' ') || '-'} | ${row.queries} queries ${row.db_ms} ms ${row.rows} rows ${row.blocks} blocks | ${row.kb} KB | failed ${row.failed}${bad[0] ? ` [${bad[0].s} ${bad[0].text.slice(0, 120)}]` : ''}`);
}
console.log('JSON ' + JSON.stringify(rows));
await db.end();
