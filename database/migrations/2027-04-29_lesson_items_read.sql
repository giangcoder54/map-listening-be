-- Everything a lesson teaches is read from the shared store: lesson_items lists a lesson's words, grammar patterns and line notes
-- (2027-04-27, 2027-04-28). el_vocab and il_vocab are not read any more; 2027-04-30 drops them.
BEGIN;

-- How a word is written in the lessons, when it is that word in another form (never a longer phrase, never another word)
INSERT INTO lex_forms (entry_id, form)
	SELECT DISTINCT o.entry_id, lower(x.f) FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id
	CROSS JOIN LATERAL (
		SELECT o.surface AS f UNION SELECT unnest(v.forms) FROM il_vocab v WHERE v.id = o.id UNION SELECT unnest(v.forms) FROM el_vocab v WHERE v.lesson_id = o.el_lesson_id AND v.n = o.n) x
	WHERE o.n IS NOT NULL AND o.owner_type IN ('el_lesson', 'il_sentence') AND lower(x.f) <> e.norm
		AND array_length(string_to_array(e.norm, ' '), 1) = array_length(string_to_array(x.f, ' '), 1) AND left(lower(x.f), 2) = left(e.norm, 2)
		AND lower(x.f) ~ '^[a-z][a-z'' -]*$' AND NOT (e.norm = 'stressed' OR (e.norm, lower(x.f)) IN (('abandoned', 'abandon'), ('stuck', 'stick')))
	ON CONFLICT DO NOTHING;

-- The English the lessons had for a pattern or a note (a word's English is the definition of its meaning)
INSERT INTO grammar_pattern_translations (pattern_id, lang, meaning)
	SELECT DISTINCT ON (p.pattern_id) p.pattern_id, t.lang, t.text FROM grammar_pattern_places p JOIN il_translations t ON t.key = 'vocab:' || p.id AND t.lang = 'en-US' ORDER BY p.pattern_id, p.id
	ON CONFLICT DO NOTHING;
INSERT INTO line_note_translations (note_id, lang, text)
	SELECT n.id, t.lang, t.text FROM line_notes n JOIN il_translations t ON t.key = 'vocab:' || n.id AND t.lang = 'en-US' ON CONFLICT DO NOTHING;

-- What learners saved from an Extensive lesson points at the word's place in it
UPDATE user_words u SET source_id = o.id FROM el_vocab v JOIN lex_occurrences o ON o.el_lesson_id = v.lesson_id AND o.n = v.n WHERE u.source_id = v.id;
ALTER TABLE el_saved_words DROP CONSTRAINT IF EXISTS el_saved_words_vocab_id_fkey;
UPDATE el_saved_words w SET vocab_id = o.id FROM el_vocab v JOIN lex_occurrences o ON o.el_lesson_id = v.lesson_id AND o.n = v.n WHERE w.vocab_id = v.id;
ALTER TABLE el_saved_words ADD CONSTRAINT el_saved_words_vocab_id_fkey FOREIGN KEY (vocab_id) REFERENCES lex_occurrences (id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION user_word_sense(p_word text, p_source uuid, p_meaning text) RETURNS uuid LANGUAGE sql STABLE AS $$
	SELECT coalesce(s.merged_into, s.id)
	FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id
	LEFT JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = 'vi-VN'
	CROSS JOIN LATERAL (
		SELECT coalesce(bool_or(o.id = p_source OR o.owner_id = p_source), false) AS here,
			coalesce(bool_or(o.owner_type <> 'example' AND NOT (o.owner_type = 'word' AND o.n IS NOT NULL)), false) AS main
		FROM lex_occurrences o WHERE o.sense_id = s.id) x
	WHERE e.norm = p_word
	ORDER BY x.here DESC, coalesce(lower(rtrim(p_meaning, '. ')) IN (lower(rtrim(t.meaning, '. ')), lower(rtrim(t.short, '. '))), false) DESC,
		x.main DESC, s.teach DESC, s.ord, s.id
	LIMIT 1
$$;

-- A lesson's list. `type`: word (saveable, sense_id), grammar (pattern_id), note (free words of one line). A note belongs to the line,
-- so every Intensive lesson with that line shows it.
CREATE OR REPLACE VIEW lesson_items AS
	SELECT o.id, coalesce(o.el_lesson_id, s.lesson_id) AS lesson_id, s.id AS sentence_id, o.n, 'word'::text AS type, e.kind, e.lemma AS term, o.surface,
		o.entry_id, kept_sense(o.sense_id) AS sense_id, NULL::uuid AS pattern_id, o.line_id
		FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id LEFT JOIN il_sentences s ON s.id = o.il_sentence_id
		WHERE o.owner_type IN ('el_lesson', 'il_sentence') AND o.n IS NOT NULL AND o.sense_id IS NOT NULL
	UNION ALL SELECT p.id, coalesce(p.el_lesson_id, s.lesson_id), s.id, NULL, 'grammar', 'grammar', g.pattern, p.surface, NULL, NULL, g.id, p.line_id
		FROM grammar_pattern_places p JOIN grammar_patterns g ON g.id = p.pattern_id LEFT JOIN il_sentences s ON s.id = p.il_sentence_id
	UNION ALL SELECT n.id, s.lesson_id, s.id, NULL, 'note', 'note', n.surface, n.surface, NULL, NULL, NULL, n.line_id
		FROM line_notes n JOIN il_sentences s ON s.line_id = n.line_id;
COMMIT;
