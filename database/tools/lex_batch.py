"""One batch of reviewed words from the workbook -> the SQL that writes it, and the SQL that takes it back.

  python database/tools/lex_batch.py <workbook.xlsx> <sheet> <name>
     writes database/content/<name>.sql and <name>.undo.sql. Reads the local database, changes nothing.

Only the texts, levels, pronunciations and marks of the meanings in the sheet are written (standard: web
docs/chuan-du-lieu-tu-vung.md). No row is deleted: a merged meaning ("GỘP n", or "GỘP <word>") keeps its row, its text and everything
linked to it, and points at the one kept. "BỎ" (a free combination, not a word) keeps its row and is not taught. A row whose id is
"(nghĩa mới)" adds a meaning. "Loại đề xuất" is the kind of the word, "Chủ đề đề xuất: x" in the note a topic to add. Words the sheet does not change are left out. Stops when an English definition breaks
the house style (definition_faults).

The undo goes word by word: a word is put back whole, or left whole when anything of it was edited since (named in a notice). It
removes only the places and meanings this batch made, and keeps one that a learner, a report or the team has used. What learners did is never
touched. Two batches over the same words are undone last one first.
"""
import json, re, subprocess, sys, uuid
from pathlib import Path

root = Path(__file__).resolve().parents[1]
SF = ['pos', 'gloss_en', 'example_en', 'cefr', 'cefr_source', 'cefr_reviewed', 'ipa_us', 'ipa_variants', 'ipa_source', 'teach', 'merged_into']
TF = ['short', 'meaning', 'example_tr', 'tr_source', 'tr_reviewed']
EF = ['kind', 'cefr', 'ipa_us', 'ipa_variants', 'ipa_source']

def query(sql):
    r = subprocess.run(['docker', 'exec', '-i', 'map-listening-db', 'sh', '-c', 'psql -v ON_ERROR_STOP=1 -qtA -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], input=sql.encode(), capture_output=True)
    if r.returncode: sys.exit(r.stderr.decode())
    return json.loads(r.stdout.decode() or '[]')

BRITISH = r'\b(towards|afterwards|holiday|colou?r(?<=our)|favou?r(?<=our)|behaviour|neighbour|centre|theatre|grey|jewellery|organis\w+|realis\w+|recognis\w+|travell\w+|aeroplane|lorry|rubbish|autumn|flat(?= where))\b'
def definition_faults(lemma, pos, en):
    """What breaks the house style of an English definition (web docs/chuan-du-lieu-tu-vung.md): one line, plain US English,
    a verb starts with "to" and names its object, a definition never leans on the word itself."""
    out, en = [], (en or '').strip(); words = re.findall(r"[a-z']+", re.sub(r'\([^)]*\)', '', en.lower()))
    verb = pos in ('verb', 'phrasal_verb', 'phrasal verb'); used = re.match(r'used (to|for|before|when|about|after|in|with)\b', en)
    if not en: return ['empty']
    if en[-1] in '.,;': out.append('ends with punctuation')
    if ';' in en: out.append('two definitions in one')
    if en[0].isupper() and words[0] not in ('i',): out.append('starts with a capital')
    if verb and not used and not en.startswith('to '): out.append('a verb starts with "to"')
    if not verb and pos in ('noun', 'adj', 'adv') and en.startswith('to '): out.append(f'a {pos} does not start with "to"')
    if verb and not used and words[-1] in ('of', 'to', 'for', 'with', 'from', 'on', 'at', 'about'): out.append('no object: add someone / something')
    if re.search(BRITISH, en.lower()): out.append('British spelling or word: ' + re.search(BRITISH, en.lower())[0])
    # A verb may be told by its noun ("to try to catch fish"), a function word by an example of itself
    if pos in ('noun', 'adj', 'adv') and any(w == lemma or w in (lemma + 's', lemma + 'ing', lemma + 'ed', lemma + 'ly') for w in words): out.append('uses the word itself')
    if len(words) > 16: out.append(f'{len(words)} words, 16 at most')
    return out

lit = lambda v: '$lexb$' + json.dumps(v, ensure_ascii=False) + '$lexb$::jsonb'
SC = 'id uuid, entry_id uuid, pos text, gloss_en text, example_en text, cefr text, cefr_source text, cefr_reviewed boolean, ipa_us text, ipa_variants text[], ipa_source text, teach boolean, merged_into uuid, short text, meaning text, example_tr text, tr_source text, tr_reviewed boolean'
EC = 'id uuid, kind text, cefr text, ipa_us text, ipa_variants text[], ipa_source text'
def tables(s_from, s_to, e_from, e_to):
    out = ''
    for t, cols, data in (('_sf', SC, s_from), ('_st', SC, s_to), ('_ef', EC, e_from), ('_et', EC, e_to)):
        out += f'CREATE TEMP TABLE {t} ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset({lit(data)}) AS x({cols});\n'
    return out
row = lambda a, f: '(' + ', '.join(f'{a}.{k}' for k in f) + ')'
tk = lambda a: f'({a}.short, {a}.meaning, {a}.example_tr, {a}.source, {a}.reviewed)'
# The rows that still hold what the file expects, a meaning's translation included
MATCH = f"""CREATE TEMP TABLE _go ON COMMIT DROP AS SELECT f.id FROM _sf f JOIN lex_senses s ON s.id = f.id JOIN lex_sense_translations t ON t.sense_id = f.id AND t.lang = 'vi-VN'
	WHERE {row('s', SF)} IS NOT DISTINCT FROM {row('f', SF)} AND {tk('t')} IS NOT DISTINCT FROM {row('f', TF)};
CREATE TEMP TABLE _ge ON COMMIT DROP AS SELECT f.id FROM _ef f JOIN lex_entries e ON e.id = f.id WHERE {row('e', EF)} IS NOT DISTINCT FROM {row('f', EF)};
"""
WRITE = f"""UPDATE lex_senses s SET {', '.join(f'{k} = n.{k}' for k in SF)} FROM _st n JOIN _go USING (id) WHERE s.id = n.id;
UPDATE lex_sense_translations t SET short = n.short, meaning = n.meaning, example_tr = n.example_tr, source = n.tr_source, reviewed = n.tr_reviewed, date_updated = now()
	FROM _st n JOIN _go USING (id) WHERE t.sense_id = n.id AND t.lang = 'vi-VN' AND {tk('t')} IS DISTINCT FROM {row('n', TF)};
UPDATE lex_entries e SET {', '.join(f'{k} = n.{k}' for k in EF)}, date_updated = now() FROM _et n JOIN _ge USING (id) WHERE e.id = n.id;
"""
# What holds on to a meaning: the learners' rows, the clips and checks of the team, a place still there
USED_BY = ['lex_occurrences', 'user_words', 'user_lex', 'learner_sense_reviews', 'learner_known_senses', 'learner_sense_lessons', 'il_review_marks', 'lex_example_checks', 'lex_suggestions']
def undo_sql(name, s_new, s_old, e_new, e_old, forms, had, made, topics):
    """`forms`: the spellings the batch added; `had`: the places its words had before it; `made`: the meanings it added; `topics`: the topics it added"""
    return f"""-- Undo of {name}.sql, word by word: a word goes back whole, or is left whole when anything of it was edited since (see the
-- notices). What learners did is not touched. A later batch over the same words is undone before this one.
BEGIN;
{tables(s_new, s_old, e_new, e_old)}{MATCH}-- Words edited since, and the words one of whose meanings was merged with theirs
CREATE TEMP TABLE _left ON COMMIT DROP AS SELECT entry_id AS id FROM _sf WHERE id NOT IN (SELECT id FROM _go) UNION SELECT id FROM _ef WHERE id NOT IN (SELECT id FROM _ge);
INSERT INTO _left SELECT CASE WHEN a.entry_id IN (SELECT id FROM _left) THEN b.entry_id ELSE a.entry_id END FROM _sf a JOIN lex_senses b ON b.id = a.merged_into AND b.entry_id <> a.entry_id
	WHERE a.entry_id IN (SELECT id FROM _left) OR b.entry_id IN (SELECT id FROM _left);
DELETE FROM _go g USING _sf f WHERE f.id = g.id AND f.entry_id IN (SELECT id FROM _left);
DELETE FROM _ge WHERE id IN (SELECT id FROM _left);
{WRITE}DELETE FROM lex_forms f USING jsonb_to_recordset({lit(forms)}) AS x(entry_id uuid, form text) WHERE f.entry_id = x.entry_id AND f.form = x.form AND f.entry_id IN (SELECT id FROM _ge);
-- The places this batch made for the meanings put back
CREATE TEMP TABLE _places ON COMMIT DROP AS SELECT o.id, o.entry_id,
	(o.source_video_id IS NOT NULL OR EXISTS (SELECT 1 FROM lex_notes x WHERE x.occurrence_id = o.id)
		OR EXISTS (SELECT 1 FROM learner_sense_contexts x WHERE x.occurrence_id = o.id) OR EXISTS (SELECT 1 FROM sense_listening_attempts x WHERE x.occurrence_id = o.id)
		OR EXISTS (SELECT 1 FROM level_issues x WHERE x.item_id = o.id) OR EXISTS (SELECT 1 FROM user_lex x WHERE x.occurrence_id = o.id)
		OR EXISTS (SELECT 1 FROM plan_sessions p CROSS JOIN LATERAL jsonb_array_elements(p.stages) st WHERE st->>'key' = 'words'
			AND (st->'items' @> to_jsonb(o.id::text) OR coalesce(st->'skipped', '[]'::jsonb) @> to_jsonb(o.id::text)))) AS used
	FROM lex_occurrences o JOIN _go g ON g.id = o.sense_id
	WHERE o.owner_type = 'word' AND o.n IS NOT NULL AND o.id <> ALL(ARRAY[{','.join(f"'{x}'" for x in had)}]::uuid[]);
DELETE FROM lex_occurrences o USING _places p WHERE p.id = o.id AND NOT p.used;
DELETE FROM lex_sense_topics x USING jsonb_to_recordset({lit(topics)}) AS n(sense_id uuid, topic text), _go g, lex_senses s
	WHERE x.sense_id = n.sense_id AND x.topic = n.topic AND g.id = x.sense_id AND s.id = x.sense_id AND NOT s.topics_checked;
-- The meanings this batch added: gone, unless someone has used them
CREATE TEMP TABLE _made ON COMMIT DROP AS SELECT g.id, s.entry_id, s.ord,
	({' OR '.join(f'EXISTS (SELECT 1 FROM {t} x WHERE x.sense_id = s.id)' for t in USED_BY)} OR EXISTS (SELECT 1 FROM lex_senses x WHERE x.merged_into = s.id)) AS used
	FROM _go g JOIN lex_senses s USING (id) WHERE s.id = ANY(ARRAY[{','.join(f"'{x}'" for x in made)}]::uuid[]);
DELETE FROM lex_senses s USING _made m WHERE m.id = s.id AND NOT m.used;
DO $c$ BEGIN
	RAISE NOTICE 'put back: % of {len(e_old)} words, % of {len(s_old)} meanings; new places removed: %', (SELECT count(*) FROM _ge), (SELECT count(*) FROM _go WHERE id NOT IN (SELECT id FROM _made)), (SELECT count(*) FROM _places WHERE NOT used);
	RAISE NOTICE 'added meanings removed: %, kept, in use: %', (SELECT count(*) FROM _made WHERE NOT used), coalesce((SELECT string_agg(e.norm || ' ' || m.ord, ', ') FROM _made m JOIN lex_entries e ON e.id = m.entry_id WHERE m.used), 'none');
	RAISE NOTICE 'left as they are, edited since: %', coalesce((SELECT string_agg(DISTINCT e.norm, ', ') FROM _left JOIN lex_entries e USING (id)), 'none');
	RAISE NOTICE 'places kept, in use: %', coalesce((SELECT string_agg(e.norm || ' ' || p.id, ', ') FROM _places p JOIN lex_entries e ON e.id = p.entry_id WHERE p.used), 'none');
END $c$;
COMMIT;
"""

import openpyxl
book, sheet, name = sys.argv[1:4]
if (root / 'content' / f'{name}.undo.sql').exists(): sys.exit(f'{name} is there already: made again after it ran, its undo would hold the new texts. Use another name.')
ws = openpyxl.load_workbook(book, read_only=True)[sheet]
it = ws.iter_rows(values_only=True); head = next(it)
rows = [dict(zip(head, r)) for r in it if r[1]]
# A piece of a sentence with no meaning in the store has nothing to write
skipped = [r['Từ / cụm'] for r in rows if not r['Mã nghĩa'] and r['Từ loại / xử lý đề xuất'] == 'BỎ']
rows = [r for r in rows if r['Mã nghĩa'] or r['Từ loại / xử lý đề xuất'] != 'BỎ']
added = [r for r in rows if r['Mã nghĩa'] == '(nghĩa mới)']
for r in added: r['Mã nghĩa'] = str(uuid.uuid5(uuid.NAMESPACE_URL, f"guidelingo:{name}:{r['Từ / cụm']}:{r['Nghĩa số']}"))
made = {r['Mã nghĩa'] for r in added}
ids = [r['Mã nghĩa'] for r in rows]
assert len(set(ids)) == len(ids) and all(re.fullmatch(r'[0-9a-f-]{36}', i or '') for i in ids), 'each row needs its own meaning id'
inlist = ','.join(f"'{i}'" for i in ids)
S = {x['id']: x for x in query(f"""select json_agg(x) from (select s.id, s.entry_id, s.ord, e.norm, s.pos, s.gloss_en, s.example_en, s.cefr, s.cefr_source, s.cefr_reviewed, s.ipa_us, s.ipa_variants, s.ipa_source,
  s.teach, s.merged_into, t.short, t.meaning, t.example_tr, t.source as tr_source, t.reviewed as tr_reviewed,
  exists(select 1 from lex_occurrences o where o.sense_id = s.id and o.owner_type in ('el_lesson','word') and (o.owner_type <> 'word' or o.n is null)) as main
  from lex_senses s join lex_entries e on e.id = s.entry_id left join lex_sense_translations t on t.sense_id = s.id and t.lang = 'vi-VN' where s.id in ({inlist})) x""")}
assert set(S) == set(ids) - made, 'a meaning of the sheet is not in the database (or an added one is there already)'
for r in added:
    e = next(x for x in S.values() if x['norm'] == r['Từ / cụm'].lower())
    S[r['Mã nghĩa']] = {**{k: None for k in SF + TF}, 'id': r['Mã nghĩa'], 'entry_id': e['entry_id'], 'norm': e['norm'], 'ord': int(r['Nghĩa số']), 'main': False, 'ipa_variants': [], 'cefr_reviewed': False}
E = {x['id']: x for x in query(f"""select json_agg(x) from (select id, norm, kind, cefr, ipa_us, ipa_variants, ipa_source, homograph from lex_entries where id in (select entry_id from lex_senses where id in ({inlist}))) x""")}

def source(t):
    v = re.search(r'bản (\d+)', t); v = ':' + v[1] if v else ''
    for start, code in (('Wiktionary, giọng Mỹ', 'wiktionary-us'), ('Wiktionary, không ghi', 'wiktionary'), ('Wiktionary, giọng Anh', 'wiktionary-uk'), ('Suy từ giọng Anh', 'from-uk'), ('Ghép từ', 'by-word'), ('Claude viết', 'claude')):
        if t.startswith(start): return code + v
    sys.exit('unknown pronunciation source: ' + t)
def ipa(r): return dict(ipa_us=r['IPA Mỹ đề xuất'], ipa_variants=re.findall(r'/[^/]+/', r['Biến thể IPA hợp lệ'] or ''), ipa_source=source(r['Nguồn IPA']))

new_s, new_e, forms = {}, {}, []
gone = lambda r: r['Từ loại / xử lý đề xuất'].startswith(('GỘP', 'BỎ'))
kept = {S[r['Mã nghĩa']]['entry_id'] for r in rows if not gone(r)}
# The meaning that speaks for the word (its level, its pronunciation): the one asked in a lesson, else the first
main = {}
for r in sorted((r for r in rows if not gone(r)), key=lambda r: (not S[r['Mã nghĩa']]['main'], S[r['Mã nghĩa']]['ord'])): main.setdefault(S[r['Mã nghĩa']]['entry_id'], r['Mã nghĩa'])
def other(norm):   # a meaning merged into another word's: that word's meaning asked in a lesson
    x = [i for i, x in S.items() if x['norm'] == norm and x['main']] or query(f"select coalesce(json_agg(distinct s.id), '[]') from lex_senses s join lex_entries e on e.id = s.entry_id join lex_occurrences o on o.sense_id = s.id where e.norm = $q${norm}$q$ and s.teach and s.merged_into is null and (o.owner_type = 'el_lesson' or (o.owner_type = 'word' and o.n is null))")
    assert len(x) == 1, f'{norm}: which meaning?'
    return x[0]
by = {(S[r['Mã nghĩa']]['norm'], str(r['Nghĩa số'])): r['Mã nghĩa'] for r in rows}
for r in rows:
    old = S[r['Mã nghĩa']]; act = r['Từ loại / xử lý đề xuất']; s = {k: old[k] for k in ['id', 'entry_id'] + SF + TF}
    if act.startswith('GỘP'):
        to = act[4:].strip(); same = to.isdigit()
        s.update(teach=False, merged_into=by[(old['norm'], to)] if same else other(to))
        if old['entry_id'] not in kept:   # the whole word is another spelling of it
            forms.append({'entry_id': S[s['merged_into']]['entry_id'], 'form': old['norm']})
            new_e[old['entry_id']] = {**{k: E[old['entry_id']][k] for k in EF}, 'cefr': None}
    elif act == 'BỎ':
        s.update(teach=False)
        if old['entry_id'] not in kept: new_e[old['entry_id']] = {**{k: E[old['entry_id']][k] for k in EF}, 'cefr': None}
    else:
        s.update(pos=act, gloss_en=r['Nghĩa Anh đề xuất'], cefr=r['CEFR đề xuất cho nghĩa'], cefr_source=r['Nguồn CEFR'].split(',')[0], cefr_reviewed=False,
                 teach=not (r['Ưu tiên dạy'] or '').startswith('Ngừng'), short=r['Nghĩa Việt đề xuất'], meaning=r['Nghĩa Việt đề xuất'], tr_source='claude', tr_reviewed=False)
        if r['Ví dụ đề xuất']: s.update(example_en=r['Ví dụ đề xuất'], example_tr=r['Dịch ví dụ đề xuất'])
        if main[old['entry_id']] == s['id']: new_e[old['entry_id']] = {'kind': r['Loại đề xuất'] or E[old['entry_id']]['kind'], 'cefr': s['cefr'], **ipa(r)}
    new_s[s['id']] = s
for r in rows:   # a meaning read differently from the word's first one keeps its own
    s = new_s[r['Mã nghĩa']]
    if gone(r): continue
    p = ipa(r)
    if p['ipa_us'] != new_e[s['entry_id']]['ipa_us']: s.update(p)
assert set(new_e) == set(E), 'a word without a first meaning'
for i, e in new_e.items(): e['id'] = i
for s in new_s.values():
    k = new_s.get(s['merged_into'])   # not in the sheet: other() has checked it
    assert not k or (k['teach'] and not k['merged_into']), 'merged into a meaning that is not kept'

# Only the words something changes for
same = lambda a, b, f: all((a[x] or None) == (b[x] or None) if isinstance(a[x], (list, str)) or a[x] is None else a[x] == b[x] for x in f)
moved = {S[i]['entry_id'] for i in ids if not same(S[i], new_s[i], SF + TF)} | {i for i in E if not same(E[i], new_e[i], EF)}
if not moved: sys.exit('nothing to change')
ids = [i for i in ids if S[i]['entry_id'] in moved]; E = {i: e for i, e in E.items() if i in moved}
forms = [f for f in forms if f['entry_id'] in moved]
topics = [{'sense_id': r['Mã nghĩa'], 'topic': m[1]} for r in rows if r['Mã nghĩa'] in ids for m in [re.search(r'Chủ đề đề xuất: (\w+)', r['Ghi chú'] or '')] if m]
if topics:
    has = {(x['sense_id'], x['topic']) for x in query(f"select coalesce(json_agg(x), '[]') from lex_sense_topics x where sense_id in ({inlist})")}
    known = set(query('select json_agg(code) from video_topics')); assert all(t['topic'] in known for t in topics), 'unknown topic'
    topics = [t for t in topics if (t['sense_id'], t['topic']) not in has]
faults = [f"{S[i]['norm']} {S[i]['ord']}: {', '.join(x)} | {new_s[i]['gloss_en']}" for i in ids if new_s[i]['teach'] for x in [definition_faults(S[i]['norm'], new_s[i]['pos'], new_s[i]['gloss_en'])] if x]
if faults: sys.exit('English definitions to fix:\n  ' + '\n  '.join(faults))
old_s = [{k: S[i][k] for k in ['id', 'entry_id'] + SF + TF} for i in ids if i not in made]
old_e = [{k: e[k] for k in ['id'] + EF} for e in E.values()]
made &= set(ids); n_s, n_e = len(old_s), len(E); entries = ','.join(f"'{i}'" for i in E)
S_new, E_new = [new_s[i] for i in ids], [new_e[i] for i in E]
forward = f"""-- {name}: {n_e} words, {n_s} meanings from the reviewed sheet (written by database/tools/lex_batch.py). LOCAL ONLY for now: the server gets it by lexicon_sync.mjs.
-- Take it back with {name}.undo.sql. Stops, changing nothing, when a row is not as it was when this file was made.
BEGIN;
{tables(old_s, S_new, old_e, E_new)}{MATCH}{WRITE}DO $c$ BEGIN
	IF (SELECT count(*) FROM _go) <> {n_s} OR (SELECT count(*) FROM _ge) <> {n_e} THEN RAISE EXCEPTION 'the words changed since this file was made: % of {n_s} meanings, % of {n_e} words match', (SELECT count(*) FROM _go), (SELECT count(*) FROM _ge); END IF;
END $c$;
INSERT INTO lex_senses (id, entry_id, ord, source, {', '.join(SF)}) SELECT n.id, n.entry_id, a.ord, 'claude', {', '.join('n.' + k for k in SF)} FROM _st n JOIN jsonb_to_recordset({lit([{'id': i, 'ord': S[i]['ord']} for i in made])}) AS a(id uuid, ord int) USING (id);
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, example_tr, source, reviewed) SELECT n.id, 'vi-VN', {', '.join('n.' + k for k in TF)} FROM _st n WHERE n.id = ANY(ARRAY[{','.join(f"'{i}'" for i in made)}]::uuid[]);
INSERT INTO lex_sense_topics (sense_id, topic) SELECT sense_id, topic FROM jsonb_to_recordset({lit(topics)}) AS x(sense_id uuid, topic text);
INSERT INTO lex_forms (entry_id, form) SELECT entry_id, form FROM jsonb_to_recordset({lit(forms)}) AS x(entry_id uuid, form text) ON CONFLICT DO NOTHING;
SELECT sum(ensure_sense_places(id, true)) AS new_places FROM lex_entries WHERE id IN ({entries});
COMMIT;
"""
had = query(f"select coalesce(json_agg(id), '[]') from lex_occurrences where entry_id in ({entries})")
spelt = {(x['entry_id'], x['form']) for x in query(f"select coalesce(json_agg(f), '[]') from lex_forms f where entry_id in ({entries})")}
undo = undo_sql(name, S_new, old_s, E_new, old_e, [f for f in forms if (f['entry_id'], f['form']) not in spelt], had, sorted(made), topics)
out = root / 'content'; out.mkdir(exist_ok=True)
(out / f'{name}.sql').write_text(forward, encoding='utf8', newline='\n'); (out / f'{name}.undo.sql').write_text(undo, encoding='utf8', newline='\n')
print(f"{n_e} words, {n_s} meanings: {sum(s['teach'] for s in S_new)} taught, {sum(bool(s['merged_into']) for s in S_new)} merged, {sum(not s['teach'] and not s['merged_into'] for s in S_new)} kept but not taught, {len(made)} added, {len(topics)} topics; not in the store, nothing written: {skipped};",
      f"own pronunciation {sum(s['ipa_us'] is not None for s in S_new)}; kind changed {sum(E[i]['kind'] != new_e[i]['kind'] for i in E)}; level of the word changed {sum(E[i]['cefr'] != new_e[i]['cefr'] for i in E)}; forms {[f['form'] for f in forms]}")
