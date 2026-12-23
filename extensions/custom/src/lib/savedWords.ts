/**
 * A row of "Từ của tôi" (user_words) is one meaning of a word, with its own review card (migration 2027-04-26). What is shown and
 * asked is read from that meaning as the lexicon has it now; the text saved with the row is only the fallback for a word the
 * lexicon does not have.
 */
type Db = any;
type Row = Record<string, any>;

/** The rows with what their meaning says now. `senses` = how many meanings the word has (0: not in the lexicon): with more than
 *  one, a video that only says the word may mean something else */
export async function withSense<T extends Row>(db: Db, rows: T[], lang: string): Promise<(T & { senses: number; of: { short: string; meaning: string; pos: string | null } | null })[]> {
	const ids = [...new Set(rows.map((r) => r.sense_id).filter(Boolean))];
	const full = lang.includes('-') ? lang : lang === 'en' ? 'en-US' : lang === 'vi' ? 'vi-VN' : lang;
	const found = ids.length ? (await db.raw(`
		SELECT a.id, s.pos, s.gloss_en, s.example_en, coalesce(s.ipa_us, e.ipa_us) AS ipa, own.short, own.meaning,
			(SELECT count(*) FROM lex_senses n WHERE n.entry_id = e.id AND n.merged_into IS NULL)::int AS senses
		FROM lex_senses a JOIN lex_senses s ON s.id = coalesce(a.merged_into, a.id) JOIN lex_entries e ON e.id = s.entry_id
		LEFT JOIN lex_sense_translations own ON own.sense_id = s.id AND (own.lang = ? OR split_part(own.lang, '-', 1) = ?)
		WHERE a.id = ANY(?::uuid[])`, [full, full.slice(0, 2), ids])).rows : [];
	const byId = new Map<string, any>(found.map((s: any) => [s.id, s]));
	return rows.map((r) => {
		const s = byId.get(r.sense_id);
		// A learner who reads neither the translation nor Vietnamese gets the English meaning, never another meaning of the word
		const short = s?.short || (full.startsWith('vi') ? null : s?.gloss_en) || null;
		return { ...r, ipa: s?.ipa || r.ipa, example: r.example || (r.video_id ? null : s?.example_en) || null, senses: s ? s.senses : 0,
			of: short ? { short: String(short), meaning: String(s.meaning || short), pos: s.pos ?? null } : null };
	});
}
