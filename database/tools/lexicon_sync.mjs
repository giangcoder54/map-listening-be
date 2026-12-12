// The word bank (lex_*, word_meanings) made on local -> SQL files to run on the server AFTER migrate.sh.
//
//   node database/tools/lexicon_sync.mjs                 writes database/deploy/content-lexicon.sql
//   node database/tools/lexicon_sync.mjs --meanings      also writes database/deploy/content-word-meanings.sql (148k rows, ~25 MB)
//
// Why not content_sync.mjs: it matches rows by primary key (a UUID each machine makes for itself). Here every row is
// matched by what it IS, never by its id:
//   lex_entries             (norm, homograph)
//   lex_forms               (entry, form)
//   lex_senses              (entry, ord)
//   lex_sense_translations  (sense, lang)
//   lex_occurrences         'word' kind: its entry (one per entry);  others: (owner_type, owner_id, n), or when n is empty
//                           (owner_type, owner_id, entry, surface, start_ms). owner_id points at el_lessons / il_sentences /
//                           listening_clips, which content_sync.mjs carries with their own ids: run it BEFORE this file.
//   lex_notes               (occurrence, lang)
//   word_meanings           (word, lang, ord)
// Rows are inserted or updated; nothing is deleted. A row the server's admin has marked reviewed is left alone.
// Learner tables (user_lex, lex_known, lex_suggestions, user_words) are never read.
// Each file is one transaction and ends with checks that raise (and so roll everything back) when a row did not land.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const CONTAINER = process.env.DB_CONTAINER || 'map-listening-db'
const DB = process.env.DB_NAME || 'map-listening'
const sh = (args, input) => execFileSync('docker', ['exec', '-i', CONTAINER, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'pipe'] })
const rowsOf = sql => sh(['psql', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', DB], sql).split('\n').filter(Boolean).map(l => JSON.parse(l))
const json = sql => rowsOf(`select to_jsonb(x) from (${sql}) x`)

const TAG = '$lexj$'
function insertChunks(table, rows, size = 1000) {
	let out = ''
	for (let i = 0; i < rows.length; i += size) {
		const text = JSON.stringify(rows.slice(i, i + size))
		if (text.includes(TAG)) throw new Error(`${table}: data contains ${TAG}`)
		out += `INSERT INTO ${table} SELECT * FROM jsonb_populate_recordset(null::${table}, ${TAG}${text}${TAG}::jsonb);\n`
	}
	return out
}
const temp = (name, cols) => `CREATE TEMP TABLE ${name} (${cols}) ON COMMIT DROP;\n`
const expect = (what, sql) => `DO $c$ DECLARE n int; BEGIN SELECT (${sql}) INTO n; IF n <> 0 THEN RAISE EXCEPTION '${what}: % row(s)', n; END IF; END $c$;\n`

function lexicon() {
	const entries = json(`select lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed from lex_entries order by norm, homograph`)
	const forms = json(`select e.norm, e.homograph, f.form from lex_forms f join lex_entries e on e.id = f.entry_id order by 1, 2, 3`)
	const senses = json(`select e.norm, e.homograph, s.ord, s.pos, s.gloss_en, s.example_en, s.source, s.reviewed from lex_senses s join lex_entries e on e.id = s.entry_id order by 1, 2, 3`)
	const trans = json(`select e.norm, e.homograph, s.ord, t.lang, t.short, t.meaning, t.example_tr, t.source, t.reviewed
		from lex_sense_translations t join lex_senses s on s.id = t.sense_id join lex_entries e on e.id = s.entry_id order by 1, 2, 3, 4`)
	const occ = json(`select o.id::text as oid, e.norm, e.homograph, s.ord as sense_ord, o.owner_type, o.owner_id, o.n, o.surface, o.start_ms, o.end_ms
		from lex_occurrences o join lex_entries e on e.id = o.entry_id left join lex_senses s on s.id = o.sense_id order by o.owner_type, o.owner_id, o.n, e.norm`)
	// One key per occurrence, the same one in its notes. Built here, so the server never needs a local id.
	const okey = o => o.owner_type === 'word'
		? `word|${o.norm}|${o.homograph}`
		: `${o.owner_type}|${o.owner_id}|${o.n ?? ''}|${o.norm}|${o.homograph}|${o.surface}|${o.start_ms ?? ''}`
	const byId = new Map(occ.map(o => [o.oid, okey(o)]))
	const notes = json(`select o.id::text as oid, n.lang, n.note, n.usage, n.pair from lex_notes n join lex_occurrences o on o.id = n.occurrence_id order by 1, 2`)
		.map(n => ({ okey: byId.get(n.oid), lang: n.lang, note: n.note, usage: n.usage, pair: n.pair }))
	const occRows = occ.map(o => ({ okey: okey(o), norm: o.norm, homograph: o.homograph, sense_ord: o.sense_ord, owner_type: o.owner_type, owner_id: o.owner_id, n: o.n, surface: o.surface, start_ms: o.start_ms, end_ms: o.end_ms }))
	if (new Set(occRows.map(o => o.okey)).size !== occRows.length) throw new Error('two occurrences share a key: fix the data first')

	let sql = `-- Word bank from local (${new Date().toISOString().slice(0, 10)}): ${entries.length} entries, ${senses.length} senses, ${occRows.length} occurrences, ${notes.length} notes.\n`
	sql += `-- Run after migrate.sh and content-sync.sql. One transaction, safe to run again.\nBEGIN;\n`
	sql += temp('_e', 'lemma text, norm text, homograph smallint, kind text, ipa_us text, ipa_uk text, cefr text, freq_rank int, source text, reviewed boolean')
	sql += temp('_f', 'norm text, homograph smallint, form text')
	sql += temp('_s', 'norm text, homograph smallint, ord smallint, pos text, gloss_en text, example_en text, source text, reviewed boolean')
	sql += temp('_t', 'norm text, homograph smallint, ord smallint, lang text, short text, meaning text, example_tr text, source text, reviewed boolean')
	sql += temp('_o', 'okey text, norm text, homograph smallint, sense_ord smallint, owner_type text, owner_id uuid, n smallint, surface text, start_ms int, end_ms int')
	sql += temp('_n', 'okey text, lang text, note text, usage jsonb, pair jsonb')
	for (const [t, rows] of [['_e', entries], ['_f', forms], ['_s', senses], ['_t', trans], ['_o', occRows], ['_n', notes]]) sql += insertChunks(t, rows)

	sql += `
INSERT INTO lex_entries (lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed)
	SELECT lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed FROM _e
	ON CONFLICT (norm, homograph) DO UPDATE SET lemma = EXCLUDED.lemma, kind = EXCLUDED.kind, ipa_us = EXCLUDED.ipa_us, ipa_uk = EXCLUDED.ipa_uk,
		cefr = EXCLUDED.cefr, freq_rank = EXCLUDED.freq_rank, source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, date_updated = now()
	WHERE NOT lex_entries.reviewed;

INSERT INTO lex_forms (entry_id, form) SELECT e.id, f.form FROM _f f JOIN lex_entries e ON e.norm = f.norm AND e.homograph = f.homograph
	ON CONFLICT DO NOTHING;

INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, example_en, source, reviewed)
	SELECT e.id, s.ord, s.pos, s.gloss_en, s.example_en, s.source, s.reviewed FROM _s s JOIN lex_entries e ON e.norm = s.norm AND e.homograph = s.homograph
	ON CONFLICT (entry_id, ord) DO UPDATE SET pos = EXCLUDED.pos, gloss_en = EXCLUDED.gloss_en, example_en = EXCLUDED.example_en,
		source = EXCLUDED.source, reviewed = EXCLUDED.reviewed
	WHERE NOT lex_senses.reviewed;

INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, example_tr, source, reviewed)
	SELECT s.id, t.lang, t.short, t.meaning, t.example_tr, t.source, t.reviewed
	FROM _t t JOIN lex_entries e ON e.norm = t.norm AND e.homograph = t.homograph JOIN lex_senses s ON s.entry_id = e.id AND s.ord = t.ord
	ON CONFLICT (sense_id, lang) DO UPDATE SET short = EXCLUDED.short, meaning = EXCLUDED.meaning, example_tr = EXCLUDED.example_tr,
		source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, date_updated = now()
	WHERE NOT lex_sense_translations.reviewed;

-- Occurrences: which server row is "the same" as a local one (see the top of lexicon_sync.mjs)
CREATE TEMP TABLE _om (okey text PRIMARY KEY, id uuid) ON COMMIT DROP;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, n, surface, start_ms, end_ms)
	SELECT e.id, s.id, o.owner_type, o.owner_id, o.n, o.surface, o.start_ms, o.end_ms
	FROM _o o JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	LEFT JOIN lex_senses s ON s.entry_id = e.id AND s.ord = o.sense_ord
	WHERE NOT EXISTS (SELECT 1 FROM lex_occurrences x WHERE x.entry_id = e.id AND x.owner_type = o.owner_type AND (o.owner_type = 'word'
		OR (x.owner_id = o.owner_id AND ((o.n IS NOT NULL AND x.n = o.n)
			OR (o.n IS NULL AND x.n IS NULL AND x.surface = o.surface AND x.start_ms IS NOT DISTINCT FROM o.start_ms)))))
	ON CONFLICT DO NOTHING;
INSERT INTO _om
	SELECT o.okey, x.id FROM _o o JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	JOIN lex_occurrences x ON x.entry_id = e.id AND x.owner_type = o.owner_type AND (o.owner_type = 'word'
		OR (x.owner_id = o.owner_id AND ((o.n IS NOT NULL AND x.n = o.n)
			OR (o.n IS NULL AND x.n IS NULL AND x.surface = o.surface AND x.start_ms IS NOT DISTINCT FROM o.start_ms))));
UPDATE lex_occurrences x SET sense_id = s.id, surface = o.surface, start_ms = o.start_ms, end_ms = o.end_ms
	FROM _o o JOIN _om m ON m.okey = o.okey JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	LEFT JOIN lex_senses s ON s.entry_id = e.id AND s.ord = o.sense_ord
	WHERE x.id = m.id AND (x.sense_id IS DISTINCT FROM s.id OR x.surface <> o.surface OR x.start_ms IS DISTINCT FROM o.start_ms OR x.end_ms IS DISTINCT FROM o.end_ms);

INSERT INTO lex_notes (occurrence_id, lang, note, usage, pair)
	SELECT m.id, n.lang, n.note, coalesce(n.usage, '[]'::jsonb), n.pair FROM _n n JOIN _om m ON m.okey = n.okey
	ON CONFLICT (occurrence_id, lang) DO UPDATE SET note = EXCLUDED.note, usage = EXCLUDED.usage, pair = EXCLUDED.pair, date_updated = now();

`
	sql += expect('entries missing', `SELECT count(*) FROM _e a LEFT JOIN lex_entries e ON e.norm = a.norm AND e.homograph = a.homograph WHERE e.id IS NULL`)
	sql += expect('senses missing', `SELECT count(*) FROM _s a JOIN lex_entries e ON e.norm = a.norm AND e.homograph = a.homograph LEFT JOIN lex_senses s ON s.entry_id = e.id AND s.ord = a.ord WHERE s.id IS NULL`)
	sql += expect('occurrences not placed (another word already holds that slot?)', `SELECT count(*) FROM _o WHERE okey NOT IN (SELECT okey FROM _om)`)
	sql += expect('notes without a place', `SELECT count(*) FROM _n WHERE okey NOT IN (SELECT okey FROM _om)`)
	sql += `COMMIT;\n`
	return sql
}

function meanings() {
	const rows = json(`select word, lang, ord, pos, meaning, short, example, example_tr, source, reviewed, common from word_meanings order by word, lang, ord`)
	let sql = `-- word_meanings from local (${new Date().toISOString().slice(0, 10)}): ${rows.length} rows. One transaction, safe to run again.\nBEGIN;\n`
	sql += temp('_wm', 'word text, lang text, ord int, pos text, meaning text, short text, example text, example_tr text, source text, reviewed boolean, common boolean')
	sql += insertChunks('_wm', rows, 3000)
	sql += `INSERT INTO word_meanings (word, lang, ord, pos, meaning, short, example, example_tr, source, reviewed, common)
	SELECT word, lang, ord, pos, meaning, short, example, example_tr, source, reviewed, common FROM _wm
	ON CONFLICT (word, lang, ord) DO UPDATE SET pos = EXCLUDED.pos, meaning = EXCLUDED.meaning, short = EXCLUDED.short, example = EXCLUDED.example,
		example_tr = EXCLUDED.example_tr, source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, common = EXCLUDED.common
	WHERE NOT word_meanings.reviewed;\n`
	sql += expect('word_meanings missing', `SELECT count(*) FROM _wm a LEFT JOIN word_meanings w ON w.word = a.word AND w.lang = a.lang AND w.ord = a.ord WHERE w.word IS NULL`)
	sql += `COMMIT;\n`
	return sql
}

const out = join(root, 'deploy')
const a = lexicon(); writeFileSync(join(out, 'content-lexicon.sql'), a); console.log(`content-lexicon.sql  ${(a.length / 1e6).toFixed(1)} MB`)
if (process.argv.includes('--meanings')) { const b = meanings(); writeFileSync(join(out, 'content-word-meanings.sql'), b); console.log(`content-word-meanings.sql  ${(b.length / 1e6).toFixed(1)} MB`) }
