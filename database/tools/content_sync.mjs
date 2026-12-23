// Content made on local since the last deploy -> one SQL file to run on the server (database/deploy/content-sync.sql).
//
// base    = what the server got at the last deploy (--base dump, then --cleanup, then deploy/migration-order.txt)
// local   = the local database
// The file holds only the rows local added or changed since base, and deletes nothing but replaced sentence lines:
//   new row      INSERT ... ON CONFLICT DO NOTHING
//   changed row  UPDATE only while the server still holds the base values (an edit made on the server wins, with a warning)
// It is then rehearsed twice on a copy (--server dump, a fresh one from the server; default: the base).
// The file is written only when the rehearsal leaves no video with two sentence lines over the same moment
// that local does not have (the same line under two ids, or both sides cut it their own way).
//
//   node database/tools/content_sync.mjs --base D:/backup-server/to-upload/db-merged.dump \
//        --cleanup D:/backup-server/to-upload/cleanup-test-data.sql [--server D:/backup-server/<new>/db.dump]
//
// Needs the local map-listening-db container. Makes and drops the databases sync_base and sync_server.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Content only, parents before children. Never learner activity, accounts, orders or Kim cương.
// Left out on purpose: xu_packs (local holds Polar sandbox ids), dyk_schedule (the server picks its own days).
const TABLES = [
	'video_topics', 'video_topic_translations', 'channel_tags',
	'source_videos', 'video_tags', 'video_lines', 'video_lines_partial', 'video_line_translations',
	'listening_groups', 'listening_groups_translations', 'listening_skills', 'listening_skills_translations',
	'listening_lessons', 'listening_lessons_translations', 'listening_clips', 'listening_clip_lines',
	'el_lessons', 'el_segments', 'el_questions', 'el_notes', 'el_translations', 'el_spare_questions',
	'il_lessons', 'il_sentences', 'il_translations',
	// Grammar patterns and where they are heard, notes on spoken lines (2027-04-27)
	'grammar_patterns', 'grammar_pattern_translations', 'grammar_pattern_places', 'line_notes', 'line_note_translations',
	'phrases', 'phrases_translations', 'phrase_clips', 'practice_videos',
	// Where each question's answer is spoken (2027-03-05): lines first, then the questions that point at them
	'question_lines',
	// Questions a person listened to (2027-04-11)
	'sound_checks',
	'review_quotes', 'review_quote_translations', 'dyk_cards', 'dyk_translations',
	// Level system content (2026-12-12): questions of the listening / weekly test, clip questions, clips hidden from the bank
	'listening_clip_questions', 'practice_hidden_clips', 'test_questions', 'test_question_translations',
]
// Counted from what learners do: the server keeps its own
// Lines and their translations: each database stamps its own times when the migrations make them
const SKIP_COLUMNS = {
	listening_lessons: ['learners_count'],
	il_lessons: ['plays', 'starts'],
	el_lessons: ['plays', 'starts'],
	video_lines: ['date_created', 'date_updated'],
	video_line_translations: ['date_created', 'date_updated'],
}
// Counters (a subset of the above) are not sent with a new row either: the server's starts at its default
const COUNTERS = ['learners_count', 'plays', 'starts']

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : null }
if (!arg('base')) throw new Error('--base <dump> is required')

const CONTAINER = 'map-listening-db'
const sh = (script, input) => execFileSync('docker', ['exec', '-i', CONTAINER, 'sh', '-c', script], { input, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'pipe'] })
const LOCAL = '"$POSTGRES_DB"'
const query = (db, sql) => sh(`psql -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d ${db}`, sql).split('\n').filter(Boolean)
const run = (db, sql) => {
	const r = spawnSync('docker', ['exec', '-i', CONTAINER, 'sh', '-c', `psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d ${db}`], { input: sql, encoding: 'utf8', maxBuffer: 1 << 30 })
	if (r.status !== 0) throw new Error(`${db}: ${r.stderr.split('\n').filter(l => /ERROR|DETAIL/.test(l)).join('\n')}`)
	return r.stderr.split('\n').filter(l => l.includes('WARNING'))
}
const drop = db => sh(`psql -q -U "$POSTGRES_USER" -d postgres -c "drop database if exists ${db}"`)

/** A server copy as it will be after the migrations: what the data file runs on */
function build(db, dump, cleanup) {
	drop(db)
	sh(`psql -q -U "$POSTGRES_USER" -d postgres -c "create database ${db}"`)
	sh(`pg_restore --no-owner -U "$POSTGRES_USER" -d ${db}`, readFileSync(dump))
	if (cleanup) run(db, readFileSync(cleanup, 'utf8'))
	for (const file of readFileSync(join(root, 'deploy/migration-order.txt'), 'utf8').split(/\r?\n/).filter(Boolean)) {
		// A fresh server dump may already have some of them: those files are written to run again or to fail whole
		try { run(db, readFileSync(join(root, 'migrations', file), 'utf8')) }
		catch (e) { console.log(`  migration ${file} not applied on ${db}: ${e.message.split('\n')[1] || e.message}`) }
	}
}

const primaryKey = (db, t) => query(db, `select a.attname from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey)
	where i.indrelid='${t}'::regclass and i.indisprimary order by a.attnum;`)
const columns = (db, t) => query(db, `select column_name from information_schema.columns where table_schema='public' and table_name='${t}' and is_generated='NEVER' order by ordinal_position;`)
const rows = (db, t, key) => new Map(query(db, `select to_jsonb(t) from "${t}" t;`).map(line => { const r = JSON.parse(line); return [JSON.stringify(key.map(k => r[k])), r] }))

function diff(from, to) {
	const out = []
	for (const t of TABLES) {
		const key = primaryKey(to, t)
		if (!key.length) throw new Error(`${t} has no primary key`)
		const cols = columns(to, t)
		const missing = cols.filter(c => !columns(from, t).includes(c))
		if (missing.length) throw new Error(`${t}: the server copy lacks ${missing.join(', ')} (a migration is missing from migration-order.txt)`)
		const before = rows(from, t, key), after = rows(to, t, key)
		const added = [], changed = []
		for (const [id, row] of after) {
			const old = before.get(id)
			if (!old) { added.push(row); continue }
			const d = cols.filter(c => !(SKIP_COLUMNS[t] || []).includes(c) && JSON.stringify(row[c]) !== JSON.stringify(old[c]))
			if (d.length) changed.push({ row, old, cols: d })
		}
		const gone = [...before.keys()].filter(id => !after.has(id))
		if (added.length || changed.length || gone.length) out.push({ t, key, cols, added, changed, gone, goneRows: gone.map(id => before.get(id)) })
	}
	return out
}

const literal = value => {
	const s = JSON.stringify(value)
	if (s.includes('$sync$') || s.includes('$do$')) throw new Error('a row holds the quoting mark')
	return `$sync$${s}$sync$`
}
const names = list => list.map(c => `"${c}"`).join(', ')

/** Pairs of sentence lines of one video saying the same moment: the middle of one falls inside the other */
const overlaps = db => query(db, `select a.id || ' ' || b.id || '|' || sv.youtube_video_id || '|' || a.start_ms || '|' || a.text
	from video_lines a join video_lines b on b.source_video_id = a.source_video_id and b.kind = 'sentence' and b.id <> a.id
		and (a.start_ms + a.end_ms) / 2 >= b.start_ms and (a.start_ms + a.end_ms) / 2 < b.end_ms
	join source_videos sv on sv.id = a.source_video_id
	where a.kind = 'sentence';`)

function toSql(changes) {
	const out = ['-- Made by database/tools/content_sync.mjs. Content only; deletes only replaced sentence lines nothing uses and re-cut segments of draft Extensive lessons; safe to run twice.', '\\set ON_ERROR_STOP on', "set client_encoding = 'UTF8';", 'begin;']
	// Extensive segments local removed (a draft lesson cut again): the new ones carry the same (lesson_id, n), so the
	// old ones must go first or the inserts are skipped and their questions fail. Only while the lesson is still a draft
	// on the server, the segment is as in base and no question of the server hangs on it.
	const segs = changes.find(c => c.t === 'el_segments')
	const recut = (segs?.goneRows || []).map(({ id, lesson_id, n, start_ms, end_ms }) => ({ id, lesson_id, n, start_ms, end_ms }))
	if (recut.length) {
		out.push(`\n-- el_segments: ${recut.length} re-cut on local (draft lessons)`)
		out.push(`delete from el_segments t using jsonb_populate_recordset(null::el_segments, ${literal(recut)}::jsonb) o
  where t.id = o.id and (t.lesson_id, t.n, t.start_ms, t.end_ms) = (o.lesson_id, o.n, o.start_ms, o.end_ms)
    and exists (select 1 from el_lessons l where l.id = t.lesson_id and l.status = 'draft')
    and not exists (select 1 from el_questions q where q.segment_id = t.id);`)
	}
	for (const { t, key, cols, added, changed } of changes.filter(c => c.added.length || c.changed.length)) {
		out.push(`\n-- ${t}: ${added.length} new, ${changed.length} changed`)
		const sent = cols.filter(c => !COUNTERS.includes(c))
		for (let i = 0; i < added.length; i += 500) {
			out.push(`insert into "${t}" (${names(sent)}) select ${names(sent)} from jsonb_populate_recordset(null::"${t}", ${literal(added.slice(i, i + 500))}::jsonb) on conflict do nothing;`)
		}
		for (const c of changed) {
			const where = key.map(k => `t."${k}" = n."${k}"`).join(' and ')
			const same = rec => c.cols.map(k => `t."${k}"::text is not distinct from ${rec}."${k}"::text`).join(' and ')
			out.push(`do $do$ begin
  update "${t}" t set ${c.cols.map(k => `"${k}" = n."${k}"`).join(', ')}
    from jsonb_populate_record(null::"${t}", ${literal(c.row)}::jsonb) n, jsonb_populate_record(null::"${t}", ${literal(c.old)}::jsonb) o
    where ${where} and ${same('o')};
  if not found and not exists (select 1 from "${t}" t, jsonb_populate_record(null::"${t}", ${literal(c.row)}::jsonb) n where ${where} and ${same('n')}) then
    raise warning '${t} ${key.map(k => String(c.row[k]).replace(/'/g, "''")).join(' ')}: changed on the server (or gone), left as it is';
  end if;
end $do$;`)
		}
		// Numbered ids copied from local must not be handed out again
		for (const k of key) {
			out.push(`select setval(s, greatest((select max("${k}"::text::bigint) from "${t}"), 1)) from (select pg_get_serial_sequence('${t}', '${k}') s) x where s is not null;`)
		}
	}
	// The one delete: a sentence line local replaced (a sentence re-timed or re-cut) would stay beside its
	// successor. Only while the server holds it as in base, no sentence or clip uses it and no person translated it.
	const lines = changes.find(c => c.t === 'video_lines')
	const replaced = (lines?.goneRows || []).filter(r => r.kind === 'sentence')
		.map(({ id, text, start_ms, end_ms }) => ({ id, text, start_ms, end_ms }))
	if (replaced.length) {
		out.push(`\n-- video_lines: ${replaced.length} replaced on local`)
		out.push(`delete from video_lines t using jsonb_populate_recordset(null::video_lines, ${literal(replaced)}::jsonb) o
  where t.id = o.id and t.kind = 'sentence' and (t.text, t.start_ms, t.end_ms) = (o.text, o.start_ms, o.end_ms)
    and not exists (select 1 from il_sentences s where s.line_id = t.id)
    and not exists (select 1 from diag_items d where d.line_id = t.id)
    and not exists (select 1 from diag_question_lines d where d.line_id = t.id)
    and not exists (select 1 from listening_clip_lines c where c.line_id = t.id)
    and not exists (select 1 from video_line_translations v where v.line_id = t.id and v.origin = 'human');`)
	}
	// Local wins on the sentence lines of every video local added sentence lines to: the server copy of those
	// videos was made by the migrations from older data (lessons exported before the lines were cut), so the
	// same sentences stand there at other moments. Local lines and their translations go up as they are,
	// server sentences that point at a line local does not have move to the local line at the same moment,
	// and the server's other sentence lines of those videos go.
	const videos = [...new Set((lines?.added || []).filter(r => r.kind === 'sentence').map(r => r.source_video_id))]
	if (videos.length) {
		const list = videos.map(v => `'${v}'`).join(',')
		const lineCols = columns(LOCAL, 'video_lines').filter(c => c !== 'date_created')
		const trCols = columns(LOCAL, 'video_line_translations').filter(c => c !== 'date_created')
		const localLines = query(LOCAL, `select to_jsonb(t) from video_lines t where kind = 'sentence' and source_video_id in (${list});`).map(l => JSON.parse(l))
		const localTr = query(LOCAL, `select to_jsonb(t) from video_line_translations t join video_lines l on l.id = t.line_id where l.kind = 'sentence' and l.source_video_id in (${list});`).map(l => JSON.parse(l))
		const upd = cols => cols.filter(c => c !== 'id').map(c => `"${c}" = excluded."${c}"`).join(', ')
		out.push(`\n-- local wins: sentence lines of ${videos.length} video(s), ${localLines.length} lines, ${localTr.length} translations`)
		for (let i = 0; i < localLines.length; i += 500) {
			out.push(`insert into video_lines (${names(lineCols)}) select ${names(lineCols)} from jsonb_populate_recordset(null::video_lines, ${literal(localLines.slice(i, i + 500))}::jsonb)
  on conflict (id) do update set ${upd(lineCols)};`)
		}
		out.push(`create temp table _keep on commit drop as select id from jsonb_populate_recordset(null::video_lines, ${literal(localLines.map(({ id }) => ({ id })))}::jsonb);`)
		out.push(`update il_sentences s set line_id = (
    select k.id from video_lines k join _keep using (id)
    where k.source_video_id = o.source_video_id and k.kind = 'sentence'
      and (o.start_ms + o.end_ms) / 2 >= k.start_ms and (o.start_ms + o.end_ms) / 2 < k.end_ms
    order by k.start_ms limit 1)
  from video_lines o
  where o.id = s.line_id and o.kind = 'sentence' and o.source_video_id in (${list}) and o.id not in (select id from _keep);`)
		// Test phrases (diag_items belong to the server) follow their line the same way; one with no line at that moment keeps its
		// line, which then stays (see the delete below), so a test never loses its audio in a sync
		out.push(`update diag_items d set line_id = (
    select k.id from video_lines k join _keep using (id)
    where k.source_video_id = o.source_video_id and k.kind = 'sentence'
      and (o.start_ms + o.end_ms) / 2 >= k.start_ms and (o.start_ms + o.end_ms) / 2 < k.end_ms
    order by k.start_ms limit 1)
  from video_lines o
  where o.id = d.line_id and o.kind = 'sentence' and o.source_video_id in (${list}) and o.id not in (select id from _keep)
    and exists (select 1 from video_lines k join _keep using (id)
      where k.source_video_id = o.source_video_id and k.kind = 'sentence' and (o.start_ms + o.end_ms) / 2 >= k.start_ms and (o.start_ms + o.end_ms) / 2 < k.end_ms);`)
		// A line that holds a question's answer cannot go while the question points at it: those rows are dropped here and
		// local's own rows for the same questions are put back once the lines are in place
		const localQl = query(LOCAL, `select to_jsonb(k) from question_lines k join video_lines l on l.id = k.line_id where l.source_video_id in (${list});`).map(l => JSON.parse(l))
		// Answer lines of the test passages (diag_question_lines belong to the server) follow their line the same way
		out.push(`update diag_question_lines d set line_id = k.id
  from video_lines o, video_lines k join _keep using (id)
  where o.id = d.line_id and o.kind = 'sentence' and o.source_video_id in (${list}) and o.id not in (select id from _keep)
    and k.source_video_id = o.source_video_id and k.kind = 'sentence' and (o.start_ms + o.end_ms) / 2 >= k.start_ms and (o.start_ms + o.end_ms) / 2 < k.end_ms
    and not exists (select 1 from diag_question_lines e where e.question_id = d.question_id and e.line_id = k.id);`)
		out.push(`delete from question_lines where line_id in (select id from video_lines where kind = 'sentence' and source_video_id in (${list}) and id not in (select id from _keep));`)
		out.push(`delete from video_lines where kind = 'sentence' and source_video_id in (${list}) and id not in (select id from _keep) and id not in (select line_id from diag_items where line_id is not null) and id not in (select line_id from diag_question_lines);`)
		if (localQl.length) {
			const keys = [...new Map(localQl.map(r => [r.source + r.source_id, { source: r.source, source_id: r.source_id }])).values()]
			out.push(`delete from question_lines k using jsonb_populate_recordset(null::question_lines, ${literal(keys)}::jsonb) o where k.source = o.source and k.source_id = o.source_id;`)
			for (let i = 0; i < localQl.length; i += 500) {
				out.push(`insert into question_lines select * from jsonb_populate_recordset(null::question_lines, ${literal(localQl.slice(i, i + 500))}::jsonb) on conflict do nothing;`)
			}
		}
		for (let i = 0; i < localTr.length; i += 500) {
			out.push(`insert into video_line_translations (${names(trCols)}) select ${names(trCols)} from jsonb_populate_recordset(null::video_line_translations, ${literal(localTr.slice(i, i + 500))}::jsonb)
  on conflict (line_id, languages_code) do update set ${upd(trCols)};`)
		}
	}
	out.push('commit;', '')
	return out.join('\n')
}

try {
	console.log('Building the base (what the server got)...')
	build('sync_base', arg('base'), arg('cleanup'))
	const changes = diff('sync_base', LOCAL)
	console.log('\nChanged on local since then:')
	for (const c of changes) console.log(`  ${c.t.padEnd(28)} new ${c.added.length}, changed ${c.changed.length}${c.gone.length ? `, removed on local ${c.gone.length} (NOT removed on the server${c.t === 'video_lines' ? ', except replaced sentence lines nothing uses' : ''})` : ''}`)
	const sql = toSql(changes)
	const file = join(root, 'deploy/content-sync.sql')
	console.log('\nRehearsal...')
	build('sync_server', arg('server') || arg('base'), arg('server') ? null : arg('cleanup'))
	for (const go of [1, 2]) {
		const warnings = run('sync_server', sql)
		console.log(`  run ${go}: OK, ${warnings.length} row(s) left as on the server`)
		for (const w of warnings) console.log('    ' + w.replace(/^.*WARNING:\s*/, ''))
	}
	// Every row the file carries is now on the server copy as it is on local
	let bad = 0
	for (const c of changes) {
		const server = rows('sync_server', c.t, c.key)
		const wrong = (row, cols) => { const s = server.get(JSON.stringify(c.key.map(k => row[k]))); return !s || cols.some(k => !(SKIP_COLUMNS[c.t] || []).includes(k) && JSON.stringify(s[k]) !== JSON.stringify(row[k])) }
		const n = c.added.filter(r => wrong(r, c.cols)).length + c.changed.filter(x => wrong(x.row, x.cols)).length
		if (n) console.log(`  ${c.t}: ${n} row(s) differ from local`)
		bad += n
	}
	console.log(bad ? `  ${bad} row(s) differ` : '  every row sent now matches local')

	const known = new Set(overlaps(LOCAL).map(l => l.split('|')[0]))
	const doubled = overlaps('sync_server').filter(l => !known.has(l.split('|')[0]))
	if (doubled.length) {
		console.error(`\nSTOPPED: ${doubled.length} pair(s) of sentence lines would be doubled on the server. ${file} was NOT written.`)
		for (const l of doubled.slice(0, process.argv.includes('--keep') ? Infinity : 20)) console.error('  ' + l.split('|').slice(1).join('  '))
		process.exitCode = 1
	}
	else {
		writeFileSync(file, sql)
		console.log(`\nWritten: ${file} (${(Buffer.byteLength(sql) / 1024).toFixed(0)} KB)`)
	}
}
finally {
	// --keep leaves both copies to look into (drop them by hand after)
	if (!process.argv.includes('--keep')) { drop('sync_base'); drop('sync_server') }
}
