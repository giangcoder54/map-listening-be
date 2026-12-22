// Read-only inventory of the live schema for the data clean-up (web docs/PLAN-TRIEN-KHAI-CHUAN-HOA-DU-LIEU.md, Đợt 0A).
//   node inventory.mjs            check: every table is classified in tables.tsv, deploy tables.txt agrees; prints a summary
//   node inventory.mjs --out DIR  also writes inventory.json (columns, keys, rows, callers) and inventory.md
//   node inventory.mjs --callers t1 t2   who reads / writes these tables
// Database: container DB_CONTAINER (default map-listening-db), always in a read-only transaction. Only catalog facts and
// counts leave the database, never row contents.
// Callers are found by text: SQL verbs and knex calls next to the table's name, in both repos, plus the bodies of database
// functions, views and triggers. A name passed around as a plain string ('mentions') may be read or written elsewhere in that file: it by a person before a
// table is dropped.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const backend = join(here, '../../..')
const web = process.env.WEB_REPO || join(backend, '../MapListeningProject')
const db = process.env.DB_CONTAINER || 'map-listening-db'
export const query = (sql) => JSON.parse(execFileSync('docker', ['exec', '-i', '-e', 'PGOPTIONS=-c default_transaction_read_only=on -c statement_timeout=120000', db,
	'sh', '-c', 'psql -X -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
	{ input: `SELECT coalesce(json_agg(q), '[]') FROM (${sql}) q;`, maxBuffer: 1 << 28 }).toString())

const args = process.argv.slice(2)

const tables = query(`SELECT c.relname AS name, c.relkind AS rel, pg_total_relation_size(c.oid)::bigint AS bytes,
	CASE WHEN c.relkind = 'r' THEN (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I', c.relname), false, true, '')))[1]::text::bigint END AS rows
	FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'v', 'm') AND c.relname !~ '^directus_' ORDER BY 1`)
const columns = query(`SELECT table_name AS t, column_name AS c, data_type AS type, is_nullable = 'NO' AS required, column_default AS def
	FROM information_schema.columns WHERE table_schema = 'public' AND table_name !~ '^directus_' ORDER BY 1, ordinal_position`)
const keys = query(`SELECT conrelid::regclass::text AS t, conname AS name, contype AS type, pg_get_constraintdef(oid) AS def, confrelid::regclass::text AS target
	FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid <> 0 AND contype IN ('p', 'u', 'f', 'c') ORDER BY 1, 3, 2`)
const indexes = query(`SELECT i.indrelid::regclass::text AS t, i.indexrelid::regclass::text AS name, pg_get_indexdef(i.indexrelid) AS def, i.indisunique AS uniq, pg_relation_size(i.indexrelid)::bigint AS bytes
	FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid WHERE c.relnamespace = 'public'::regnamespace AND c.relname !~ '^directus_' ORDER BY 1, 2`)
const triggers = query(`SELECT tgrelid::regclass::text AS t, tgname AS name, tgfoid::regproc::text AS fn FROM pg_trigger WHERE NOT tgisinternal AND tgrelid::regclass::text !~ '^directus_' ORDER BY 1, 2`)
const bodies = [
	...query(`SELECT 'db function ' || p.proname AS file, p.prosrc AS text FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prolang IN (SELECT oid FROM pg_language WHERE lanname IN ('sql', 'plpgsql'))`),
	...query(`SELECT 'db view ' || viewname AS file, definition AS text FROM pg_views WHERE schemaname = 'public'`),
]
// Direct writes through Directus Items: which policies may change a table without going through our routes
const items = query(`SELECT p.collection AS t, string_agg(DISTINCT pol.name || ':' || p.action, ', ') AS who FROM directus_permissions p JOIN directus_policies pol ON pol.id = p.policy
	WHERE p.collection !~ '^directus_' AND p.action IN ('create', 'update', 'delete') GROUP BY 1`)

const files = []
const SKIP = /node_modules|[\\/](dist|\.git|\.nuxt|\.output|\.out|archive|postgres-data|redis-data|uploads|migrations|graphify-out)([\\/]|$)/
const walk = (dir, root, label) => {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name)
		if (SKIP.test(p)) continue
		if (e.isDirectory()) walk(p, root, label)
		else if (/\.(ts|mjs|js|vue|py|sql|sh)$/.test(e.name)) files.push({ file: label + relative(root, p).replaceAll('\\', '/'), text: readFileSync(p, 'utf8') })
	}
}
walk(join(backend, 'extensions/custom/src'), backend, '')
walk(join(backend, 'database/tools'), backend, '')
for (const d of ['docs/giao-trinh', 'scripts', 'server']) { try { walk(join(web, d), web, 'web:') } catch { /* folder absent */ } }
const own = files.filter((f) => !f.file.includes('tools/normalize/'))
const kindOf = (f) => f.startsWith('db ') ? 'db' : f.startsWith('extensions/') ? 'app' : 'tool'

export function callers(t) {
	const name = new RegExp(`(?<![\\w.-])${t}(?![\\w-])`)
	const write = new RegExp(`(insert\\s+into|update(\\s+only)?|delete\\s+from|truncate(\\s+table)?|merge\\s+into)\\s+(public\\.)?"?${t}\\b(?!\\s*=)`, 'i')
	const knex = new RegExp(`\\(\\s*['"\`]${t}(\\s+as\\s+\\w+)?['"\`]\\s*\\)(?:(?!;|\\bawait\\b)[\\s\\S]){0,500}?\\.(insert|update|del|delete|increment|decrement)\\(`)
	const batch = new RegExp(`batchInsert\\(\\s*['"\`]${t}['"\`]`)
	const read = new RegExp(`(from|join|using)\\s+(public\\.)?"?${t}\\b|\\(\\s*(\\{\\s*\\w+:\\s*)?['"\`]${t}(\\s+as\\s+\\w+)?['"\`]`, 'i')
	const out = { writes: [], reads: [], mentions: [] }
	for (const f of [...own, ...bodies]) {
		if (!name.test(f.text)) continue
		if (write.test(f.text) || knex.test(f.text) || batch.test(f.text)) out.writes.push(f.file)
		else if (read.test(f.text)) out.reads.push(f.file)
		else out.mentions.push(f.file)
	}
	return out
}

if (args[0] === '--callers') {
	for (const t of args.slice(1)) console.log(t, JSON.stringify(callers(t), null, 1))
	process.exit(0)
}

const KINDS = ['canonical', 'source', 'release', 'event', 'state', 'derived', 'compat', 'config', 'archive', 'system']
const FATES = ['keep', 'change', 'merge', 'retire']
const cls = Object.fromEntries(readFileSync(join(here, 'tables.tsv'), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => {
	const [name, domain, kind, fate, phase, target, note] = l.split('\t')
	return [name, { domain, kind, fate, phase, target: target || '', note: note || '' }]
}))
const owner = Object.fromEntries(readFileSync(join(backend, 'database/deploy/tables.txt'), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)))

const problems = []
for (const t of tables) {
	const c = cls[t.name]
	if (!c) { problems.push(`not classified in tables.tsv: ${t.name}`); continue }
	if (!KINDS.includes(c.kind)) problems.push(`${t.name}: unknown kind "${c.kind}"`)
	if (!FATES.includes(c.fate)) problems.push(`${t.name}: unknown fate "${c.fate}"`)
	if (['merge', 'retire'].includes(c.fate) && (!c.phase || c.phase === '-')) problems.push(`${t.name}: ${c.fate} without a phase`)
	if (c.fate === 'merge' && !c.target) problems.push(`${t.name}: merge without a target`)
}
for (const n of Object.keys(cls)) if (!tables.some((t) => t.name === n)) problems.push(`in tables.tsv but not in the database: ${n}`)
const unowned = tables.filter((t) => t.rel === 'r' && (!owner[t.name] || owner[t.name] === 'undecided')).map((t) => t.name)

const rows = tables.map((t) => ({ ...t, ...(cls[t.name] ?? {}), owner: owner[t.name] ?? (t.rel === 'r' ? 'MISSING' : 'view'),
	items: items.find((i) => i.t === t.name)?.who ?? '', ...callers(t.name),
	columns: columns.filter((c) => c.t === t.name).map(({ t: _, ...c }) => c), keys: keys.filter((k) => k.t === t.name).map(({ t: _, ...k }) => k),
	indexes: indexes.filter((k) => k.t === t.name).map(({ t: _, ...k }) => k), triggers: triggers.filter((k) => k.t === t.name).map(({ t: _, ...k }) => k) }))
const appWrites = (r) => r.writes.filter((f) => kindOf(f) === 'app')

const at = args.indexOf('--out')
if (at >= 0) {
	const dir = args[at + 1]
	mkdirSync(dir, { recursive: true })
	const when = new Date().toISOString().slice(0, 16).replace('T', ' ')
	writeFileSync(join(dir, 'inventory.json'), JSON.stringify({ when, tables: rows }, null, 1))
	const cut = (l) => l.map((f) => f.replace('extensions/custom/src/', '').replace('database/tools/', 'tools/')).join('<br>') || '–'
	let md = `# Danh mục bảng (${when} UTC, tạo bằng \`database/tools/normalize/inventory.mjs --out\`)\n\nKhông sửa tay. Cột, khóa, chỉ mục và trigger của từng bảng nằm trong \`inventory.json\`. "Chỉ nhắc tên" là chỗ công cụ không phân biệt được đọc hay ghi, phải mở ra xem trước khi gỡ bảng.\n`
	for (const d of [...new Set(rows.map((r) => r.domain ?? '?'))].sort()) {
		md += `\n## ${d}\n\n| Bảng | Số dòng | MB | Loại | Chủ dữ liệu | Số phận | Đợt | Đích / ghi chú | Nơi ghi | Nơi đọc | Chỉ nhắc tên | Ghi thẳng qua Directus |\n|---|--:|--:|---|---|---|---|---|---|---|---|---|\n`
		for (const r of rows.filter((x) => (x.domain ?? '?') === d)) md += `| ${r.name} | ${r.rows ?? 'view'} | ${(r.bytes / 1048576).toFixed(1)} | ${cls[r.name]?.kind ?? '?'} | ${r.owner} | ${r.fate} | ${r.phase} | ${[r.target, r.note].filter(Boolean).join('. ')} | ${cut(r.writes)} | ${cut(r.reads)} | ${cut(r.mentions)} | ${r.items || '–'} |\n`
	}
	writeFileSync(join(dir, 'inventory.md'), md)
}
const count = (f) => Object.entries(rows.reduce((a, r) => ((a[f(r) ?? '?'] = (a[f(r) ?? '?'] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')
console.log(`${tables.filter((t) => t.rel === 'r').length} tables, ${tables.filter((t) => t.rel !== 'r').length} views, ${columns.length} columns, ${keys.filter((k) => k.type === 'f').length} foreign keys`)
console.log(`kind: ${count((r) => cls[r.name]?.kind)}\nfate: ${count((r) => r.fate)}`)
console.log(`no caller at all: ${rows.filter((r) => r.rel !== 'v' && !r.writes.length && !r.reads.length && !r.mentions.filter((m) => !/deploy_check|content_sync/.test(m)).length).map((r) => r.name).join(', ') || 'none'}`)
console.log(`retire/merge but the app still writes: ${rows.filter((r) => ['retire', 'merge'].includes(r.fate) && appWrites(r).length).map((r) => r.name).join(', ') || 'none'}`)
console.log(`no owner in deploy/tables.txt (or undecided): ${unowned.join(', ') || 'none'}`)
console.log(`writable through Directus Items: ${items.filter((i) => cls[i.t]).map((i) => i.t).join(', ') || 'none'}`)
if (problems.length) { console.error('\nPROBLEMS\n' + problems.map((p) => ' - ' + p).join('\n')); process.exitCode = 1 }
else console.log('every table and view is classified')
