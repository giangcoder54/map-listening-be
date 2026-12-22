// Data quality counts for the clean-up (quality.sql), read only, counts only.
//   node quality.mjs                     print them
//   node quality.mjs --save FILE.json    also keep them, to compare a later run with
//   node quality.mjs --against FILE.json what changed since then
//   node quality.mjs --gate 1            exit 1 when a check of phase 1 has not reached its goal
//                                        (1B: words a person still has to write or hear; phase 1 is closed when 1 and 1B both pass)
// DB_CONTAINER picks another database container (default map-listening-db).
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const sql = readFileSync(new URL('./quality.sql', import.meta.url), 'utf8')
const rows = JSON.parse(execFileSync('docker', ['exec', '-i', '-e', 'PGOPTIONS=-c default_transaction_read_only=on -c statement_timeout=120000', process.env.DB_CONTAINER || 'map-listening-db',
	'sh', '-c', 'psql -X -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], { input: `SELECT json_agg(x) FROM (${sql}) x;`, maxBuffer: 1 << 26 }).toString())
const opt = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const old = opt('--against') && Object.fromEntries(JSON.parse(readFileSync(opt('--against'), 'utf8')).rows.map((r) => [r.code, r.n]))
for (const r of rows) console.log(`${r.phase} ${r.code} ${String(r.n).padStart(7)}${old ? ` (${String(old[r.code] ?? 'new').padStart(7)})` : ''}  goal ${r.goal.padEnd(2)} ${r.what}`)
if (opt('--save')) writeFileSync(opt('--save'), JSON.stringify({ when: new Date().toISOString(), rows }, null, 1))
const gate = opt('--gate')
if (gate) {
	const bad = rows.filter((r) => r.phase === gate && r.goal !== '-' && Number(r.n) !== Number(r.goal))
	if (bad.length) { console.error(`phase ${gate} is not done: ${bad.map((r) => `${r.code} = ${r.n}`).join(', ')}`); process.exitCode = 1 } else console.log(`phase ${gate}: every goal reached`)
}
