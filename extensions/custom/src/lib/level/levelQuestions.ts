/**
 * An item of the shared index (learn_items) as a question on the screen: the audio, the prompt, the choices,
 * read from the item's own tables in the learner's language, the base (Vietnamese) text where there is none.
 *
 * An empty prompt means "which did you hear?" (or, for a typed one, "type the missing words"): the page writes it
 * (UI text lives in the web's locale files).
 *
 * Two shapes: pick one of the options, or `typed` = dictation of the missing words of an Intensive sentence (il_trap).
 */
import { coverOf, type Cover } from '../burnedSubs';
import { choicesFor, targetOf, type PoolClip } from '../runs';
import { answerOf } from '../lessons';
import { normalizeAnswer } from '../../v1/engagementRoutes';
import { wordQuestions } from './levelWords';
import { applyBankChannelVersion, matchingBankRevision, type BankRevisionRef } from '../bankQuestionRevision';

type Db = any;
export const BASE = 'vi-VN';

/** An answer the page can act on: an HTTP status and a code */
export class LevelError extends Error {
	constructor(public status: number, public code: string) { super(code); }
}

export type Question = {
	id: string; family: string
	video_id: string; start: number; end: number; burned: Cover
	/** Hide just this vocabulary occurrence, independently of the source video's subtitles. */
	cover_video?: boolean
	prompt: string; options: { id: string; text: string }[]
	answer_id: string; explain: string | null
	/** dictation: the sentence around the gap and the words to type. No options. */
	typed?: { before: string; after: string; answer: string; /** all of it is typed: one sentence, or 2-3 in a row (lib/level/dictation.ts) */ whole?: 'sentence' | 'run' }
	/** the sentence said right before a whole one, played first with its text, to get into the talk */
	lead_in?: { start: number; text: string; tr: string | null }
	/** a new word: the page asks what it means (lib/level/levelWords.ts). An empty video_id = the page reads `line` aloud */
	word?: string
	sense_id?: string
	ipa?: string | null
	/** for the card that teaches the word before asking: its meaning, kind and the sentence's translation */
	meaning?: string
	pos?: string | null
	line_tr?: string | null
	line_mark?: string | null
	/** a new word: the shared line `line` is read from (admin report screen), null when the sentence has none */
	line_id?: string | null
	/** a new word: the word exactly as `line` says it ("falls apart" for fall apart) */
	heard_as?: string | null
	/** a new word in a video: the sentence said just before, played first so there is something to guess from */
	before?: { start: number; text: string; tr: string | null } | null
	/** shown after the guess: what the word means in this sentence, and what it often goes with (table lex_notes) */
	note?: string | null
	/** `clip`: another video where someone says the phrase, when there is one */
	/** Fill the gap: the word that goes with the taught one ("___ a deadline": meet), and words that do not */
	pair?: { before: string; answer: string; after: string; wrong: string[]; tr: string } | null
	usage?: { en: string; tr: string; clip?: { video_id: string; start: number; end: number; burned: Cover; text: string; tr: string | null } | null }[]
	/** the word's other meanings */
	more?: { pos: string | null; text: string; en: string | null; example: string | null; tr: string | null }[]
	/** The meaning in English, shown with the learner's own; null when `meaning` is already the English one */
	meaning_en?: string | null
	/** a minimal pair: two words that sound alike, shown side by side */
	pair?: boolean
	/** what is said, for "a sentence you can hear now" */
	line: string | null
	/** the lesson the audio comes from, for the title of a stage */
	title: string | null
};

const plain = (t: unknown) => String(t || '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
const list = (v: unknown): string[] => {
	const x = typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return []; } })() : v;
	return Array.isArray(x) ? x.map(String) : [];
};

/** Translations of lesson text: table keyed (lesson_id, lang, key) */
async function translations(db: Db, table: 'el_translations' | 'il_translations', lessonIds: string[], lang: string) {
	const out = new Map<string, string>();
	if (lang === BASE || !lessonIds.length) return out;
	for (const r of await db(table).whereIn('lesson_id', lessonIds).where('lang', lang).select('lesson_id', 'key', 'text')) out.set(`${r.lesson_id}:${r.key}`, r.text);
	return out;
}

/** The sentence cut around the first whole-word match of the trap; null when it is not there */
export function gapOf(text: string, phrase: string) {
	const esc = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]").replace(/\s+/g, '\\s+');
	if (!esc) return null;
	const m = new RegExp(`(^|[^A-Za-z0-9'’])(${esc})(?![A-Za-z0-9'’])`, 'i').exec(text);
	if (!m) return null;
	const at = m.index + m[1]!.length;
	return { before: text.slice(0, at), after: text.slice(at + m[2]!.length), answer: m[2]! };
}

/** The questions of these items, by item id. An item whose source is gone or has no choices is left out. */
export async function questionsOf(db: Db, itemIds: string[], lang: string, bankRevisions?: Map<string, BankRevisionRef>): Promise<Map<string, Question>> {
	const out = new Map<string, Question>();
	if (!itemIds.length) return out;
	const items = await db('learn_items').whereIn('id', itemIds).select('id', 'source', 'source_id', 'source_key', 'family', 'format', 'cover_video');
	// the ids that are not in the index are the new words of a session
	const indexed = new Set(items.map((i: any) => i.id));
	for (const [id, q] of await wordQuestions(db, itemIds.filter((x) => !indexed.has(x)), lang)) out.set(id, q);
	const idsOf = (source: string) => items.filter((i: any) => i.source === source).map((i: any) => i.source_id);

	const clipIds = idsOf('clip');
	const clips = clipIds.length ? await db('listening_clips as c')
		.join('listening_lessons as l', 'l.id', 'c.lesson_id')
		.join('source_videos as sv', 'sv.id', 'c.source_video_id')
		.whereIn('c.id', clipIds)
		.select('c.id', 'c.answer', 'c.transcript', 'c.step', 'c.role', 'c.challenge_mode', 'c.focus_text', 'c.choices', 'c.start_ms', 'c.end_ms', 'l.text as lesson_text', 'sv.youtube_video_id', 'sv.has_burned_subs', 'sv.burned_subs_band',
			db.raw('(SELECT json_object_agg(q.lang, q.question ORDER BY q.lang) FROM listening_clip_questions q WHERE q.clip_id = c.id) AS questions'),
			...(bankRevisions ? [
				db.raw(`(SELECT jsonb_build_object('clip_id', h.clip_id, 'revision', r.revision, 'content', r.content)
					FROM bank_question_channel_heads h JOIN bank_question_revisions r USING (clip_id, revision)
					WHERE h.clip_id = c.id AND h.channel = 'daily') AS channel_version`),
				db.raw(`(SELECT jsonb_build_object('revision', r.revision, 'content', r.content)
					FROM bank_question_revisions r WHERE r.clip_id = c.id ORDER BY r.revision DESC LIMIT 1) AS saved_revision`),
			] : [])) : [];

	const elIds = idsOf('el_question');
	const el = elIds.length ? await db('el_questions as q')
		.join('el_lessons as l', 'l.id', 'q.lesson_id')
		.join('source_videos as sv', 'sv.id', 'l.source_video_id')
		.leftJoin('el_segments as g', 'g.id', 'q.segment_id')
		.whereIn('q.id', elIds)
		.select('q.id', 'q.lesson_id', 'q.prompt', 'q.options', 'q.answer', 'q.explain', 'l.title', 'sv.youtube_video_id', 'sv.has_burned_subs', 'sv.burned_subs_band',
			db.raw('coalesce(g.start_ms, l.start_ms) AS start_ms'), db.raw('coalesce(g.end_ms, l.end_ms) AS end_ms')) : [];
	const elTr = await translations(db, 'el_translations', [...new Set<string>(el.map((x: any) => x.lesson_id))], lang);

	const ilIds = idsOf('il_gist');
	const il = ilIds.length ? await db('il_lessons as l').join('source_videos as sv', 'sv.id', 'l.source_video_id').whereIn('l.id', ilIds)
		.select('l.id', 'l.title', 'l.gist_prompt', 'l.gist_options', 'l.gist_answer', 'l.gist_explain', 'l.start_ms', 'l.end_ms', 'sv.youtube_video_id', 'sv.has_burned_subs', 'sv.burned_subs_band') : [];
	const ilTr = await translations(db, 'il_translations', il.map((x: any) => x.id), lang);

	const trapIds = idsOf('il_trap');
	const traps = trapIds.length ? await db('il_sentences_v as s').join('il_lessons as l', 'l.id', 's.lesson_id').join('source_videos as sv', 'sv.id', 'l.source_video_id')
		.whereIn('s.id', trapIds).select('s.id', 's.text', 's.traps', 's.start_ms', 's.end_ms', 'sv.youtube_video_id', 'sv.has_burned_subs', 'sv.burned_subs_band') : [];
	const trapBy = new Map<string, any>(traps.map((x: any) => [x.id, x]));

	const testIds = idsOf('test_question');
	const test = testIds.length ? await db('test_questions as q').join('source_videos as sv', 'sv.id', 'q.source_video_id').whereIn('q.id', testIds)
		.select('q.id', 'q.prompt', 'q.options', 'q.answer', 'q.explain', 'q.heard', 'q.start_ms', 'q.end_ms', 'sv.youtube_video_id', 'sv.has_burned_subs', 'sv.burned_subs_band') : [];
	const testTr = new Map<string, string>();
	if (lang !== BASE && test.length) {
		for (const r of await db('test_question_translations').whereIn('question_id', testIds).where('lang', lang).select('question_id', 'key', 'text')) testTr.set(`${r.question_id}:${r.key}`, r.text);
	}

	const testBy = new Map<string, any>(test.map((x: any) => [x.id, x]));
	const clipBy = new Map<string, any>(clips.map((x: any) => [x.id, x]));
	const elBy = new Map<string, any>(el.map((x: any) => [x.id, x]));
	const ilBy = new Map<string, any>(il.map((x: any) => [x.id, x]));

	for (const item of items) {
		const base = { id: item.id as string, family: item.family as string, ...(item.format === 'F8' ? { pair: true } : {}) };
		if (item.source === 'clip') {
			const row = clipBy.get(item.source_id);
			if (!row?.youtube_video_id) continue;
			const c = applyBankChannelVersion(row, row.channel_version);
			const own: Record<string, string> = c.questions ?? {};
			const prompt = own[lang] ?? own[BASE] ?? Object.values(own)[0] ?? '';
			const answer = answerOf(c, c.lesson_text, 'per_clip');
			// a clip with its own question is answered by the whole answer; else by the part that carries the rule
			const clip = { id: c.id, answer, focus: Object.keys(own).length ? null : String(c.focus_text || '').trim() || null } as PoolClip;
			const choices = choicesFor(clip, list(c.choices));
			if (!choices) continue;
			const right = choices.findIndex((x) => normalizeAnswer(x) === normalizeAnswer(targetOf(clip)));
			if (right < 0) continue;
			if (bankRevisions) {
				const revision = matchingBankRevision(c, row.channel_version ?? row.saved_revision);
				if (revision !== null) bankRevisions.set(item.id, { clip_id: c.id, revision });
			}
			out.set(item.id, {
				...base, video_id: c.youtube_video_id, start: c.start_ms, end: c.end_ms, burned: coverOf(c),
				prompt, options: choices.map((text, i) => ({ id: `o${i}`, text })), answer_id: `o${right}`,
				explain: plain(c.transcript) || null, line: plain(c.transcript) || null, title: null,
			});
		} else if (item.source === 'el_question') {
			const q = elBy.get(item.source_id);
			if (!q?.youtube_video_id) continue;
			const t = (key: string, text: string | null) => elTr.get(`${q.lesson_id}:${key}`) ?? text;
			const options = list(q.options).map((o, i) => ({ id: `o${i}`, text: t(`q:${q.id}:o${i}`, o)! }));
			out.set(item.id, {
				...base, video_id: q.youtube_video_id, start: Number(q.start_ms), end: Number(q.end_ms), burned: coverOf(q),
				prompt: t(`q:${q.id}:prompt`, q.prompt)!, options, answer_id: `o${q.answer}`, explain: t(`q:${q.id}:explain`, q.explain), line: null, title: t('title', q.title),
			});
		} else if (item.source === 'test_question') {
			const q = testBy.get(item.source_id);
			if (!q?.youtube_video_id) continue;
			const t = (key: string, text: string | null) => testTr.get(`${q.id}:${key}`) ?? text;
			out.set(item.id, {
				...base, video_id: q.youtube_video_id, start: q.start_ms, end: q.end_ms, burned: coverOf(q),
				prompt: t('prompt', q.prompt)!, options: list(q.options).map((o, i) => ({ id: `o${i}`, text: t(`o${i}`, o)! })),
				answer_id: `o${q.answer}`, explain: t('explain', q.explain), line: q.heard, title: null,
			});
		} else if (item.source === 'il_trap') {
			const s = trapBy.get(item.source_id);
			const trap = (s?.traps || []).find((t: any) => String(t.text || '').trim().toLowerCase() === item.source_key);
			const gap = s && trap ? gapOf(String(s.text), String(trap.text)) : null;
			if (!s?.youtube_video_id || !gap) continue;
			out.set(item.id, {
				...base, video_id: s.youtube_video_id, start: s.start_ms, end: s.end_ms, burned: coverOf(s),
				prompt: '', options: [], answer_id: '', typed: gap,
				// No note: the traps' notes were written from the text, not from the audio, and some are wrong (a word said
				// clearly "explained" as reduced). They come back once each is checked by ear (web docs/truong-hop-dac-biet-khi-nghe.md)
				explain: null, line: String(s.text), title: null,
			});
		} else if (item.source === 'il_gist') {
			const l = ilBy.get(item.source_id);
			if (!l?.youtube_video_id) continue;
			const t = (key: string, text: string | null) => ilTr.get(`${l.id}:${key}`) ?? text;
			out.set(item.id, {
				...base, video_id: l.youtube_video_id, start: l.start_ms, end: l.end_ms, burned: coverOf(l),
				prompt: t('gist_prompt', l.gist_prompt)!, options: list(l.gist_options).map((o, i) => ({ id: `o${i}`, text: t(`gist_o${i}`, o)! })),
				answer_id: `o${l.gist_answer}`, explain: t('gist_explain', l.gist_explain), line: null, title: t('title', l.title),
			});
		}
	}
	// the team ticked "cover the picture": the same cover as for subtitles drawn into the video
	for (const item of items) { const q = item.cover_video ? out.get(item.id) : undefined; if (q) q.burned = true; }
	return out;
}

/** Skill moves of a finished lesson with their names, for its result screen (lib/level/ability.ts recordAnswers) */
export async function namedMoves(db: Db, moves: { family: string; before: number; after: number }[] | undefined, lang: string) {
	if (!moves?.length) return [];
	const name = await familyNames(db, lang);
	return moves.map((m) => ({ ...m, name: name(m.family) }));
}

/** Skills in the learner's language, as the mistake they feel ("Hay bỏ sót âm cuối"); `plain`: the skill's own name, for the team */
export async function familyNames(db: Db, lang: string, plain = false): Promise<(code: string) => string> {
	const rows = await db('diag_group_translations').whereIn('lang', [lang, BASE]).select('group_code', 'lang', 'name', 'mistake');
	const by = new Map<string, string>();
	for (const r of rows.filter((x: any) => x.lang === BASE)) by.set(r.group_code, (!plain && r.mistake) || r.name);
	for (const r of rows.filter((x: any) => x.lang === lang)) by.set(r.group_code, (!plain && r.mistake) || r.name);
	return (code: string) => by.get(code) ?? code;
}
