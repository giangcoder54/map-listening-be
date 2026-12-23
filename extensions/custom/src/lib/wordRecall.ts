/**
 * An old word in the words stage of a Level session, asked by ear: the sentence plays with the word left out and the
 * learner types it (web components/level/WordRecall.vue). Three ways to ask, easier to harder:
 *   meaning  the translation is under the gap, so the meaning is known and only the word is typed
 *   heard    no translation: type the word, then choose its meaning
 *   blind    the same, and nothing is written at all until the sentence has been heard once
 * The sentence always has the word in the sense the learner was taught: another video is used only when it is known to
 * say that sense (the same sense in lex_occurrences, or a word with one sense only), else the sentence of the lesson.
 * Of several, a video the learner has not met the word in comes first.
 */
import { coverOf, type Cover } from './burnedSubs';
import { heardIn, wordQuestions } from './level/levelWords';
import { cleanIpa } from './meanings';
import { freshFirst, HEARABLE, videosMet } from './wordPlaces';

type Db = any;
export type RecallStyle = 'meaning' | 'heard' | 'blind';
type Line = { video_id: string; start: number; end: number; text: string };
export type Recall = {
	style: RecallStyle; clip: { video_id: string; start: number; end: number }; burned: Cover;
	word: string; heard: string; parts: string[]; ipa: string | null; meaning: string | null;
	line_tr: string | null; line_mark: string | null; options: string[];
	/** The place of the lexicon it plays, when it is one: what a right answer proves is kept by it (lib/senseListening.ts) */
	place: string | null;
};

/**
 * The first review shows the translation, unless the meaning was right when the word was learnt. After that never: the
 * translation lets the word be guessed without hearing it. The other two take turns, so no way comes twice in a row.
 */
export const recallStyle = (streak: number, reviewed: boolean, learntRight: boolean): RecallStyle =>
	streak < 1 ? (!reviewed && learntRight ? 'heard' : 'meaning') : streak % 2 ? 'blind' : 'heard';

/** The sentence cut at every place it says the word; null when it does not */
export const partsOf = (text: string, heard: string | null): string[] | null => {
	if (!heard) return null;
	const parts = text.split(new RegExp(`(?<![A-Za-z0-9'’])${heard.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'gi'));
	return parts.length > 1 ? parts : null;
};

/**
 * Where the learner met this meaning (else the lexicon's own place for it) and where else it can be heard: the videos they have not met it in first, then
 * the one met longest ago (lib/wordPlaces.ts). `turn` = the streak, for a word with no history kept.
 */
async function placesOf(db: Db, r: any, userId: string, turn: number): Promise<{ own: string | null; others: string[]; senses: number }> {
	const [mine, count] = await Promise.all([
		db.raw(`
			SELECT o.id, o.sense_id FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id AND e.norm = :word
			LEFT JOIN learner_sense_contexts c ON c.occurrence_id = o.id AND c.sense_id = o.sense_id AND c.user_id = :userId
			JOIN lex_senses s ON s.id = o.sense_id AND coalesce(s.merged_into, s.id) = kept_sense(:sense)
			WHERE c.user_id IS NOT NULL OR o.owner_id = :sourceId OR o.owner_type = 'word'
			ORDER BY (c.user_id IS NOT NULL) DESC, (o.owner_id = :sourceId) DESC NULLS LAST, c.saved_at NULLS LAST, (o.sense_id = :sense) DESC, o.id LIMIT 1`,
		{ word: r.word, sense: r.sense_id ?? null, userId, sourceId: r.source_id ?? null }),
		db.raw('SELECT count(*) AS n FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id WHERE e.norm = ? AND s.merged_into IS NULL', [r.word]),
	]);
	const own = mine.rows[0], senses = Number(count.rows[0]?.n) || 0;
	if (!own) return { own: null, others: [], senses };
	const [others, met] = await Promise.all([
		db.raw(`SELECT o.id, sv.id AS video ${HEARABLE} AND o.sense_id = ? AND o.id <> ? ORDER BY o.id`, [own.sense_id, own.id]),
		videosMet(db, userId, own.sense_id),
	]);
	return { own: own.id, others: freshFirst<{ id: string; video: string }>(others.rows, met, turn).map((x) => x.id), senses };
}

/** Another place of the same meaning for the "Review now" of My words, as a question; null when there is none to hear */
export async function otherPlace(db: Db, r: any, userId: string, lang: string) {
	const { others } = await placesOf(db, r, userId, Number(r.right_streak) || 0);
	const asked = await wordQuestions(db, others.slice(0, 6), lang.includes('-') ? lang : lang === 'en' ? 'en-US' : 'vi-VN');
	for (const id of others) { const q = asked.get(id); if (q?.video_id && q.line && q.heard_as) return q; }
	return null;
}

/** The meaning was right on the day the word was taught */
async function learntRight(db: Db, userId: string, occurrenceId: string | null): Promise<boolean> {
	if (!occurrenceId) return false;
	return !!(await db.raw(`
		SELECT 1 FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
		WHERE s.user_id = ? AND st->>'key' = 'words' AND st->'answers'->?->>'right' = 'true' LIMIT 1`, [userId, occurrenceId])).rows.length;
}

/** The translation of a line and whether its video has subtitles drawn in, for a line found by its video and time */
async function lineInfo(db: Db, line: Line, lang: string) {
	const video = await db('source_videos').where('youtube_video_id', line.video_id).first('id', 'has_burned_subs', 'burned_subs_band');
	const tr = video ? (await db.raw(`
		SELECT t.text FROM video_lines v JOIN video_line_translations t ON t.line_id = v.id AND t.languages_code = ? AND t.source_hash = md5(v.text)
		WHERE v.source_video_id = ? AND abs(v.start_ms - ?) < 600 AND v.text = ? LIMIT 1`, [lang, video.id, line.start, line.text])).rows[0]?.text : null;
	return { burned: coverOf(video), tr: tr ? String(tr).replace(/\*\*|\{\{|\}\}/g, '') : null };
}

const isTest = async (db: Db, youtubeId: string) => !!(await db.raw(`
	SELECT 1 FROM source_videos v WHERE v.youtube_video_id = ? AND (
		EXISTS (SELECT 1 FROM video_content_pool_uses u WHERE u.video_id = v.id AND u.pool = 'test')
		OR EXISTS (SELECT 1 FROM video_content_pool p WHERE p.video_id = v.id AND p.pool = 'test')) LIMIT 1`, [youtubeId])).rows.length;

/**
 * One due word (a user_words row with its card) as the exercise to do now.
 * `lang` is the short code the review routes read ("vi"); `find` gives the line of a video by the old rules of review
 * (0 the saved one, 1 another video's); `meaningOf` the meaning as a choice; `wrongOf` the wrong ones.
 */
export async function wordRecall(db: Db, r: any, userId: string, lang: string, tools: {
	find: (streak: number) => Promise<Line | null>;
	meaningOf: () => Promise<{ meaning: string; pos: string | null }>;
	wrongOf: (meaning: string, pos: string | null) => Promise<string[]>;
}): Promise<Recall> {
	const streak = Number(r.right_streak) || 0;
	const forms = [r.shown, r.word, ...(r.forms || [])];
	const full = lang.includes('-') ? lang : lang === 'en' ? 'en-US' : 'vi-VN';
	const { own, others, senses } = await placesOf(db, r, userId, streak);
	const style = recallStyle(streak, !!r.last_review, await learntRight(db, userId, own));
	const asked = await wordQuestions(db, [own, ...others].filter(Boolean) as string[], full);
	const q0 = own ? asked.get(own) : undefined;
	const known = await tools.meaningOf();
	const meaning = q0?.meaning || known.meaning || null;
	const wrong = !meaning || style === 'meaning' ? [] : q0 ? q0.options.filter((o) => o.id !== q0.answer_id).map((o) => o.text) : await tools.wrongOf(meaning, known.pos);
	const base = { style, word: String(r.shown), ipa: q0?.ipa || cleanIpa(r.ipa) || null, meaning, options: meaning && wrong.length ? [meaning, ...wrong.slice(0, 3)] : [] };

	const fromQuestion = (id: string | null): Recall | null => {
		const q = id ? asked.get(id) : undefined;
		const parts = q?.line ? partsOf(q.line, q.heard_as ?? null) : null;
		return q && parts ? { ...base, place: id, clip: { video_id: q.video_id, start: q.start, end: q.end }, burned: q.burned, heard: q.heard_as!, parts, line_tr: q.line_tr ?? null, line_mark: q.line_mark ?? null } : null;
	};
	const fromLine = async (line: Line | null): Promise<Recall | null> => {
		const heard = line?.text ? heardIn(line.text, forms) : null;
		const parts = line ? partsOf(line.text, heard) : null;
		if (!line || !heard || !parts || await isTest(db, line.video_id)) return null;
		const info = await lineInfo(db, line, full);
		return { ...base, place: null, clip: { video_id: line.video_id, start: line.start, end: line.end }, burned: info.burned, heard, parts, line_tr: info.tr, line_mark: null };
	};

	let out: Recall | null = null;
	if (streak >= 1) {
		for (let i = 0; i < others.length && !out; i++) out = fromQuestion(others[i]!);
		if (!out && senses <= 1) out = await fromLine(await tools.find(streak));
	}
	// The lexicon's own place with no video is read aloud: a word of one meaning is better heard in a video that says it
	const aloud = !!own && !asked.get(own)?.video_id;
	if (!out && aloud && senses <= 1) out = await fromLine(await tools.find(0)) ?? await fromLine(await tools.find(1));
	out ??= fromQuestion(own);
	out ??= await fromLine(await tools.find(0));
	// A word of several senses with no sentence of its own is not asked in a video that may mean something else
	if (!out && senses <= 1) out = await fromLine(await tools.find(1));
	if (out) return out;
	// No video says it: the page reads its example aloud, else the word itself
	const text = [r.example, r.shown].map((t) => String(t || '')).find((t) => partsOf(t, heardIn(t, forms)));
	const heard = text ? heardIn(text, forms)! : String(r.shown);
	return { ...base, place: null, clip: { video_id: '', start: 0, end: 0 }, burned: false, heard, parts: text ? partsOf(text, heard)! : ['', ''], line_tr: null, line_mark: null };
}
