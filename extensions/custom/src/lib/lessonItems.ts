/**
 * What a lesson teaches (the "Từ vựng" list of Extensive and Intensive), read from the shared store through the view
 * `lesson_items`. Three kinds: a word or phrase (one meaning of lex_senses, the only kind a learner can save), a grammar
 * pattern (grammar_patterns, the same row in every lesson) and a note on free words of one line (line_notes).
 */
import { wordKey } from './dict';
import { BASE_LANG } from './extensive';
import { tokens } from './intensive';
import { cleanIpa } from './meanings';

type Db = any;
export type LessonItem = {
	id: string; type: 'word' | 'grammar' | 'note'; kind: string; term: string; meaning: string;
	/** As it is said in the line (dug out of), and every way it is written: to find and colour it */
	surface: string; forms: string[];
	/** A pattern's explanation */
	note: string | null;
	/** How the lesson uses the word: "a complete disaster" for disaster */
	usage: { en: string; tr: string } | null;
	ipa: string | null; pos: string | null; entry_id: string | null; sense_id: string | null; pattern_id: string | null;
	/** The daily session teaches this meaning (from this lesson or elsewhere) */
	daily: boolean;
	line_id: string; text: string; start: number; end: number; sentence_id: string | null; sentence_n: number | null;
};

/** The line says these words: each part of "not only ... but also" in order */
export function saidIn(line: string, words: string): boolean {
	let rest = ` ${tokens(line).join(' ')} `;
	for (const part of words.split(/\s*\.{3}\s*/)) {
		const p = tokens(part).join(' ');
		if (!p) continue;
		const at = rest.indexOf(` ${p} `);
		if (at < 0) return false;
		rest = rest.slice(at + p.length + 1);
	}
	return true;
}
/** Which usage of a place is the lesson's own wording. The others were written for the daily session: collocations the line does not say */
export const ownUsage = (usage: { en: string; tr: string }[] | null, line: string, intensive: boolean): number =>
	!usage?.length ? -1 : intensive ? 0 : usage.findIndex((u) => saidIn(line, String(u.en ?? '')));

export async function itemsOf(db: Db, lessonId: string, lang: string, only: { sentence?: string; id?: string } = {}): Promise<LessonItem[]> {
	const { rows } = await db.raw(`
		SELECT i.*, l.text, l.start_ms AS start, l.end_ms AS "end", s.n AS sentence_n, x.pos, coalesce(x.ipa_us, e.ipa_us) AS ipa, EXISTS (SELECT 1 FROM lex_occurrences d WHERE d.sense_id = i.sense_id AND d.daily) AS daily,
			CASE i.type WHEN 'word' THEN coalesce(t.short, CASE WHEN :lang LIKE 'en%' THEN nullif(x.gloss_en, '') END, tb.short) WHEN 'grammar' THEN coalesce(g.meaning, gb.meaning) ELSE coalesce(nt.text, nb.text) END AS meaning,
			CASE WHEN g.meaning IS NOT NULL THEN g.note ELSE gb.note END AS note, u.usage,
			ARRAY(SELECT f.form FROM lex_forms f WHERE f.entry_id = i.entry_id ORDER BY 1) AS entry_forms
		FROM lesson_items i JOIN video_lines l ON l.id = i.line_id
		LEFT JOIN il_sentences s ON s.id = i.sentence_id
		LEFT JOIN lex_entries e ON e.id = i.entry_id LEFT JOIN lex_senses x ON x.id = i.sense_id
		LEFT JOIN lex_sense_translations t ON t.sense_id = i.sense_id AND t.lang = :lang
		LEFT JOIN lex_sense_translations tb ON tb.sense_id = i.sense_id AND tb.lang = :base
		LEFT JOIN lex_notes u ON i.type = 'word' AND u.occurrence_id = i.id AND u.lang = :lang
		LEFT JOIN grammar_pattern_translations g ON g.pattern_id = i.pattern_id AND g.lang = :lang
		LEFT JOIN grammar_pattern_translations gb ON gb.pattern_id = i.pattern_id AND gb.lang = :base
		LEFT JOIN line_note_translations nt ON i.type = 'note' AND nt.note_id = i.id AND nt.lang = :lang
		LEFT JOIN line_note_translations nb ON i.type = 'note' AND nb.note_id = i.id AND nb.lang = :base
		WHERE i.lesson_id = :lesson::uuid AND (:sentence::uuid IS NULL OR i.sentence_id = :sentence::uuid) AND (:id::uuid IS NULL OR i.id = :id::uuid)`,
	{ lang, base: BASE_LANG, lesson: lessonId, sentence: only.sentence ?? null, id: only.id ?? null });
	// Intensive: in the order they are heard. Extensive: the order of the list
	const at = (r: any) => String(r.text).toLowerCase().indexOf(String(r.surface).split(' ... ')[0]!.toLowerCase());
	rows.sort((a: any, b: any) => (a.sentence_n ?? 0) - (b.sentence_n ?? 0) || (a.sentence_n == null ? (a.n ?? 999) - (b.n ?? 999) || a.start - b.start : at(a) - at(b)) || (a.id < b.id ? -1 : 1));
	return rows.map(({ entry_forms, n, lesson_id, ...r }: any) => {
		const own = r.usage?.[ownUsage(r.usage, r.text, !!r.sentence_id)];
		return { ...r, meaning: r.meaning ?? '', usage: own?.en ? { en: own.en, tr: own.tr ?? '' } : null, ipa: cleanIpa(r.ipa), forms: [...new Set([r.surface, ...(r.type === 'word' ? [r.term, ...entry_forms] : [])])] };
	});
}

/** The lesson's word a learner can save: by the id of its place */
export async function savableItem(db: Db, id: string): Promise<LessonItem | null> {
	const lesson = await db('lesson_items').where({ id, type: 'word' }).first('lesson_id');
	return lesson ? (await itemsOf(db, lesson.lesson_id, BASE_LANG, { id }))[0] ?? null : null;
}

/** Which of these items the learner has in "Từ của tôi": the same meaning, wherever it was saved */
export async function savedItems(db: Db, userId: string, items: LessonItem[]): Promise<Set<string>> {
	const senses = items.map((i) => i.sense_id).filter(Boolean);
	if (!senses.length) return new Set();
	const { rows } = await db.raw('SELECT DISTINCT kept_sense(sense_id) AS s FROM user_words WHERE user_id = ? AND kept_sense(sense_id) = ANY(?::uuid[])', [userId, senses]);
	const have = new Set(rows.map((r: any) => r.s));
	return new Set(items.filter((i) => i.sense_id && have.has(i.sense_id)).map((i) => i.id));
}

export const keysOf = (i: LessonItem) => i.forms.map((f) => wordKey(f)).filter((k): k is string => !!k);
