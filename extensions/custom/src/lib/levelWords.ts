/**
 * "New words", the stage before the listening in a daily session: five words of the learner's level, each heard
 * in a real sentence, pick what it means. A missed word goes to "My words" and comes back in review.
 *
 * A question is one place a word is said (lex_occurrences.id) whose word has a level (lex_entries.cefr, see
 * database/migrations/2027-02-07_word_levels.sql). The team sets the level and the meaning in
 * /admin/library?tab=words; a word with no level is not asked.
 */
import type { Question } from './levelQuestions';

type Db = any;
const BASE = 'vi-VN';

/** Word levels a learner of each Level is taught, the closest first (docs/foundation.md 3.3) */
const BANDS: Record<number, string[]> = {
	1: ['A1', 'A2'], 2: ['A1', 'A2'], 3: ['A2', 'A1'], 4: ['B1', 'A2'], 5: ['B1', 'A2'],
	6: ['B2', 'B1'], 7: ['C1', 'B2'], 8: ['C1', 'B2'], 9: ['C1', 'B2'],
};

/** A place a word can be asked at: it has a meaning, and the lesson has a video */
const PLACES = `FROM lex_entries e
	JOIN lex_occurrences o ON o.entry_id = e.id AND o.owner_type = 'el_lesson' AND o.sense_id IS NOT NULL AND o.start_ms IS NOT NULL
	JOIN el_lessons l ON l.id = o.owner_id
	JOIN source_videos sv ON sv.id = l.source_video_id AND sv.youtube_video_id IS NOT NULL
	JOIN lex_sense_translations t ON t.sense_id = o.sense_id AND t.lang = '${BASE}' AND t.short <> ''`;

/** Meanings were written by different hands: same casing and no full stop, so the look never gives the answer away */
const tidy = (m: string) => m.trim().replace(/\.+$/, '').replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase());

/**
 * Up to n words the learner has not been taught: not in an earlier session, not in their own word list.
 * Words said in a video of today's session come first, then the closest level.
 */
export async function pickWords(db: Db, userId: string, level: number, videoIds: string[], n: number): Promise<string[]> {
	const bands = BANDS[level] ?? BANDS[5]!;
	const res = await db.raw(`
		WITH taught AS (
			SELECT o.entry_id FROM plan_sessions s
			CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text(st->'items') x
			JOIN lex_occurrences o ON o.id = x::uuid
			WHERE s.user_id = :userId AND s.status <> 'dropped' AND st->>'key' = 'words'
		), places AS (
			SELECT DISTINCT ON (e.id) o.id, e.cefr, sv.id = ANY(:videos::uuid[]) AS today
			${PLACES}
			WHERE e.kind = 'word' AND e.cefr = ANY(:bands)
				AND e.id NOT IN (SELECT entry_id FROM taught)
				AND NOT EXISTS (SELECT 1 FROM user_words w WHERE w.user_id = :userId AND w.word = e.norm)
			ORDER BY e.id, sv.id = ANY(:videos::uuid[]) DESC, random()
		)
		SELECT id FROM places ORDER BY today DESC, cefr = :first DESC, random() LIMIT :n`,
		{ userId, videos: videoIds, bands, first: bands[0], n });
	return res.rows.map((r: any) => r.id);
}

/** The sentence the word is said in: the transcript line around it, else a few seconds either side */
async function sentenceAt(db: Db, videoId: string, at: number, transcript: any[]) {
	const line = await db('video_lines').where('source_video_id', videoId).where('start_ms', '<=', at).where('end_ms', '>', at).orderBy('start_ms', 'desc').first('start_ms', 'end_ms', 'text');
	if (line && line.end_ms - line.start_ms <= 15000) return { start: Number(line.start_ms), end: Number(line.end_ms), text: String(line.text) };
	const cue = (transcript || []).find((c: any) => c.start <= at && c.end > at);
	if (cue && cue.end - cue.start >= 1500 && cue.end - cue.start <= 15000) return { start: Number(cue.start), end: Number(cue.end), text: String(cue.text) };
	return { start: Math.max(0, at - 2500), end: at + 2500, text: cue ? String(cue.text) : '' };
}

/** Word questions by occurrence id, in the shape of any other question. Ids that are not one are left out. */
export async function wordQuestions(db: Db, ids: string[], lang: string): Promise<Map<string, Question>> {
	const out = new Map<string, Question>();
	if (!ids.length) return out;
	const rows = (await db.raw(`
		SELECT o.id, o.start_ms, o.sense_id, e.id AS entry_id, e.lemma, e.ipa_us, s.pos, t.short, t.meaning,
			sv.id AS video, sv.youtube_video_id, sv.has_burned_subs, sv.transcript
		${PLACES}
		JOIN lex_senses s ON s.id = o.sense_id
		WHERE o.id = ANY(?::uuid[])`, [ids])).rows;
	for (const r of rows) {
		const own = lang === BASE ? null : await db('lex_sense_translations').where({ sense_id: r.sense_id, lang }).first('short', 'meaning');
		const right = tidy(String(own?.short || r.short));
		// Three meanings of other words of the same part of speech. Ordered by a hash, so asking again gives the same
		// question: the answer is graded against what the page showed
		const wrong = (await db.raw(`
			SELECT t.short FROM lex_sense_translations t JOIN lex_senses s ON s.id = t.sense_id
			WHERE t.lang = ? AND s.entry_id <> ? AND s.pos IS NOT DISTINCT FROM ? AND t.short <> ''
				AND length(t.short) BETWEEN ? AND ?
			ORDER BY md5(s.id::text || ?) LIMIT 12`,
			[own ? lang : BASE, r.entry_id, r.pos, Math.max(1, Math.floor(right.length / 2)), right.length * 2 + 10, r.id])).rows.map((x: any) => tidy(String(x.short)));
		const seen = new Set([right.toLowerCase()]);
		const others = wrong.filter((x: string) => !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 3);
		if (others.length < 2) continue;
		const at = parseInt(String(r.id).replace(/-/g, '').slice(0, 6), 16) % (others.length + 1);
		const options = [...others.slice(0, at), right, ...others.slice(at)].map((text, i) => ({ id: `o${i}`, text }));
		const said = await sentenceAt(db, r.video, Number(r.start_ms), r.transcript);
		const meaning = String(own?.meaning || r.meaning || right);
		out.set(r.id, {
			id: r.id, family: 'V1', video_id: r.youtube_video_id, start: said.start, end: said.end, burned: !!r.has_burned_subs,
			prompt: '', word: String(r.lemma), options, answer_id: `o${at}`,
			explain: [`${r.lemma}${r.ipa_us ? ` ${r.ipa_us}` : ''}: ${meaning}`, said.text && `“${said.text}”`].filter(Boolean).join('\n'),
			line: said.text || null, title: null,
		});
	}
	return out;
}

/** A missed word joins "My words", so review brings it back (a database trigger makes its review card) */
export async function keepWord(db: Db, userId: string, occurrenceId: string) {
	await db.raw(`
		INSERT INTO user_words (user_id, word, shown, forms, meaning, ipa, source, source_id, video_id, start_ms, end_ms, example)
		SELECT ?, e.norm, e.lemma, '{}', t.meaning, e.ipa_us, 'extensive', l.id, sv.youtube_video_id, o.start_ms, o.end_ms, NULL
		${PLACES}
		WHERE o.id = ?
		ON CONFLICT (user_id, word) DO NOTHING`, [userId, occurrenceId]);
}
