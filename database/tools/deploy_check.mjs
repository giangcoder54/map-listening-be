// Checks before a deploy: nothing may be forgotten. One command, exit code 1 when something blocks the deploy.
//
//   node database/tools/deploy_check.mjs            (needs the local map-listening-db container)
//
// 1. tables      every table of the local database is classified in database/deploy/tables.txt, and the `content` ones are
//                exactly the TABLES that content_sync.mjs pushes (a new table can never silently stay on local)
// 2. migrations  every migrations/*.sql is in migration-order.txt (and the other way), has a rollback, runs inside the
//                one-transaction bundle (no CREATE INDEX CONCURRENTLY, ALTER TYPE ... ADD VALUE, VACUUM)
// 3. git         web and backend: nothing uncommitted, nothing unpushed (the server builds from git)
// Process: docs/deploy-process.md in the web repo.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const webRoot = process.env.WEB_REPO || resolve(root, '..', 'MapListeningProject')
const CONTAINER = process.env.DB_CONTAINER || 'map-listening-db'
const DB = process.env.DB_NAME || 'map-listening'

const errors = [], warnings = []
const err = m => errors.push(m)
const warn = m => warnings.push(m)
const lines = f => readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))

// ---- 1. tables
function tables() {
	const out = execFileSync('docker', ['exec', '-i', CONTAINER, 'psql', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', DB, '-c',
		`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name not like 'directus\\_%' order by 1`], { encoding: 'utf8' })
	const live = out.split(/\r?\n/).filter(Boolean)
	const kind = new Map()
	for (const l of lines(join(root, 'database/deploy/tables.txt'))) {
		const [name, k] = l.split(/\s+/)
		if (kind.has(name)) err(`tables.txt: ${name} is listed twice`)
		kind.set(name, k)
	}
	const unclassified = live.filter(t => !kind.has(t))
	if (unclassified.length) err(`tables not classified in database/deploy/tables.txt (content / lexicon / derived / user / server / log / system): ${unclassified.join(', ')}`)
	const gone = [...kind.keys()].filter(t => !live.includes(t))
	if (gone.length) warn(`tables.txt lists tables the database does not have: ${gone.join(', ')}`)
	const bad = [...kind].filter(([, k]) => !['content', 'lexicon', 'derived', 'user', 'server', 'log', 'system', 'undecided'].includes(k))
	if (bad.length) err(`tables.txt: unknown kind for ${bad.map(([t, k]) => `${t} (${k})`).join(', ')}`)

	// content kind == TABLES of content_sync.mjs
	const src = readFileSync(join(root, 'database/tools/content_sync.mjs'), 'utf8')
	const m = src.match(/const TABLES = \[([\s\S]*?)\n\]/)
	if (!m) err('could not read TABLES in content_sync.mjs')
	else {
		const pushed = [...m[1].replace(/\/\/.*$/gm, '').matchAll(/'([a-z0-9_]+)'/g)].map(x => x[1])
		const content = [...kind].filter(([, k]) => k === 'content').map(([t]) => t)
		const notPushed = content.filter(t => !pushed.includes(t))
		const notContent = pushed.filter(t => kind.get(t) !== 'content')
		if (notPushed.length) err(`marked content in tables.txt but content_sync.mjs does not push: ${notPushed.join(', ')}`)
		if (notContent.length) err(`pushed by content_sync.mjs but not marked content in tables.txt: ${notContent.join(', ')}`)
	}
	const lex = readFileSync(join(root, 'database/tools/lexicon_sync.mjs'), 'utf8')
	for (const [t, k] of kind) if (k === 'lexicon' && !lex.includes(t)) err(`marked lexicon but lexicon_sync.mjs never mentions ${t}`)
	const undecided = [...kind].filter(([, k]) => k === 'undecided').map(([t]) => t)
	if (undecided.length) warn(`${undecided.length} table(s) still "undecided" (edits made on local do NOT reach the server): ${undecided.join(', ')}`)
	return { live: live.length, content: [...kind.values()].filter(k => k === 'content').length }
}

// ---- 2. migrations
function migrations() {
	const dir = join(root, 'database/migrations')
	const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort()
	const order = lines(join(root, 'database/deploy/migration-order.txt'))
	const dup = order.filter((f, i) => order.indexOf(f) !== i)
	if (dup.length) err(`migration-order.txt lists twice: ${dup.join(', ')}`)
	// Files named before 2027-01-22 are the old hand-deployed ones (production got them with the 2026-11-24 / 12-01 database);
	// from 2027-01-23 on, a file the order list does not name never reaches the server
	const missingFromOrder = files.filter(f => f >= '2027-01-23' && !order.includes(f))
	if (missingFromOrder.length) err(`migration files not in migration-order.txt (the server would never run them): ${missingFromOrder.join(', ')}`)
	const noFile = order.filter(f => !files.includes(f))
	if (noFile.length) err(`migration-order.txt names files that do not exist: ${noFile.join(', ')}`)
	const sorted = [...order].sort()
	const outOfOrder = order.filter((f, i) => f !== sorted[i])
	if (outOfOrder.length) warn(`migration-order.txt is not in date order from: ${outOfOrder[0]}`)
	for (const f of order.filter(f => f >= '2027-01-23' && files.includes(f))) {
		const text = readFileSync(join(dir, f), 'utf8')
		if (/CREATE\s+(UNIQUE\s+)?INDEX\s+CONCURRENTLY|ALTER\s+TYPE\s+[^;]*ADD\s+VALUE|^\s*VACUUM\b/im.test(text)) err(`${f}: cannot run inside the one-transaction bundle (CONCURRENTLY / ADD VALUE / VACUUM)`)
		if (f >= '2027-01-31' && !existsSync(join(dir, 'rollback', f.replace(/\.sql$/, '.down.sql')))) warn(`${f}: no rollback file in migrations/rollback/`)
	}
	return { files: files.length }
}

// ---- 3. git
function git(repo, name) {
	const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim()
	if (!existsSync(repo)) { err(`${name}: folder ${repo} not found (set WEB_REPO)`); return }
	// content-sync.sql is generated for each deploy and may stay uncommitted
	const dirty = g('status', '--porcelain').split(/\r?\n/).filter(l => l && !/database\/deploy\/content-sync\.sql$/.test(l))
	if (dirty.length) err(`${name}: ${dirty.length} uncommitted change(s): ${dirty.slice(0, 8).map(l => l.trim()).join('; ')}${dirty.length > 8 ? ' ...' : ''}`)
	const branch = g('branch', '--show-current')
	let ahead = 0, behind = 0
	try { [ahead, behind] = g('rev-list', '--left-right', '--count', 'HEAD...@{u}').split(/\s+/).map(Number) }
	catch { err(`${name}: branch ${branch} has no upstream (git push -u origin ${branch})`); return }
	if (ahead) err(`${name}: ${ahead} commit(s) not pushed`)
	if (behind) warn(`${name}: ${behind} commit(s) on origin you do not have`)
	return `${name} ${branch} ${g('rev-parse', '--short', 'HEAD')}`
}

const info = []
try { const t = tables(); info.push(`${t.live} tables classified, ${t.content} pushed as content`) } catch (e) { err(`tables: ${e.message.split('\n')[0]}`) }
try { info.push(`${migrations().files} migration files`) } catch (e) { err(`migrations: ${e.message}`) }
for (const [repo, name] of [[root, 'backend'], [webRoot, 'web']]) { try { const v = git(repo, name); if (v) info.push(v) } catch (e) { err(`${name}: ${e.message.split('\n')[0]}`) } }

console.log(info.join(' | '))
for (const w of warnings) console.log(`WARN  ${w}`)
for (const e of errors) console.log(`ERROR ${e}`)
console.log(errors.length ? `\nNOT READY: ${errors.length} problem(s). Fix them, then run this again.` : `\nREADY (${warnings.length} warning(s)).`)
process.exitCode = errors.length ? 1 : 0
