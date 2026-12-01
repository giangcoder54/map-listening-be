// Load against the copy started by sim.sh (through its nginx, like a visitor).
//   load.mjs features [seconds=8] [at-once=50] [name regexp]
//                                                each request alone for a new and a long-time learner, then many at once
//   load.mjs mix <rate,rate,…> [seconds=60]      a learner traffic mix arriving at a fixed rate, whether or not earlier
//                                                requests are done; stops when 95% no longer finish within 500 ms
// Learners are signed in with access tokens signed here with the copy's own SECRET.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://sim-nginx';
const cfg = JSON.parse(readFileSync(new URL('./.sim.json', import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]); };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id) => {
	const now = Math.floor(Date.now() / 1000);
	const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id, role: cfg.role, app_access: false, admin_access: false, iss: 'directus', iat: now, exp: now + 7200 })}`;
	return `${body}.${createHmac('sha256', process.env.SECRET).update(body).digest('base64url')}`;
};

async function call(u, method, path, body) {
	const start = performance.now();
	try {
		const r = await fetch(BASE + path, {
			method, signal: AbortSignal.timeout(15000), redirect: 'manual',
			headers: { ...(u ? { authorization: 'Bearer ' + u.token } : {}), 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 (load test)' },
			body: body ? JSON.stringify(body) : undefined,
		});
		const text = await r.text();
		let data; try { data = JSON.parse(text).data; } catch { /* a page */ }
		return { s: r.status, ms: performance.now() - start, data, text, bytes: text.length };
	} catch (e) {
		return { s: e.name === 'TimeoutError' ? 'timeout' : 'neterr', ms: performance.now() - start, text: String(e) };
	}
}
const api = (u, method, path, body) => call(u, method, '/api/v1' + path, body);

/** A learner in the middle of an Intensive and an Extensive lesson, with something to review */
async function learner(id) {
	const u = { id, token: token(id), i: 0, il: pick(cfg.il), el: pick(cfg.el), anon: 'sim-' + id.slice(0, 18) };
	const [il, el] = await Promise.all([api(u, 'GET', `/intensive/lessons/${u.il.key}`), api(u, 'GET', `/extensive/lessons/${u.el.key}`)]);
	u.sentences = il.data?.sentences || [];
	u.questions = (el.data?.segments || []).flatMap((s) => s.questions);
	u.ilAttempt = (await api(u, 'POST', `/intensive/lessons/${u.il.key}/start`, { fresh: true })).data?.attempt_id;
	u.elAttempt = (await api(u, 'POST', `/extensive/lessons/${u.el.key}/start`, { mode: 'fresh' })).data?.attempt_id;
	u.cards = (await api(u, 'GET', '/daily-review?lang=vi-VN')).data?.items || [];
	if (!u.sentences.length || !u.ilAttempt || !u.elAttempt) throw new Error(`learner not ready: il ${il.s} el ${el.s} ${il.text?.slice(0, 200)}`);
	return u;
}
const next = (u, list) => list[u.i++ % list.length];

// name: [share of the mix, request]. Shares are of a learner practising: mostly checks, some opening and looking around
const OPS = {
	'intensive check': [26, (u) => api(u, 'POST', '/intensive/check', { sentence_id: next(u, u.sentences).id, attempt_id: u.ilAttempt, round: 1, typed: 'i think the people' })],
	'extensive answer': [10, (u) => api(u, 'POST', '/extensive/answer', { question_id: next(u, u.questions).id, choice: 0, attempt_id: u.elAttempt })],
	'intensive lesson': [5, (u) => api(u, 'GET', `/intensive/lessons/${pick(cfg.il).key}`)],
	'extensive lesson': [5, (u) => api(u, 'GET', `/extensive/lessons/${pick(cfg.el).key}`)],
	'intensive start': [2, (u) => api(u, 'POST', `/intensive/lessons/${u.il.key}/start`, {})],
	'intensive home': [4, (u) => api(u, 'GET', '/intensive/home')],
	'extensive home': [4, (u) => api(u, 'GET', '/extensive/home')],
	'extensive list': [2, (u) => api(u, 'GET', '/extensive/lessons')],
	'listening lab groups': [2, (u) => api(u, 'GET', '/listening-lab/groups')],
	'engagement (every page)': [8, (u) => api(u, 'GET', '/me/engagement')],
	'page event': [6, (u) => api(u, 'POST', '/events', { event: 'visit', path: '/listening-lab', anonymous_id: u.anon })],
	'review status': [3, (u) => api(u, 'GET', '/daily-review/status')],
	'review open': [1, (u) => api(u, 'GET', '/daily-review?lang=vi-VN')],
	'review answer': [3, (u) => { if (!u.cards.length) return api(u, 'GET', '/daily-review/status'); const c = next(u, u.cards); return api(u, 'POST', '/daily-review/answer', { kind: c.kind, id: c.id ?? c.card_id, typed: 'i think', listens: 1, lang: 'vi-VN' }); }],
	'my words': [1, (u) => api(u, 'GET', '/words?page=1')],
	'words saved?': [2, (u) => api(u, 'GET', '/words/saved?w=' + [pick(cfg.words), pick(cfg.words), pick(cfg.words)].join(','))],
	'save a word': [1, (u) => api(u, 'POST', '/words', { word: pick(cfg.words), source: 'dict', lang: 'vi-VN' })],
	'leaderboard': [2, (u) => api(u, 'GET', '/leaderboard')],
	'leaderboard friends': [0.5, (u) => api(u, 'GET', '/leaderboard?scope=friends')],
	'profile stats': [1, (u) => api(u, 'GET', '/profile/stats')],
	'profile heatmap': [1, (u) => api(u, 'GET', '/listening-lab/my-activity')],
	'my progress': [1, (u) => api(u, 'GET', '/listening-lab/my-progress')],
	'gems bag': [0.5, (u) => api(u, 'GET', '/gems/bag')],
	'chests': [0.5, (u) => api(u, 'GET', '/chests')],
	'rooms lobby': [1, (u) => api(u, 'GET', '/coop')],
	'word in other videos': [1, (u) => api(u, 'GET', `/intensive/word-clips?word=${pick(cfg.words)}`)],
	// pages the server draws, and one the browser draws
	'page: home': [2, () => call(null, 'GET', '/')],
	'page: listening lab': [2, () => call(null, 'GET', '/vi/listening-lab')],
	'page: practice (browser drawn)': [4, (u) => call(null, 'GET', `/vi/listening-lab/intensive/${pick(cfg.il).key}`)],
	'page: blog': [0.5, () => call(null, 'GET', '/blog')],
};
const good = (s) => typeof s === 'number' && s < 400;

async function features(seconds = 8, atOnce = 50, only = '') {
	const light = await learner(cfg.light), heavy = await learner(cfg.heavy);
	const pool = [];
	for (let i = 0; i < Math.min(atOnce, cfg.learners.length); i += 10) pool.push(...await Promise.all(cfg.learners.slice(i, Math.min(i + 10, atOnce)).map(learner)));
	if (!pool.length) pool.push(light);
	const rows = [];
	for (const [name, [, op]] of Object.entries(OPS)) {
		if (only && !new RegExp(only).test(name)) continue;
		const one = async (u) => { const t = []; let bad = ''; for (let i = 0; i < 6; i++) { const r = await op(u); if (!good(r.s)) bad = `${r.s} ${String(r.text).slice(0, 100)}`; if (i) t.push(r.ms); } return { ms: pct(t, 0.5), bad }; };
		const a = await one(light), b = await one(heavy);
		const t = []; let bad = 0, why = ''; const end = Date.now() + seconds * 1000;
		await Promise.all(Array.from({ length: atOnce }, async (_, k) => { const u = pool[k % pool.length]; while (Date.now() < end) { const r = await op(u); if (!good(r.s)) { bad++; why = `${r.s} ${String(r.text).slice(0, 100)}`; } t.push(r.ms); } }));
		const row = { name, new_ms: a.ms, heavy_ms: b.ms, per_s: Math.round(t.length / seconds), p50: pct(t, 0.5), p95: pct(t, 0.95), bad, why: a.bad || b.bad || why };
		rows.push(row);
		console.log(`${name.padEnd(32)} new ${String(row.new_ms).padStart(5)} ms  heavy ${String(row.heavy_ms).padStart(5)} ms | ${atOnce} at once: ${String(row.per_s).padStart(5)}/s  p50 ${String(row.p50).padStart(5)}  p95 ${String(row.p95).padStart(5)}  failed ${row.bad}${row.why ? '  [' + row.why + ']' : ''}`);
		await sleep(1000);
	}
	console.log('JSON ' + JSON.stringify(rows));
}

async function mix(rates, seconds = 60) {
	const pool = [];
	for (let i = 0; i < cfg.learners.length; i += 10) pool.push(...await Promise.all(cfg.learners.slice(i, i + 10).map(learner)));
	console.log(`${pool.length} learners ready`);
	const bag = Object.entries(OPS).flatMap(([name, [n]]) => Array(Math.round(n * 2)).fill(name));
	for (const rate of rates) {
		const all = [], per = {}, codes = {}, jobs = []; let sent = 0, inflight = 0, peak = 0;
		const start = performance.now();
		while (performance.now() - start < seconds * 1000) {
			const due = Math.floor((performance.now() - start) / 1000 * rate);
			while (sent < due) {
				const name = pick(bag), u = pool[sent++ % pool.length];
				inflight++; peak = Math.max(peak, inflight);
				jobs.push(OPS[name][1](u).then((r) => { inflight--; all.push(r.ms); (per[name] ||= []).push(r.ms); if (!good(r.s)) codes[`${name} ${r.s}`] = (codes[`${name} ${r.s}`] || 0) + 1; }));
			}
			await sleep(5);
		}
		await Promise.all(jobs);
		const failed = Object.values(codes).reduce((a, b) => a + b, 0), p95 = pct(all, 0.95);
		const took = (performance.now() - start) / 1000;
		console.log(`rate ${rate}/s: done ${(all.length / took).toFixed(0)}/s, failed ${failed}/${all.length}, in flight max ${peak}, p50 ${pct(all, 0.5)} p95 ${p95} p99 ${pct(all, 0.99)} ms`);
		const slow = Object.entries(per).map(([k, v]) => [k, pct(v, 0.95)]).sort((a, b) => b[1] - a[1]).slice(0, 6);
		console.log('   slowest p95:', slow.map(([k, v]) => `${k} ${v}`).join(' | '));
		if (failed) console.log('   failures:', JSON.stringify(codes));
		if (p95 > 500 || failed > all.length * 0.01) { console.log('stopping: over the limit'); break; }
		await sleep(10000);
	}
}

const [mode, a, b, c] = process.argv.slice(2);
if (mode === 'features') await features(Number(a) || 8, Number(b) || 50, c);
else if (mode === 'mix') await mix(String(a).split(',').map(Number), Number(b) || 60);
else console.log('load.mjs features [seconds] [at-once] | mix <rates> [seconds]');
process.exit(0);
