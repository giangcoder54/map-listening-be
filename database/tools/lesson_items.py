"""Items of the lessons' vocabulary lists (el_vocab / il_vocab), decided in a reviewed workbook -> the shared store.

Done on 2026-12-23 for every item of both lists; kept as the record of how. It cannot run again: el_vocab and il_vocab are gone (2027-04-30). New lessons: docs/giao-trinh/tools/lesson_vocab.py.

  python database/tools/lesson_items.py <workbook.xlsx>            tries it on the local database and takes everything back
  python database/tools/lesson_items.py <workbook.xlsx> --apply    keeps it (only rows marked OK in "Bạn duyệt"; --all = every row not marked Sửa / Bỏ)

"Cách xử lý" says what an item is (database/migrations/2027-04-27_lesson_language_items.sql):
  Nối nghĩa có sẵn   lex_occurrences -> the meaning in "Mã nghĩa"
  Thêm nghĩa mới     a meaning added to a word of the store, then linked
  Thêm từ mới        a word or phrase added to the store with its meaning, then linked
  Mẫu câu            grammar_patterns (one row for every lesson) + grammar_pattern_places
  Ghi chú câu        line_notes on the spoken line

An Intensive item keeps its id (il_vocab.id = lex_occurrences.id / grammar_pattern_places.id / line_notes.id), so what learners saved
still points at it. An Extensive word keeps its place in the list (lex_occurrences.n = el_vocab.n). The old rows are not touched.
Running it again changes nothing.

Linking never changes a meaning other lessons share. Such changes are rows of a second sheet, "Sửa nghĩa chung", which names the lessons
and learners using the meaning; only its rows marked OK are written. A new place points at its spoken line and is not taught by the daily
session until someone turns the meaning on (lex_occurrences.daily, set_sense_daily()); so is a place moved to another meaning.
"""
import json, subprocess, sys
import openpyxl

KINDS = ['Nối nghĩa có sẵn', 'Thêm nghĩa mới', 'Thêm từ mới', 'Mẫu câu', 'Ghi chú câu']
path, apply, every = sys.argv[1], '--apply' in sys.argv, '--all' in sys.argv
wb = openpyxl.load_workbook(path, read_only=True); ws = wb.worksheets[0]
it = ws.iter_rows(values_only=True); head = next(it)
rows = [{h: (str(v).strip() if v is not None else '') for h, v in zip(head, r)} for r in it if any(r)]
keep = [r for r in rows if r['Bạn duyệt'] == 'OK' or ((every or not apply) and r['Bạn duyệt'] == '')]
data = [dict(kind=KINDS.index(r['Cách xử lý']), src=r['Nơi dùng'], item=r['Mã mục'], sense=r['Mã nghĩa'] if r['Mã nghĩa'] and '(' not in r['Mã nghĩa'] else None,
    store=r['Từ, cụm hoặc mẫu câu sau khi nối'], vi=r['Nghĩa người học sẽ thấy'], en=r['Nghĩa Anh'] or None, ekind=r['Loại mục'] or None, pos=r['Từ loại'] or None, cefr=r['CEFR'] or None,
    ipa=r['IPA Mỹ'] or None, ex=r['Ví dụ (chỉ mục mới)'] or None, ex_vi=r['Dịch ví dụ'] or None, how=r['Cách dùng (chỉ mẫu câu)'] or None, use=r.get('Cách dùng trong bài') or None, use_vi=r.get('Nghĩa của cách dùng') or None) for r in keep]
FIX = {'nghĩa Việt': 'vi', 'nghĩa Anh': 'en', 'từ loại': 'pos', 'dạng viết thêm': 'form', 'cách đọc khác': 'ipa'}
shared = []
if 'Sửa nghĩa chung' in wb.sheetnames:
    r2 = wb['Sửa nghĩa chung'].iter_rows(values_only=True); h2 = next(r2)
    for r in (dict(zip(h2, x)) for x in r2 if any(x)):
        if r['Bạn duyệt'] == 'OK': shared.append(dict(sense=r['Mã nghĩa'], what=FIX[r['Sửa gì']], old=r['Đang là'] or None, new=r['Sửa thành']))
print(f'{len(keep)} of {len(rows)} rows')
if not keep: sys.exit('nothing to write')

SQL = """
BEGIN;
CREATE TEMP TABLE d ON COMMIT DROP AS SELECT x.*, lower(btrim(x.store)) AS norm FROM jsonb_to_recordset($lexi$%s$lexi$::jsonb)
	AS x(kind int, src text, item uuid, sense uuid, store text, vi text, en text, ekind text, pos text, cefr text, ipa text, ex text, ex_vi text, how text, use text, use_vi text);
-- Where each item is heard; an Extensive one in the line that says it, nearest to its time (the line of its place, when it has one)
CREATE TEMP TABLE p ON COMMIT DROP AS
	SELECT v.id AS item, NULL::uuid AS el, s.id AS il, s.line_id AS line, v.term, v.meaning, row_number() OVER (PARTITION BY s.id ORDER BY v.date_created, v.id)::smallint AS n, NULL::int AS a, NULL::int AS b
		FROM il_vocab v JOIN il_sentences s ON s.lesson_id = v.lesson_id AND s.n = v.sentence_n
	UNION ALL SELECT v.id, v.lesson_id, NULL, l.id, v.term, v.meaning, v.n, l.start_ms, l.end_ms FROM el_vocab v JOIN d ON d.item = v.id JOIN el_lessons e ON e.id = v.lesson_id
		LEFT JOIN LATERAL (SELECT x.id, x.start_ms, x.end_ms FROM video_lines x LEFT JOIN lex_occurrences o ON o.el_lesson_id = v.lesson_id AND o.n = v.n AND o.line_id = x.id
			WHERE x.source_video_id = e.source_video_id AND x.kind = 'sentence' AND (o.id IS NOT NULL OR lower(replace(x.text, '’', '''')) ~ ('\\m(' ||
				(SELECT string_agg(regexp_replace(lower(replace(f, '’', '''')), '([.*+?()\\[\\]{}|^$\\\\])', '\\\\\\1', 'g'), '|') FROM unnest(array_prepend(v.term, v.forms)) f) || ')(s|es|d|ed|ing|ly|r|er|''s)?\\M'))
			ORDER BY o.id IS NULL, x.end_ms <= e.start_ms OR x.start_ms >= e.end_ms, greatest(x.start_ms - v.at_start, v.at_start - x.end_ms, 0) LIMIT 1) l ON true;
DO $$ DECLARE bad text; BEGIN
	SELECT string_agg(item::text, ', ') INTO bad FROM d WHERE NOT EXISTS (SELECT 1 FROM p WHERE p.item = d.item);
	IF bad IS NOT NULL THEN RAISE EXCEPTION 'items not found: %%', bad; END IF;
	SELECT string_agg(store, ', ') INTO bad FROM d WHERE kind = 0 AND NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.id = d.sense);
	IF bad IS NOT NULL THEN RAISE EXCEPTION 'meanings not found: %%', bad; END IF;
	SELECT string_agg(d.store, ', ') INTO bad FROM d JOIN p USING (item) WHERE p.line IS NULL;
	IF bad IS NOT NULL THEN RAISE EXCEPTION 'no line says: %%', bad; END IF;
END $$;

-- Changes to shared meanings, each approved with its uses in view
CREATE TEMP TABLE f ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset($lexi$%s$lexi$::jsonb) AS x(sense uuid, what text, old text, new text);
DO $$ DECLARE bad text; BEGIN
	SELECT string_agg(f.what || ' ' || f.new, ', ') INTO bad FROM f LEFT JOIN lex_senses s ON s.id = f.sense LEFT JOIN lex_sense_translations t ON t.sense_id = f.sense AND t.lang = 'vi-VN'
		WHERE f.what IN ('vi', 'en', 'pos') AND coalesce(CASE f.what WHEN 'vi' THEN t.short WHEN 'en' THEN s.gloss_en ELSE s.pos END, '') <> ALL (ARRAY[coalesce(f.old, ''), f.new]);
	IF bad IS NOT NULL THEN RAISE EXCEPTION 'changed since the sheet was made: %%', bad; END IF;
END $$;
UPDATE lex_sense_translations t SET short = f.new, meaning = f.new, date_updated = now() FROM f WHERE f.what = 'vi' AND t.sense_id = f.sense AND t.lang = 'vi-VN' AND t.short <> f.new;
UPDATE lex_senses s SET gloss_en = f.new FROM f WHERE f.what = 'en' AND s.id = f.sense;
UPDATE lex_senses s SET pos = f.new FROM f WHERE f.what = 'pos' AND s.id = f.sense;
INSERT INTO lex_forms (entry_id, form) SELECT s.entry_id, f.new FROM f JOIN lex_senses s ON s.id = f.sense WHERE f.what = 'form' ON CONFLICT DO NOTHING;
UPDATE lex_entries e SET ipa_variants = e.ipa_variants || f.new FROM f JOIN lex_senses s ON s.id = f.sense WHERE f.what = 'ipa' AND e.id = s.entry_id AND NOT f.new = ANY(e.ipa_variants);

-- Words, meanings
INSERT INTO lex_entries (lemma, norm, kind, ipa_us, ipa_source, cefr, source)
	SELECT DISTINCT ON (norm) store, norm, ekind, ipa, 'claude', cefr, 'claude' FROM d WHERE kind = 2 ORDER BY norm ON CONFLICT (norm, homograph) DO NOTHING;
CREATE TEMP TABLE m ON COMMIT DROP AS SELECT DISTINCT ON (d.norm, lower(d.vi)) d.*, (SELECT id FROM lex_entries e WHERE e.norm = d.norm ORDER BY homograph LIMIT 1) AS entry FROM d WHERE kind IN (1, 2) ORDER BY d.norm, lower(d.vi);
WITH w AS (SELECT m.*, (SELECT coalesce(max(ord), 0) FROM lex_senses s WHERE s.entry_id = m.entry) + row_number() OVER (PARTITION BY m.entry ORDER BY m.item) AS ord FROM m
	WHERE NOT EXISTS (SELECT 1 FROM lex_senses s JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN' WHERE s.entry_id = m.entry AND lower(t.short) = lower(m.vi)))
INSERT INTO lex_senses (entry_id, ord, pos, gloss_en, example_en, cefr, cefr_source, ipa_us, ipa_source, source) SELECT entry, ord, pos, en, ex, cefr, CASE WHEN cefr IS NOT NULL THEN 'claude_estimate' END,
	CASE WHEN ipa IS DISTINCT FROM (SELECT ipa_us FROM lex_entries e WHERE e.id = w.entry) THEN ipa END, CASE WHEN ipa IS NOT NULL AND ipa IS DISTINCT FROM (SELECT ipa_us FROM lex_entries e WHERE e.id = w.entry) THEN 'claude' END, 'claude' FROM w;
INSERT INTO lex_sense_translations (sense_id, lang, short, meaning, example_tr, source)
	SELECT s.id, 'vi-VN', m.vi, m.vi, m.ex_vi, 'claude' FROM m JOIN lex_senses s ON s.entry_id = m.entry AND s.gloss_en = m.en
	WHERE NOT EXISTS (SELECT 1 FROM lex_sense_translations t WHERE t.sense_id = s.id AND t.lang = 'vi-VN');
UPDATE d SET sense = (SELECT s.id FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN'
	WHERE e.norm = d.norm AND lower(t.short) = lower(d.vi) ORDER BY e.homograph, s.ord LIMIT 1) WHERE kind IN (1, 2);

-- Links of words
CREATE TEMP TABLE w ON COMMIT DROP AS SELECT d.item, p.el, p.il, p.n, p.term, p.a, p.b, p.line, d.use, d.use_vi, kept_sense(d.sense) AS sense, (SELECT entry_id FROM lex_senses s WHERE s.id = kept_sense(d.sense)) AS entry FROM d JOIN p USING (item) WHERE d.kind <= 2;
UPDATE lex_occurrences o SET daily = o.daily AND o.sense_id IS NOT DISTINCT FROM w.sense, line_id = w.line, entry_id = w.entry, sense_id = w.sense, surface = w.term, start_ms = coalesce(w.a, o.start_ms), end_ms = coalesce(w.b, o.end_ms) FROM w WHERE o.owner_type = 'el_lesson' AND o.owner_id = w.el AND o.n = w.n;
INSERT INTO lex_occurrences (id, entry_id, sense_id, owner_type, owner_id, n, surface, start_ms, end_ms, line_id)
	SELECT CASE WHEN il IS NOT NULL THEN item ELSE gen_random_uuid() END, entry, sense, CASE WHEN il IS NULL THEN 'el_lesson' ELSE 'il_sentence' END, coalesce(il, el), n, term, a, b, line FROM w
	WHERE NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.owner_type = CASE WHEN w.il IS NULL THEN 'el_lesson' ELSE 'il_sentence' END AND o.owner_id = coalesce(w.il, w.el) AND o.n = w.n);
INSERT INTO lex_notes (occurrence_id, lang, usage) SELECT o.id, 'vi-VN', jsonb_build_array(jsonb_build_object('en', w.use, 'tr', w.use_vi)) FROM w JOIN lex_occurrences o ON o.owner_id = coalesce(w.il, w.el) AND o.owner_type IN ('el_lesson', 'il_sentence') AND o.n = w.n
	WHERE w.use IS NOT NULL ON CONFLICT (occurrence_id, lang) DO UPDATE SET usage = CASE WHEN lex_notes.usage @> EXCLUDED.usage THEN lex_notes.usage ELSE EXCLUDED.usage || lex_notes.usage END;

-- Grammar patterns, notes on lines
INSERT INTO grammar_patterns (pattern) SELECT DISTINCT ON (norm) store FROM d WHERE kind = 3 ORDER BY norm ON CONFLICT (key) DO NOTHING;
INSERT INTO grammar_pattern_translations (pattern_id, lang, meaning, note) SELECT DISTINCT ON (g.id) g.id, 'vi-VN', d.vi, d.how FROM d JOIN grammar_patterns g ON g.key = d.norm WHERE d.kind = 3 ORDER BY g.id, d.item ON CONFLICT DO NOTHING;
INSERT INTO grammar_pattern_places (id, pattern_id, il_sentence_id, el_lesson_id, line_id, surface) SELECT d.item, g.id, p.il, p.el, p.line, p.term
	FROM d JOIN p USING (item) JOIN grammar_patterns g ON g.key = d.norm WHERE d.kind = 3 ON CONFLICT DO NOTHING;
INSERT INTO line_notes (id, line_id, surface) SELECT d.item, p.line, p.term FROM d JOIN p USING (item) WHERE d.kind = 4 ON CONFLICT DO NOTHING;
INSERT INTO line_note_translations (note_id, lang, text) SELECT n.id, 'vi-VN', d.vi FROM d JOIN p USING (item) JOIN line_notes n ON n.line_id = p.line AND n.surface = p.term WHERE d.kind = 4 ON CONFLICT DO NOTHING;

SELECT jsonb_build_object('linked', (SELECT count(*) FROM w JOIN lex_occurrences o ON o.owner_id = coalesce(w.il, w.el) AND o.owner_type IN ('el_lesson', 'il_sentence') AND o.n = w.n AND o.sense_id = w.sense), 'words', (SELECT count(*) FROM w),
	'wrong_meaning', (SELECT count(*) FROM d JOIN lex_sense_translations t ON t.sense_id = d.sense AND t.lang = 'vi-VN' WHERE d.kind <= 2 AND lower(t.short) <> lower(d.vi)),
	'no_text', (SELECT count(*) FROM d WHERE kind <= 2 AND NOT EXISTS (SELECT 1 FROM lex_sense_translations t WHERE t.sense_id = d.sense AND t.lang = 'vi-VN')),
	'pattern_places', (SELECT count(*) FROM d JOIN grammar_pattern_places x ON x.id = d.item WHERE kind = 3), 'patterns', (SELECT count(*) FROM d WHERE kind = 3),
	'notes_kept', (SELECT count(*) FROM d JOIN line_notes x ON x.id = d.item WHERE kind = 4), 'notes', (SELECT count(*) FROM d WHERE kind = 4),
	'right_line', (SELECT count(*) FROM w JOIN lex_occurrences o ON o.owner_id = coalesce(w.il, w.el) AND o.owner_type IN ('el_lesson', 'il_sentence') AND o.n = w.n AND o.line_id = w.line),
	'daily_on', (SELECT count(*) FROM w JOIN lex_occurrences o ON o.owner_id = coalesce(w.il, w.el) AND o.owner_type IN ('el_lesson', 'il_sentence') AND o.n = w.n AND o.daily),
	'daily_all', (SELECT count(*) FROM lex_occurrences WHERE daily), 'usage', (SELECT count(*) FROM w WHERE use IS NOT NULL),
	'entries', (SELECT count(*) FROM lex_entries), 'senses', (SELECT count(*) FROM lex_senses), 'occurrences', (SELECT count(*) FROM lex_occurrences), 'grammar', (SELECT count(*) FROM grammar_patterns), 'line_notes', (SELECT count(*) FROM line_notes));
"""
one = SQL % (json.dumps(data, ensure_ascii=False), json.dumps(shared, ensure_ascii=False))
# A trial also runs it a second time inside the same transaction: the counts must stay the same
body = one + ('COMMIT;' if apply else 'DROP TABLE d, f, p, m, w;' + one.replace('BEGIN;', '', 1) + 'ROLLBACK;')
r = subprocess.run(['docker', 'exec', '-i', 'map-listening-db', 'sh', '-c', 'psql -v ON_ERROR_STOP=1 -qtA -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], input=body.encode(), capture_output=True)
if r.returncode: sys.exit(r.stderr.decode())
out = [json.loads(l) for l in r.stdout.decode().splitlines() if l.startswith('{')]
print(json.dumps(out[0], indent=1))
if not apply: print('second run:', 'same' if out[0] == out[1] else out[1]); print('taken back, nothing kept')
