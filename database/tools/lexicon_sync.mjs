// The word bank (lex_*, word_meanings) and the test questions' learn_items, made on local -> SQL files to run on the
// server AFTER migrate.sh and content-sync.sql.
//
//   node database/tools/lexicon_sync.mjs                 writes database/deploy/content-lexicon.sql and content-learn-tests.sql
//   node database/tools/lexicon_sync.mjs --meanings      also writes database/deploy/content-word-meanings.sql (148k rows, ~25 MB)
//
// Why not content_sync.mjs: it matches rows by primary key (a UUID each machine makes for itself). Here every row is
// matched by what it IS, never by its id:
//   lex_entries             (norm, homograph)
//   lex_forms               (entry, form)
//   lex_senses              (entry, ord)
//   lex_sense_translations  (sense, lang)
//   lex_sense_topics        (sense, topic): the topics of a meaning are replaced as a whole, except where the server's admin
//                           has saved them (lex_senses.topics_checked). The only rows ever deleted.
//   lex_occurrences         'word' kind: (entry, n), n empty for the word's first meaning, the meaning's number for the others;  others: (owner_type, owner_id, n), or when n is empty
//                           (owner_type, owner_id, entry, surface, start_ms). owner_id points at el_lessons / il_sentences /
//                           listening_clips, which content_sync.mjs carries with their own ids: run it BEFORE this file.
//                           'example' kind (a sentence of another video accepted for a meaning) is not copied: it is made again on the
//                           server from lex_example_checks, so the two never disagree
//   lex_example_checks      (sense, line): the later decision wins; a video kept for tests on the server is left out
//   lex_notes               (occurrence, lang)
//   word_meanings           (word, lang, ord)
// Other rows are inserted or updated, never deleted. A row the server's admin has marked reviewed is left alone.
// content-learn-tests.sql: the learn_items of test questions (made by the admin, not by learn_index_sync()) and their
// passages, matched by (source, source_id, source_key) and (video, start_ms, end_ms). Only NEW rows go up; calibration
// (b, uses, correct) and the state an admin set on the server are never touched.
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
	const entries = json(`select lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed, ipa_variants, ipa_source from lex_entries order by norm, homograph`)
	const forms = json(`select e.norm, e.homograph, f.form from lex_forms f join lex_entries e on e.id = f.entry_id order by 1, 2, 3`)
	const senses = json(`select e.norm, e.homograph, s.ord, s.pos, s.gloss_en, s.example_en, s.source, s.reviewed, s.cefr, s.cefr_source, s.cefr_reviewed, s.ipa_us, s.ipa_variants, s.ipa_source, s.teach,
		me.norm as m_norm, me.homograph as m_homograph, m.ord as m_ord
		from lex_senses s join lex_entries e on e.id = s.entry_id left join lex_senses m on m.id = s.merged_into left join lex_entries me on me.id = m.entry_id order by 1, 2, 3`)
	const trans = json(`select e.norm, e.homograph, s.ord, t.lang, t.short, t.meaning, t.example_tr, t.source, t.reviewed
		from lex_sense_translations t join lex_senses s on s.id = t.sense_id join lex_entries e on e.id = s.entry_id order by 1, 2, 3, 4`)
	const topics = json(`select e.norm, e.homograph, s.ord, x.topic from lex_sense_topics x join lex_senses s on s.id = x.sense_id join lex_entries e on e.id = s.entry_id order by 1, 2, 3, 4`)
	const occ = json(`select o.id::text as oid, e.norm, e.homograph, s.ord as sense_ord, o.owner_type, o.owner_id, o.n, o.surface, o.start_ms, o.end_ms,
		(select v.youtube_video_id from source_videos v where v.id = o.source_video_id) as video, o.line_id::text as line_id
		from lex_occurrences o join lex_entries e on e.id = o.entry_id left join lex_senses s on s.id = o.sense_id where o.owner_type <> 'example' order by o.owner_type, o.owner_id, o.n, e.norm`)
	const checks = json(`select e.norm, e.homograph, s.ord, c.line_id::text as line_id, c.verdict, c.checked_how, c.checked_at from lex_example_checks c join lex_senses s on s.id = c.sense_id join lex_entries e on e.id = s.entry_id order by 1, 2, 3, 4`)
	// One key per occurrence, the same one in its notes. Built here, so the server never needs a local id.
	const okey = o => o.owner_type === 'word'
		? `word|${o.norm}|${o.homograph}|${o.n ?? ''}`
		: `${o.owner_type}|${o.owner_id}|${o.n ?? ''}|${o.norm}|${o.homograph}|${o.surface}|${o.start_ms ?? ''}`
	const byId = new Map(occ.map(o => [o.oid, okey(o)]))
	const notes = json(`select o.id::text as oid, n.lang, n.note, n.usage, n.pair, n.mark from lex_notes n join lex_occurrences o on o.id = n.occurrence_id order by 1, 2`)
		.map(n => ({ okey: byId.get(n.oid), lang: n.lang, note: n.note, usage: n.usage, pair: n.pair, mark: n.mark }))
	const occRows = occ.map(o => ({ okey: okey(o), norm: o.norm, homograph: o.homograph, sense_ord: o.sense_ord, owner_type: o.owner_type, owner_id: o.owner_id, n: o.n, surface: o.surface, start_ms: o.start_ms, end_ms: o.end_ms, video: o.video, line_id: o.line_id }))
	if (new Set(occRows.map(o => o.okey)).size !== occRows.length) throw new Error('two occurrences share a key: fix the data first')

	let sql = `-- Word bank from local (${new Date().toISOString().slice(0, 10)}): ${entries.length} entries, ${senses.length} senses, ${occRows.length} occurrences, ${notes.length} notes.\n`
	sql += `-- Run after migrate.sh and content-sync.sql. One transaction, safe to run again.\nBEGIN;\n`
	sql += temp('_e', 'lemma text, norm text, homograph smallint, kind text, ipa_us text, ipa_uk text, cefr text, freq_rank int, source text, reviewed boolean, ipa_variants text[], ipa_source text')
	sql += temp('_f', 'norm text, homograph smallint, form text')
	sql += temp('_s', 'norm text, homograph smallint, ord smallint, pos text, gloss_en text, example_en text, source text, reviewed boolean, cefr text, cefr_source text, cefr_reviewed boolean, ipa_us text, ipa_variants text[], ipa_source text, teach boolean, m_norm text, m_homograph smallint, m_ord smallint')
	sql += temp('_t', 'norm text, homograph smallint, ord smallint, lang text, short text, meaning text, example_tr text, source text, reviewed boolean')
	sql += temp('_st', 'norm text, homograph smallint, ord smallint, topic text')
	sql += temp('_o', 'okey text, norm text, homograph smallint, sense_ord smallint, owner_type text, owner_id uuid, n smallint, surface text, start_ms int, end_ms int, video text, line_id uuid')
	sql += temp('_n', 'okey text, lang text, note text, usage jsonb, pair jsonb, mark text')
	sql += temp('_x', 'norm text, homograph smallint, ord smallint, line_id uuid, verdict text, checked_how text, checked_at timestamptz')
	for (const [t, rows] of [['_x', checks], ['_e', entries], ['_f', forms], ['_s', senses], ['_t', trans], ['_st', topics], ['_o', occRows], ['_n', notes]]) sql += insertChunks(t, rows)

	sql += `
INSERT INTO lex_entries (lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed, ipa_variants, ipa_source)
	SELECT lemma, norm, homograph, kind, ipa_us, ipa_uk, cefr, freq_rank, source, reviewed, ipa_variants, ipa_source FROM _e
	ON CONFLICT (norm, homograph) DO UPDATE SET lemma = EXCLUDED.lemma, kind = EXCLUDED.kind, ipa_us = EXCLUDED.ipa_us, ipa_uk = EXCLUDED.ipa_uk,
		cefr = EXCLUDED.cefr, freq_rank = EXCLUDED.freq_rank, ipa_variants = EXCLUDED.ipa_variants, ipa_source = EXCLUDED.ipa_source, source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, date_updated = now()
	WHERE NOT lex_entries.reviewed;

INSERT INTO lex_forms (entry_id, form) SELECT e.id, f.form FROM _f f JOIN lex_entries e ON e.norm = f.norm AND e.homograph = f.homograph
	ON CONFLICT DO NOTHING;

INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, example_en, source, reviewed, cefr, cefr_source, cefr_reviewed, ipa_us, ipa_variants, ipa_source, teach)
	SELECT e.id, s.ord, s.pos, s.gloss_en, s.example_en, s.source, s.reviewed, s.cefr, s.cefr_source, s.cefr_reviewed, s.ipa_us, s.ipa_variants, s.ipa_source, s.teach FROM _s s JOIN lex_entries e ON e.norm = s.norm AND e.homograph = s.homograph
	ON CONFLICT (entry_id, ord) DO UPDATE SET pos = EXCLUDED.pos, gloss_en = EXCLUDED.gloss_en, example_en = EXCLUDED.example_en,
		source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, ipa_us = EXCLUDED.ipa_us, ipa_variants = EXCLUDED.ipa_variants, ipa_source = EXCLUDED.ipa_source,
		teach = EXCLUDED.teach, merged_into = CASE WHEN EXCLUDED.teach THEN NULL ELSE lex_senses.merged_into END,
		-- A level the server's admin set is not taken away
		cefr = CASE WHEN lex_senses.cefr_reviewed THEN lex_senses.cefr ELSE EXCLUDED.cefr END,
		cefr_source = CASE WHEN lex_senses.cefr_reviewed THEN lex_senses.cefr_source ELSE EXCLUDED.cefr_source END,
		cefr_reviewed = lex_senses.cefr_reviewed OR EXCLUDED.cefr_reviewed
	WHERE NOT lex_senses.reviewed;
-- Which meaning a merged one belongs to, once every meaning is there
UPDATE lex_senses x SET merged_into = m.id
	FROM _s a JOIN lex_entries e ON e.norm = a.norm AND e.homograph = a.homograph
	LEFT JOIN lex_entries me ON me.norm = a.m_norm AND me.homograph = a.m_homograph LEFT JOIN lex_senses m ON m.entry_id = me.id AND m.ord = a.m_ord
	WHERE x.entry_id = e.id AND x.ord = a.ord AND NOT x.reviewed AND NOT x.teach AND x.merged_into IS DISTINCT FROM m.id;

INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, example_tr, source, reviewed)
	SELECT s.id, t.lang, t.short, t.meaning, t.example_tr, t.source, t.reviewed
	FROM _t t JOIN lex_entries e ON e.norm = t.norm AND e.homograph = t.homograph JOIN lex_senses s ON s.entry_id = e.id AND s.ord = t.ord
	ON CONFLICT (sense_id, lang) DO UPDATE SET short = EXCLUDED.short, meaning = EXCLUDED.meaning, example_tr = EXCLUDED.example_tr,
		source = EXCLUDED.source, reviewed = EXCLUDED.reviewed, date_updated = now()
	WHERE NOT lex_sense_translations.reviewed;

DELETE FROM lex_sense_topics x USING _s a, lex_entries e, lex_senses s
	WHERE e.norm = a.norm AND e.homograph = a.homograph AND s.entry_id = e.id AND s.ord = a.ord AND x.sense_id = s.id AND NOT s.topics_checked;
INSERT INTO lex_sense_topics (sense_id, topic)
	SELECT s.id, t.topic FROM _st t JOIN lex_entries e ON e.norm = t.norm AND e.homograph = t.homograph JOIN lex_senses s ON s.entry_id = e.id AND s.ord = t.ord
	WHERE NOT s.topics_checked ON CONFLICT DO NOTHING;

-- Occurrences: which server row is "the same" as a local one (see the top of lexicon_sync.mjs)
CREATE TEMP TABLE _om (okey text PRIMARY KEY, id uuid) ON COMMIT DROP;
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, n, surface, start_ms, end_ms)
	SELECT e.id, s.id, o.owner_type, o.owner_id, o.n, o.surface, o.start_ms, o.end_ms
	FROM _o o JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	LEFT JOIN lex_senses s ON s.entry_id = e.id AND s.ord = o.sense_ord
	WHERE NOT EXISTS (SELECT 1 FROM lex_occurrences x WHERE x.entry_id = e.id AND x.owner_type = o.owner_type AND ((o.owner_type = 'word' AND x.n IS NOT DISTINCT FROM o.n)
		OR (o.owner_type <> 'word' AND x.owner_id = o.owner_id AND ((o.n IS NOT NULL AND x.n = o.n)
			OR (o.n IS NULL AND x.n IS NULL AND x.surface = o.surface AND x.start_ms IS NOT DISTINCT FROM o.start_ms)))))
	ON CONFLICT DO NOTHING;
INSERT INTO _om
	SELECT o.okey, x.id FROM _o o JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	JOIN lex_occurrences x ON x.entry_id = e.id AND x.owner_type = o.owner_type AND ((o.owner_type = 'word' AND x.n IS NOT DISTINCT FROM o.n)
		OR (o.owner_type <> 'word' AND x.owner_id = o.owner_id AND ((o.n IS NOT NULL AND x.n = o.n)
			OR (o.n IS NULL AND x.n IS NULL AND x.surface = o.surface AND x.start_ms IS NOT DISTINCT FROM o.start_ms))));
UPDATE lex_occurrences x SET sense_id = s.id, surface = o.surface, start_ms = o.start_ms, end_ms = o.end_ms
	FROM _o o JOIN _om m ON m.okey = o.okey JOIN lex_entries e ON e.norm = o.norm AND e.homograph = o.homograph
	LEFT JOIN lex_senses s ON s.entry_id = e.id AND s.ord = o.sense_ord
	WHERE x.id = m.id AND (x.sense_id IS DISTINCT FROM s.id OR x.surface <> o.surface OR x.start_ms IS DISTINCT FROM o.start_ms OR x.end_ms IS DISTINCT FROM o.end_ms);

-- A word's own clip: the video is found by its YouTube id (local ids differ)
UPDATE lex_occurrences x SET source_video_id = v.id, start_ms = o.start_ms, end_ms = o.end_ms,
		line_id = (SELECT l.id FROM video_lines l WHERE l.id = o.line_id)
	FROM _o o JOIN _om m ON m.okey = o.okey JOIN source_videos v ON v.youtube_video_id = o.video
	WHERE x.id = m.id AND EXISTS (SELECT 1 FROM video_lines l WHERE l.id = o.line_id);

-- Sentences of other videos: what was decided, then the places themselves (as lib/wordExamples.ts saveExampleCheck makes them)
INSERT INTO lex_example_checks (sense_id, line_id, verdict, checked_how, checked_at)
	SELECT s.id, x.line_id, x.verdict, x.checked_how, x.checked_at FROM _x x JOIN lex_entries e ON e.norm = x.norm AND e.homograph = x.homograph
	JOIN lex_senses s ON s.entry_id = e.id AND s.ord = x.ord JOIN video_lines l ON l.id = x.line_id
	ON CONFLICT (sense_id, line_id) DO UPDATE SET verdict = EXCLUDED.verdict, checked_how = EXCLUDED.checked_how, checked_at = EXCLUDED.checked_at, checked_by = NULL
	WHERE EXCLUDED.checked_at IS NOT NULL AND (lex_example_checks.checked_at IS NULL OR lex_example_checks.checked_at < EXCLUDED.checked_at);
DELETE FROM lex_occurrences o WHERE o.owner_type = 'example'
	AND NOT EXISTS (SELECT 1 FROM lex_example_checks c WHERE c.sense_id = o.sense_id AND c.line_id = o.line_id AND c.verdict = 'use');
INSERT INTO lex_occurrences (entry_id, sense_id, owner_type, owner_id, line_id, surface, source_video_id, start_ms, end_ms)
	SELECT e.id, s.id, 'example', l.id, l.id, e.lemma, l.source_video_id, l.start_ms, l.end_ms
	FROM lex_example_checks c JOIN lex_senses s ON s.id = c.sense_id JOIN lex_entries e ON e.id = s.entry_id JOIN video_lines l ON l.id = c.line_id
	WHERE c.verdict = 'use' AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.owner_type = 'example' AND o.sense_id = c.sense_id AND o.line_id = c.line_id)
		AND NOT EXISTS (SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = l.source_video_id AND u.pool = 'test')
		AND NOT EXISTS (SELECT 1 FROM video_content_pool p WHERE p.video_id = l.source_video_id AND p.pool = 'test');

INSERT INTO lex_notes (occurrence_id, lang, note, usage, pair, mark)
	SELECT m.id, n.lang, n.note, coalesce(n.usage, '[]'::jsonb), n.pair, n.mark FROM _n n JOIN _om m ON m.okey = n.okey
	ON CONFLICT (occurrence_id, lang) DO UPDATE SET note = EXCLUDED.note, usage = EXCLUDED.usage, pair = EXCLUDED.pair, mark = EXCLUDED.mark, date_updated = now();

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

function learnTests() {
	const items = json(`select p.source_video_id, p.start_ms, p.end_ms, p.level as p_level, p.accent, p.wpm, p.topic, p.pool,
		i.source, i.source_id, i.source_key, i.family, i.skill_id, i.format, i.level, i.b, i.state, i.active, i.reviewed, i.answer_hash
		from learn_items i join learn_passages p on p.id = i.passage_id where i.source = 'test_question' order by 1, 2, 3, i.source_id`)
	let sql = `-- learn_items of test questions from local (${new Date().toISOString().slice(0, 10)}): ${items.length} rows, new rows only. One transaction, safe to run again.\nBEGIN;\n`
	sql += temp('_li', 'source_video_id uuid, start_ms int, end_ms int, p_level smallint, accent text, wpm smallint, topic text, pool text, source text, source_id uuid, source_key text, family text, skill_id uuid, format text, level smallint, b real, state text, active boolean, reviewed boolean, answer_hash text')
	sql += insertChunks('_li', items)
	sql += `INSERT INTO learn_passages (source_video_id, start_ms, end_ms, level, accent, wpm, topic, pool)
	SELECT DISTINCT ON (source_video_id, start_ms, end_ms) source_video_id, start_ms, end_ms, p_level, accent, wpm, topic, pool FROM _li
	ORDER BY source_video_id, start_ms, end_ms
	ON CONFLICT (source_video_id, start_ms, end_ms) DO NOTHING;
INSERT INTO learn_items (passage_id, source, source_id, source_key, family, skill_id, format, level, b, state, active, reviewed, answer_hash)
	SELECT p.id, l.source, l.source_id, l.source_key, l.family, l.skill_id, l.format, l.level, l.b, l.state, l.active, l.reviewed, l.answer_hash
	FROM _li l JOIN learn_passages p ON p.source_video_id = l.source_video_id AND p.start_ms = l.start_ms AND p.end_ms = l.end_ms
	ON CONFLICT (source, source_id, source_key) DO NOTHING;
`
	sql += expect('test items not on the server (is the question there? run content-sync.sql first)', `SELECT count(*) FROM _li l LEFT JOIN learn_items i ON i.source = l.source AND i.source_id = l.source_id AND i.source_key = l.source_key WHERE i.id IS NULL`)
	return sql + 'COMMIT;\n'
}

const out = join(root, 'deploy')
const a = lexicon(); writeFileSync(join(out, 'content-lexicon.sql'), a); console.log(`content-lexicon.sql  ${(a.length / 1e6).toFixed(1)} MB`)
const c = learnTests(); writeFileSync(join(out, 'content-learn-tests.sql'), c); console.log(`content-learn-tests.sql  ${(c.length / 1e6).toFixed(1)} MB`)
if (process.argv.includes('--meanings')) { const b = meanings(); writeFileSync(join(out, 'content-word-meanings.sql'), b); console.log(`content-word-meanings.sql  ${(b.length / 1e6).toFixed(1)} MB`) }
