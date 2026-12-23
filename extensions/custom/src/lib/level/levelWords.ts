/**
 * "New words", the stage before the listening in a daily session: five words of the learner's level, each heard
 * in a sentence. The page teaches it, asks what it means, then asks to type it. Every word taught goes to
 * "My words" and comes back in review: a right guess today is not yet remembered.
 *
 * A question is one place of a word (lex_occurrences.id): a spot in an Extensive video, or owner_type 'word' for a
 * word with no video, whose example sentence the page reads aloud. The word must have a level (lex_entries.cefr, see
 * database/migrations/2027-02-07_word_levels.sql): one with no level is not asked. Which learner a meaning is for goes by the
 * meaning's own level (lex_senses.cefr), the word's when it has none. What a learner knows is kept per meaning too: who knows
 * "address" as a place can still be taught "address a problem". A meaning marked teach = false (rare, old) or merged into
 * another one is never taught and never a wrong answer. The team sets all this in /admin/library?tab=words.
 */
import { coverOf } from '../burnedSubs';
import { saveSenseReview } from '../senseReview';
import { vnDay } from '../days';
import { plainTr, subsOfLines } from '../lines';
import type { Question } from './levelQuestions';

type Db = any;
const BASE = 'vi-VN';

/**
 * Word levels a learner of each Level is taught, the preferred one first (docs/foundation.md 3.3). Set above the
 * listening Level: a learner usually knows words they cannot yet catch by ear, so words of their own level are known
 */
const BANDS: Record<number, string[]> = {
	1: ['A2', 'A1'], 2: ['A2', 'A1'], 3: ['B1', 'A2'], 4: ['B1', 'A2'], 5: ['B2', 'B1'],
	6: ['B2', 'B1'], 7: ['C1', 'B2'], 8: ['C1', 'B2'], 9: ['C1', 'B2'],
};

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1'];
/** This many words of a band marked "I know this word", and more than half of those met, move the learner up a band */
const KNOWN_UP = 6;

/**
 * The bands a learner is taught: the ones of their Level, moved up while they already know most words of the preferred
 * one. `moved` = moved up, so the band then counts before the videos of today's session.
 */
async function bandsFor(db: Db, userId: string, level: number): Promise<{ bands: string[]; moved: boolean }> {
	const res = await db.raw(`
		WITH known AS (
			SELECT s.entry_id, coalesce(s.cefr, e.cefr) AS cefr FROM learner_known_senses k JOIN lex_senses s ON s.id = k.sense_id JOIN lex_entries e ON e.id = s.entry_id
			WHERE k.user_id = :userId
		), met AS (
			SELECT entry_id, cefr FROM known
			UNION
			SELECT o.entry_id, coalesce(m.cefr, e.cefr) FROM plan_sessions s
			CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text(st->'items') x
			JOIN lex_occurrences o ON o.id = x::uuid JOIN lex_entries e ON e.id = o.entry_id LEFT JOIN lex_senses m ON m.id = o.sense_id
			WHERE s.user_id = :userId AND st->>'key' = 'words' AND jsonb_exists(st->'answers', x)
		)
		SELECT met.cefr, count(*) AS met, count(k.entry_id) AS known
		FROM met LEFT JOIN known k ON k.entry_id = met.entry_id AND k.cefr IS NOT DISTINCT FROM met.cefr
		GROUP BY met.cefr`, { userId });
	const passed = (band: string) => res.rows.some((r: any) => r.cefr === band && Number(r.known) >= KNOWN_UP && Number(r.known) * 2 > Number(r.met));
	const own = BANDS[level] ?? BANDS[5]!;
	let [first, second] = own as [string, string];
	while (first !== CEFR[CEFR.length - 1] && passed(first)) [first, second] = [CEFR[CEFR.indexOf(first) + 1]!, first];
	return { bands: [first, second], moved: first !== own[0] };
}

/** New words a learner may learn on My words in one Vietnam day (the session's own new words are not counted) */
export const NEW_WORDS_A_DAY = 10;
export async function newWordsLeft(db: Db, userId: string, day = vnDay()): Promise<number> {
	const row = (await db.raw(`
		SELECT (SELECT count(*) FROM user_words WHERE user_id = :userId AND learnt_on = :day)
		     + (SELECT count(*) FROM learner_sense_lessons WHERE user_id = :userId AND learnt_on = :day) AS n
	`, { userId, day })).rows[0];
	return Math.max(0, NEW_WORDS_A_DAY - (Number(row?.n) || 0));
}

/** Old words the words stage reviews before teaching new ones, at most (web docs/archive/one-daily-path-plan.md) */
export const WORD_REVIEW = 5;
/** How many of the learner's saved words are due for review now, at most WORD_REVIEW */
export async function dueWords(db: Db, userId: string): Promise<number> {
	const row = await db('review_cards').where({ user_id: userId, kind: 'word' }).where('due', '<=', db.fn.now()).whereNull('suspended_at').count('* as n').first();
	return Math.min(WORD_REVIEW, Number(row?.n) || 0);
}

/** What the stage teaches: single words, and phrases (phrasal verbs, set phrases, idioms) */
export const PHRASE_KINDS = ['phrase', 'phrasal_verb', 'idiom', 'chunk'];
/** Of every 5 new items, 2 are phrases */
const PHRASE_SHARE = 0.4;

/** A place a word can be asked at: it has a meaning, and either a spot in a video or no video at all */
const PLACES = `FROM lex_entries e
	JOIN lex_occurrences o ON o.entry_id = e.id AND o.owner_type IN ('el_lesson', 'word', 'example') AND o.sense_id IS NOT NULL
	LEFT JOIN el_lessons l ON o.owner_type = 'el_lesson' AND l.id = o.owner_id
	LEFT JOIN source_videos sv ON sv.id = coalesce(l.source_video_id, o.source_video_id) AND sv.youtube_video_id IS NOT NULL
	JOIN lex_sense_translations t ON t.sense_id = o.sense_id AND t.lang = '${BASE}' AND t.short <> ''
		AND (o.owner_type = 'word' OR (o.start_ms IS NOT NULL AND sv.id IS NOT NULL))`;
/** Another video's sentence (lib/wordExamples.ts) has no usage notes: for reviews, never the place a word is taught at.
 *  A place in a lesson is taught at only once the team turned the meaning on for the daily session (lex_occurrences.daily) */
const TAUGHT_AT = `o.owner_type <> 'example' AND o.daily`;

/** Meanings were written by different hands: same casing and no full stop, so the look never gives the answer away */
const tidy = (m: string) => m.trim().replace(/\.+$/, '').replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase());

/** Of every 5 new items, 2 are about a topic the learner likes; the rest is mostly words of no topic */
const TOPIC_SHARE = 0.4;

/**
 * Up to n new items the learner has not been taught that meaning of: not in an earlier session, not in their own word list,
 * not one they said they know. First 2 of every 5 on a topic they like, when they chose any (web docs/thiet-ke-chu-de.md, CD05);
 * 2 of every 5 are phrases. When one kind runs short the others fill its place.
 * `only` asks for one kind (the item that replaces a skipped one).
 */
export async function pickWords(db: Db, userId: string, level: number, videoIds: string[], n: number, only?: 'word' | 'phrase'): Promise<string[]> {
	const band = await bandsFor(db, userId, level);
	const likes = !only && !!(await db('user_topic_prefs').where('user_id', userId).first('topic'));
	const topical = likes ? await pickOf(db, userId, band, videoIds, ['word', ...PHRASE_KINDS], Math.round(n * TOPIC_SHARE), { liked: true }) : [];
	const left = n - topical.length;
	const phrased = topical.length ? Number((await db('lex_occurrences as o').join('lex_entries as e', 'e.id', 'o.entry_id').whereIn('o.id', topical).whereIn('e.kind', PHRASE_KINDS).count('* as n').first()).n) : 0;
	const wanted = only ? (only === 'phrase' ? n : 0) : Math.max(0, Math.round(n * PHRASE_SHARE) - phrased);
	const phrases = only === 'word' ? [] : await pickOf(db, userId, band, videoIds, PHRASE_KINDS, left, { not: topical });
	const words = only === 'phrase' ? [] : await pickOf(db, userId, band, videoIds, ['word'], left, { not: topical });
	const p = phrases.slice(0, Math.max(wanted, left - words.length));
	return [...topical, ...words.slice(0, left - p.length), ...p];
}

/**
 * Up to n of these kinds. Words said in a video of today's session come first, then the preferred band, then, for a
 * learner who chose topics, words of no topic and words with an example in a video they like.
 * `liked`: only words whose meaning is about a topic the learner likes. `not`: places whose words are already taken.
 * One meaning of a word at a time, its first one before the others.
 * What is known, learnt or saved is a meaning (migration 2027-04-26 gave the old word marks theirs) and stays so whatever other
 * meaning of the word is learnt. A saved word the lexicon did not have then is looked up now.
 */
async function pickOf(db: Db, userId: string, { bands, moved }: { bands: string[]; moved: boolean }, videoIds: string[], kinds: string[], n: number, { liked = false, not = [] }: { liked?: boolean; not?: string[] } = {}): Promise<string[]> {
	if (n < 1) return [];
	const order = `${moved ? 'cefr = :first DESC, today DESC' : 'today DESC, cefr = :first DESC'}, (chose AND general) DESC, favourite DESC`;
	const res = await db.raw(`
		WITH taught AS (
			SELECT x.id::uuid AS occurrence_id, pc.content #>> ARRAY['entries', x.id, 'question', 'sense_id'] AS sense_id
			FROM plan_sessions s LEFT JOIN plan_session_content pc ON pc.session_id = s.id
			CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
			CROSS JOIN LATERAL jsonb_array_elements_text((st->'items') || coalesce(st->'skipped', '[]'::jsonb)) AS x(id)
			WHERE s.user_id = :userId AND s.status <> 'dropped' AND st->>'key' = 'words'
		), learnt AS (
			SELECT sense_id FROM learner_known_senses WHERE user_id = :userId
			UNION SELECT sense_id FROM learner_sense_reviews WHERE user_id = :userId
			UNION SELECT coalesce(sense_id, user_word_sense(word, source_id, meaning)) FROM user_words WHERE user_id = :userId
			UNION SELECT h.sense_id::uuid FROM taught h WHERE h.sense_id IS NOT NULL
			UNION SELECT x.sense_id FROM taught h JOIN lex_occurrences x ON x.id = h.occurrence_id WHERE h.sense_id IS NULL AND x.sense_id IS NOT NULL
		), done AS (
			SELECT coalesce(m.merged_into, m.id) AS id FROM lex_senses m WHERE m.id IN (SELECT sense_id FROM learnt)
		), places AS (
			SELECT DISTINCT ON (e.id) o.id, coalesce(s.cefr, e.cefr) AS cefr, coalesce(sv.id = ANY(:videos::uuid[]), false) AS today, liked.topic IS NOT NULL AS favourite,
				EXISTS (SELECT 1 FROM user_topic_prefs c WHERE c.user_id = :userId) AS chose,
				NOT EXISTS (SELECT 1 FROM lex_sense_topics st WHERE st.sense_id = o.sense_id) AS general
			${PLACES}
			JOIN lex_senses s ON s.id = o.sense_id AND s.teach AND s.merged_into IS NULL
			LEFT JOIN video_tags vt ON vt.source_video_id = sv.id LEFT JOIN channel_tags ct ON ct.channel_name = sv.channel_name
			LEFT JOIN user_topic_prefs liked ON liked.user_id = :userId AND liked.topic = coalesce(l.topic, effective_topic(vt.topic, ct.apply_all, ct.topic, vt.ai_topic))
			WHERE e.kind = ANY(:kinds) AND e.cefr IS NOT NULL AND coalesce(s.cefr, e.cefr) = ANY(:bands) AND ${TAUGHT_AT}
				${liked ? 'AND EXISTS (SELECT 1 FROM lex_sense_topics st JOIN user_topic_prefs c ON c.topic = st.topic AND c.user_id = :userId WHERE st.sense_id = o.sense_id)' : ''}
				AND NOT EXISTS (SELECT 1 FROM lex_occurrences g WHERE g.id = ANY(:not::uuid[]) AND g.entry_id = e.id)
				AND s.id <> ALL(ARRAY(SELECT id FROM done))
				AND (coalesce(l.source_video_id, o.source_video_id) IS NULL OR coalesce(l.source_video_id, o.source_video_id) <> ALL(ARRAY(
					SELECT u.video_id FROM video_content_pool_uses u WHERE u.pool = 'test' AND u.video_id IS NOT NULL
					UNION SELECT p.video_id FROM video_content_pool p WHERE p.pool = 'test')))
			ORDER BY e.id, coalesce(sv.id = ANY(:videos::uuid[]), false) DESC, (o.owner_type = 'word' AND o.n IS NOT NULL), s.ord, liked.topic IS NOT NULL DESC, random()
		)
		SELECT id FROM places ORDER BY ${order}, random() LIMIT :n`,
		{ userId, videos: videoIds, bands, kinds, first: bands[0], not, n: n * 3 });
	// Some places cannot be asked (the word is not in the audio there): take spares, keep the first n that can
	const ids: string[] = res.rows.map((r: any) => r.id);
	const askable = await wordQuestions(db, ids, BASE);
	return ids.filter((id) => askable.has(id)).slice(0, n);
}

/** How far from its saved time a word is looked for: the times were worked out from captions and can be seconds off */
const NEAR_MS = 10000;

const plain = (t: string) => t.toLowerCase().replace(/’/g, "'");
/** The word as it may be said: itself or a regular ending (flap → flapping, ambush → ambushed, rely → relies) */
export const formsOf = (word: string) => {
	const w = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const out = [`${w}(s|es|d|ed|r|er|ing|ly|'s)?`];
	if (/e$/.test(word)) out.push(`${w.slice(0, -1)}(ing|ation)`);
	if (/[^aeiou]y$/.test(word)) out.push(`${w.slice(0, -1)}(ies|ied|ier|ily)`);
	if (/[aeiou][bdglmnprt]$/.test(word)) out.push(`${w}${w.slice(-1)}(ed|ing|er)`);
	return out.join('|');
};
const says = (text: string, words: string[]) => words.some((w) => new RegExp(`(^|[^a-z0-9])(${formsOf(w)})($|[^a-z0-9])`).test(plain(text)));

/** Forms formsOf() cannot make, met in example sentences that are read aloud */
export const IRREGULAR: Record<string, string> = {
	become: 'became', bind: 'bound', countryman: 'countrymen', get: 'got|gotten', kneel: 'knelt', outshine: 'outshone',
	overcome: 'overcame', overtake: 'overtook', rebuild: 'rebuilt', shrink: 'shrank|shrunk', strike: 'struck',
	swing: 'swung', undertake: 'undertook', win: 'won', flee: 'fled', leap: 'leapt', outgrow: 'outgrew|outgrown', schoolchild: 'schoolchildren',
};

/**
 * The word exactly as the sentence says it ("falls apart" for fall apart), for the page to blank and to accept as
 * typed; null when it cannot be found. The first word of a phrase may carry a regular ending too.
 */
export function heardIn(text: string, words: unknown[]): string | null {
	for (const w of words.map((x) => plain(String(x || '').trim())).filter(Boolean)) {
		const [head, ...rest] = w.split(/\s+/) as [string, ...string[]];
		const tail = rest.join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const forms = rest.length ? `${formsOf(w)}|(${formsOf(head)}) ${tail}` : [formsOf(w), IRREGULAR[w]].filter(Boolean).join('|');
		const m = new RegExp(`(^|[^a-z0-9])(${forms})(?![a-z0-9])`).exec(plain(text));
		// plain() keeps every character's place, so the cut is made in the sentence as written
		if (m) return text.slice(m.index + m[1]!.length, m.index + m[0].length);
	}
	return null;
}

/**
 * The sentence the word is really said in: the transcript line (else caption) nearest the saved time whose text has
 * the word. None near it: null, and the word is not asked there, since the learner would not hear it.
 */
async function sentenceWith(db: Db, videoId: string, at: number, forms: string[]) {
	const lines = await db('video_lines').where('source_video_id', videoId).where('start_ms', '<=', at + NEAR_MS).where('end_ms', '>=', at - NEAR_MS).select('id', 'start_ms', 'end_ms', 'text');
	return nearestSaying(lines.map((l: any) => ({ id: String(l.id), start: Number(l.start_ms), end: Number(l.end_ms), text: String(l.text) })), at, forms);
}

/** The choice sentenceWith makes, on lines already read (lib/wordPlaces.ts counts the places that have none) */
export function nearestSaying<T extends { start: number; end: number; text: string }>(lines: T[], at: number, forms: unknown[]): T | null {
	const words = forms.map((w) => plain(String(w || '').trim())).filter(Boolean);
	const away = (c: { start: number; end: number }) => (at < c.start ? c.start - at : at >= c.end ? at - c.end + 1 : 0);
	return lines
		.filter((c) => c.end - c.start <= 15000 && away(c) <= NEAR_MS && says(c.text, words))
		.sort((x, y) => away(x) - away(y) || (x.end - x.start) - (y.end - y.start))[0] ?? null;
}

/** The longest a sentence before may be: more is a wait, not context */
const BEFORE_MS = 8000;

/** The sentence that ends where `start` begins (a short pause at most); null when there is none or it is too long */
async function lineBefore(db: Db, videoId: string, start: number) {
	const rows = await db('video_lines').where('source_video_id', videoId)
		.where('start_ms', '<', start - 500).where('start_ms', '>=', start - BEFORE_MS)
		.where('end_ms', '<=', start + 300).where('end_ms', '>=', start - 3000)
		.orderByRaw(`end_ms DESC, (kind = 'sentence') DESC`).select('id', 'start_ms', 'text').limit(1);
	return rows[0] ? { id: String(rows[0].id), start: Number(rows[0].start_ms), text: String(rows[0].text) } : null;
}

/** A line's translation as plain text */
const subText = (t?: string) => (t ? plainTr(t) : null);

/**
 * Each phrase of "how it is used" with a video where someone says it, word for word, other than the sentence the
 * question played. A full caption line is preferred over a fragment. A phrase nobody says has no clip.
 */
async function withClips(db: Db, usage: { en: string; tr: string }[], heard: string, lang: string) {
	return Promise.all(usage.map(async (u) => {
		const like = `%${u.en.replace(/[\\%_]/g, '\\$&')}%`;
		const line = (await db.raw(`
			SELECT v.id, v.start_ms, v.end_ms, v.text, sv.youtube_video_id, sv.has_burned_subs, sv.burned_subs_band
			FROM video_lines v JOIN source_videos sv ON sv.id = v.source_video_id AND sv.youtube_video_id IS NOT NULL
			WHERE v.text ILIKE ? AND v.text <> ?
			ORDER BY length(v.text) BETWEEN 25 AND 120 DESC, md5(v.id::text) LIMIT 1`, [like, heard])).rows[0];
		if (!line) return { ...u, clip: null };
		const subs = await subsOfLines(db, [line.id], lang);
		return { ...u, clip: { video_id: line.youtube_video_id, start: Number(line.start_ms), end: Number(line.end_ms), burned: coverOf(line), text: String(line.text), tr: subText(subs.get(line.id)?.text) } };
	}));
}

/** A saved pair is "[meet] a deadline": the bracketed words are the gap. Null when it cannot be asked */
function pairOf(p?: { en?: string; tr?: string; wrong?: string[] } | null): Question['pair'] {
	const m = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/.exec(p?.en ?? '');
	return m && p?.wrong?.length ? { before: m[1]!, answer: m[2]!, after: m[3]!, wrong: p.wrong, tr: p.tr || '' } : null;
}

type Cand = { sense: string; entry: string; short: string };
const POOLS = new Map<string, { at: number; rows: Cand[] }>();
const POOL_MS = 10 * 60 * 1000;
function hashOf(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}
/** Every sense that can stand as a wrong answer for a word of this part of speech (not one only lessons use, still unchecked). lang null = the English gloss */
async function wrongPool(db: Db, lang: string | null, pos: string | null, basicOnly: boolean, phrase: boolean): Promise<Cand[]> {
	const key = `${lang}|${pos}|${basicOnly}|${phrase}`;
	const hit = POOLS.get(key);
	if (hit && Date.now() - hit.at < POOL_MS) return hit.rows;
	const rows = (await db.raw(`
		SELECT s.id AS sense, s.entry_id AS entry, ${lang ? 't.short' : 's.gloss_en'} AS short
		FROM lex_senses s ${lang ? 'JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = ?' : ''}
		WHERE s.teach AND s.merged_into IS NULL AND NOT EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id HAVING NOT bool_or(o.daily)) AND s.pos IS NOT DISTINCT FROM ? AND ${lang ? "t.short <> ''" : "s.gloss_en IS NOT NULL AND s.gloss_en <> ''"}
			AND (?::boolean = false OR s.source = 'basic_words')
			AND (NOT ?::boolean OR EXISTS (SELECT 1 FROM lex_entries p WHERE p.id = s.entry_id AND p.kind <> 'word' AND p.cefr IS NOT NULL))`,
		[...(lang ? [lang] : []), pos, basicOnly, phrase])).rows.map((x: any) => ({ sense: String(x.sense), entry: String(x.entry), short: String(x.short) }));
	POOLS.set(key, { at: Date.now(), rows });
	return rows;
}

/** Wrong meanings near the right one in length, other words' senses taken by a hash of `seed` (the same three each time).
 *  One is at least as long as the right one when there is such a meaning: the longest choice must not give the answer away */
function pickWrong(pool: Cand[], entry: string, right: string, seed: string, n: number): string[] {
	const lo = Math.max(1, Math.floor(right.length / 2));
	const hi = right.length * 2 + 10;
	const seen = new Set([right.toLowerCase()]);
	const near = pool.filter((x) => x.entry !== entry && x.short.length >= lo && x.short.length <= hi)
		.map((x) => ({ x, h: hashOf(seed + x.sense) })).sort((m, k) => m.h - k.h);
	const out = near.slice(0, 12).map((m) => tidy(m.x.short)).filter((x) => !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase())).slice(0, n);
	if (out.length === n && out.every((x) => x.length < right.length)) {
		const long = near.map((m) => tidy(m.x.short)).find((x) => x.length >= right.length && !seen.has(x.toLowerCase()));
		if (long) out[n - 1] = long;
	}
	return out;
}

/**
 * Wrong answers for "what does this word mean" in the review of an old word (Vietnamese only): the same pool as the
 * new words stage, so a common word sits among common meanings and no rare one ("phản xạ kế") gives the answer away.
 * The word's level-list senses first, the whole dictionary when they are too few. Null: the word is not in the lexicon.
 */
export async function meaningChoices(db: Db, word: string, right: string, n = 3): Promise<string[] | null> {
	const e = (await db.raw(`
		SELECT e.id, e.kind, s.pos FROM lex_entries e JOIN lex_senses s ON s.entry_id = e.id
		WHERE e.norm = ? ORDER BY (s.teach AND s.merged_into IS NULL) DESC, (s.source = 'basic_words') DESC, s.id LIMIT 1`, [word.trim().toLowerCase()])).rows[0];
	if (!e) return null;
	const phrase = e.kind !== 'word';
	const pick = async (basic: boolean) => pickWrong(await wrongPool(db, BASE, e.pos ?? null, basic, phrase), String(e.id), tidy(right), word, n);
	const basic = await pick(true);
	return basic.length >= 2 ? basic : pick(false);
}

/** Word questions by occurrence id, in the shape of any other question. Ids that are not one are left out. */
export async function wordQuestions(db: Db, ids: string[], lang: string): Promise<Map<string, Question>> {
	const out = new Map<string, Question>();
	if (!ids.length) return out;
	const rows = (await db.raw(`
		SELECT o.id, o.owner_type, o.start_ms, o.end_ms, vl.text AS line_text, o.line_id, o.surface, o.sense_id, o.cover_video, e.id AS entry_id, e.kind, e.lemma, coalesce(s.ipa_us, e.ipa_us) AS ipa_us, s.pos, s.source, s.example_en, s.gloss_en, t.short, t.meaning,
			t.example_tr, sv.id AS video, sv.youtube_video_id, sv.has_burned_subs, sv.burned_subs_band
		${PLACES}
		LEFT JOIN video_lines vl ON vl.id = o.line_id
		JOIN lex_senses s ON s.id = o.sense_id
		WHERE o.id = ANY(?::uuid[])`, [ids])).rows;
	for (const r of rows) {
		// A word outside the Extensive videos: its own clip when it has one, else its example read aloud
		const clip = r.owner_type !== 'el_lesson' && r.youtube_video_id && r.line_text ? { start: Number(r.start_ms), end: Number(r.end_ms), text: String(r.line_text) } : null;
		const voiced = r.owner_type === 'word' && !clip;
		const said: { id?: string; start: number; end: number; text: string } | null = clip ?? (voiced ? { start: 0, end: 0, text: String(r.example_en || r.lemma) } : await sentenceWith(db, r.video, Number(r.start_ms), [r.surface, r.lemma]));
		if (!said) continue;
		const before = voiced || clip ? null : await lineBefore(db, r.video, said.start);
		const subs = await subsOfLines(db, [said.id ?? r.line_id ?? null, before?.id ?? null], lang);
		const own = lang === BASE ? null : await db('lex_sense_translations').where({ sense_id: r.sense_id, lang }).first('short', 'meaning', 'example_tr');
		// No translation in this language: fall back to the base text, the English gloss (lexicon-spec §8), never to Vietnamese
		const fallback = lang !== BASE && !own;
		const right = tidy(String(own?.short || (fallback && r.gloss_en) || r.short));
		// Three meanings of other words of the same part of speech. Ordered by a hash, so asking again gives the same
		// question: the answer is graded against what the page showed
		// A phrase is set among other taught phrases: a word's meaning or a whole spoken line beside it gives it away
		const phrase = r.kind !== 'word';
		// The candidate meanings (same language, same part of speech) are read once and kept for a few minutes;
		// each question takes its three from them by a hash of its own id, so the same question gets the same three
		const pool = await wrongPool(db, fallback ? null : own ? lang : BASE, r.pos, r.source === 'basic_words', phrase);
		const others = pickWrong(pool, String(r.entry_id), right, String(r.id), 3);
		if (others.length < 2) continue;
		const at = parseInt(String(r.id).replace(/-/g, '').slice(0, 6), 16) % (others.length + 1);
		const options = [...others.slice(0, at), right, ...others.slice(at)].map((text, i) => ({ id: `o${i}`, text }));
		// The other common meanings of the word, shown after the answer
		const more = (await db.raw(`
			SELECT s.pos, coalesce(x.short, ${fallback ? 's.gloss_en, ' : ''}t.short) AS short, s.gloss_en, s.example_en, coalesce(x.example_tr, ${fallback ? 'NULL, ' : ''}t.example_tr) AS example_tr
			FROM lex_senses s
			JOIN lex_sense_translations t ON t.sense_id = s.id AND t.lang = ?
			LEFT JOIN lex_sense_translations x ON x.sense_id = s.id AND x.lang = ?
			WHERE s.entry_id = ? AND s.id <> ? AND s.source IN ('basic_words', 'admin') AND s.teach AND s.merged_into IS NULL
			ORDER BY s.ord`, [BASE, lang, r.entry_id, r.sense_id])).rows
			.map((m: any) => ({ pos: m.pos as string | null, text: String(m.short), en: m.gloss_en && m.gloss_en !== m.short ? String(m.gloss_en) : null, example: m.example_en as string | null, tr: m.example_tr as string | null }));
		const meaning = String(own?.meaning || (fallback ? right : r.meaning) || right);
		// The learner's language, else English; never Vietnamese for someone who does not read it
		const notes: any[] = await db('lex_notes').where({ occurrence_id: r.id }).whereIn('lang', [lang, 'en-US']);
		const note = notes.find((x) => x.lang === lang) ?? notes.find((x) => x.lang === 'en-US');
		out.set(r.id, {
			id: r.id, family: 'V1', video_id: voiced ? '' : r.youtube_video_id, start: said.start, end: said.end,
			cover_video: !!r.cover_video, burned: r.cover_video ? true : coverOf(r),
			prompt: '', word: String(r.lemma), sense_id: r.sense_id, ipa: r.ipa_us || null, meaning: right, meaning_en: !fallback && r.gloss_en ? String(r.gloss_en) : null, pos: r.pos || null,
			line_tr: voiced ? own?.example_tr || (fallback ? null : r.example_tr) || null : clip ? subText(subs.get(r.line_id)?.text) : subText(subs.get(said.id ?? '')?.text),
			// Only the learner's own language: another language's words are not in this translation
			line_mark: notes.find((x) => x.lang === lang)?.mark || null,
			before: before ? { start: before.start, text: before.text, tr: subText(subs.get(before.id)?.text) } : null, options, answer_id: `o${at}`,
			explain: [`${r.lemma}${r.ipa_us ? ` ${r.ipa_us}` : ''}: ${meaning}`, said.text && `“${said.text}”`, voiced && (own?.example_tr || (fallback ? null : r.example_tr))].filter(Boolean).join('\n'),
			line_id: voiced ? null : said.id ?? r.line_id ?? null, note: note?.note || null, pair: pairOf(note?.pair), usage: await withClips(db, note?.usage ?? [], said.text, lang), more, line: said.text || null, title: null,
			heard_as: heardIn(said.text, [r.surface, r.lemma]),
		});
	}
	return out;
}

/** A taught meaning joins "My words" with a review card of its own (a database trigger makes it), so review brings it back from the next day */
export async function keepWord(db: Db, userId: string, occurrenceId: string, issuedSenseId?: string, standalone = false) {
	// Replayed from the sentence the question played, not from the saved time (which can miss the word)
	const q = (await wordQuestions(db, [occurrenceId], BASE)).get(occurrenceId);
	if (!q) {
		if (standalone && issuedSenseId && await db('learner_sense_lessons').where({ user_id: userId, sense_id: issuedSenseId }).first('sense_id')) return 'saved';
		if (!standalone && issuedSenseId) await db.transaction((trx: Db) => saveSenseReview(trx, userId, issuedSenseId));
		return 'unavailable';
	}
	return db.transaction(async (trx: Db) => {
		if (standalone) await trx('directus_users').where('id', userId).forNoKeyUpdate().first('id');
		const occurrence = await trx('lex_occurrences').where('id', occurrenceId).first('sense_id');
		const senseId = issuedSenseId ?? q.sense_id;
		if (!senseId) return 'unavailable';
		if (standalone && await trx('learner_sense_lessons').where({ user_id: userId, sense_id: senseId }).first('sense_id')) return 'saved';
		if (occurrence?.sense_id !== senseId) {
			if (!standalone && issuedSenseId) await saveSenseReview(trx, userId, issuedSenseId);
			return 'unavailable';
		}
		const day = standalone ? vnDay() : null;
		if (day && !await newWordsLeft(trx, userId, day)) return 'limit';
		if (!await saveSenseReview(trx, userId, senseId, occurrenceId)) return 'unavailable';
		// Saved before the lexicon had the word: that row gets its meaning first, so the same one is not kept twice
		await trx.raw(`UPDATE user_words u SET sense_id = user_word_sense(u.word, u.source_id, u.meaning) FROM lex_occurrences o JOIN lex_entries e ON e.id = o.entry_id
			WHERE o.id = ? AND u.user_id = ? AND u.word = e.norm AND u.sense_id IS NULL
				AND NOT EXISTS (SELECT 1 FROM user_words x WHERE x.user_id = u.user_id AND x.word = u.word AND x.sense_id IS NOT NULL)`, [occurrenceId, userId]);
		await trx.raw(`
			INSERT INTO user_words (user_id, word, sense_id, shown, forms, meaning, ipa, source, source_id, video_id, start_ms, end_ms, example)
			SELECT ?, e.norm, o.sense_id, e.lemma, '{}', t.meaning, coalesce(s.ipa_us, e.ipa_us), CASE WHEN o.owner_type = 'word' THEN 'dict' ELSE 'extensive' END, l.id, sv.youtube_video_id, CASE WHEN o.owner_type = 'word' THEN o.start_ms ELSE ?::int END, CASE WHEN o.owner_type = 'word' THEN o.end_ms ELSE ?::int END, s.example_en
			${PLACES}
			JOIN lex_senses s ON s.id = o.sense_id
			WHERE o.id = ?
			ON CONFLICT DO NOTHING`, [userId, q.start, q.end, occurrenceId]);
		if (day) await trx('learner_sense_lessons').insert({ user_id: userId, sense_id: senseId, learnt_on: day });
		return 'saved';
	});
}
