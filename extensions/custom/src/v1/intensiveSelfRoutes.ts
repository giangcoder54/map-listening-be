/**
 * Intensive, self-review mode (lib/ilNotes.ts; web docs/PLAN-PILOT-INTENSIVE-TU-REVIEW.md). Every route works on the learner's own go,
 * and only when its delivered version has points.
 *
 *   POST /intensive/attempts/:id/note     { round: 1|2, text?, listens } -> the note as kept. No text = skipped. Sent twice: the first stays
 *   POST /intensive/attempts/:id/compare  after the finish: starts the one comparison of the two notes -> { check }
 *   GET  /intensive/attempts/:id/compare  -> { check: { status: pending|done|skipped|failed, result } | null }
 *   POST /intensive/attempts/:id/review   { sentence_id, from, to, action, on?, sense_id? } a span's mark, on or off. Before the finish only 'flag'
 *   POST /intensive/attempts/:id/review-done
 *   GET  /intensive/attempts/:id/lookup?sentence_id=&from=&to=   the span: how it is written, its meaning in this passage, its senses
 */
import { wordKey } from '../lib/dict';
import { ilVersionOf, type IlDeliveredContent } from '../lib/ilAttemptContent';
import { NOTE_MAX, checkNotes, noteCheckOf } from '../lib/ilNotes';
import { diffWords } from '../lib/intensive';
import { UUID_RE } from '../lib/lessons';
import { cleanIpa } from '../lib/meanings';
import { touchStudy } from '../lib/studyTime';
import { fromDict } from './wordsRoutes';

const ACTIONS = ['flag', 'seen', 'again', 'slip', 'lookup', 'example', 'saved'];
/** null = the usual flow. The points are the answer: they go out only once the go is finished */
export async function selfStateOf(db: any, a: any, content: IlDeliveredContent | null) {
	if (!content?.points) return null;
	const [notes, marks, check] = await Promise.all([
		db('il_notes').where('attempt_id', a.id).select('round', 'text'),
		db('il_review_marks').where('attempt_id', a.id).orderBy('date_created').select('sentence_id', 'from_i as from', 'to_i as to', 'action'),
		a.finished_at ? noteCheckOf(db, a.id) : null,
	]);
	const note = (r: number) => { const x = notes.find((n: any) => n.round === r); return x ? { text: x.text as string | null } : null; };
	return { first: note(1), second: note(2), marks, points: a.finished_at ? content.points : null, check, reviewed: !!a.reviewed_at };
}

export function registerIntensiveSelfRoutes(router: any, context: any) {
	const { database, logger } = context;
	const own = (what: string, handler: (req: any, res: any, a: any, content: IlDeliveredContent) => Promise<any>) => async (req: any, res: any) => {
		try {
			const user = req.accountability?.user;
			const id = String(req.params.id);
			const a = user && UUID_RE.test(id) ? await database('il_attempts').where({ id, user_id: user }).first() : null;
			const content = a ? await ilVersionOf(database, a.id) : null;
			if (!content?.points) return res.status(404).json({ success: false, message: 'Not found' });
			return await handler(req, res, a, content);
		} catch (error: any) {
			logger?.error?.(`[intensive-self] ${what} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const langOf = (v: unknown) => (/^[a-z]{2}-[A-Z]{2}$/.test(String(v ?? '')) ? String(v) : 'vi-VN');
	const bad = (res: any, status: number, message: string) => res.status(status).json({ success: false, message });
	/** The span asked about, in the words of the delivered sentence */
	const spanOf = (content: IlDeliveredContent, b: any) => {
		const s = content.sentences.find((x) => x.id === String(b?.sentence_id));
		const from = Number(b?.from), to = Number(b?.to);
		if (!s || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) return null;
		const words = diffWords(s.text, '').words.map((w) => w.w);
		return to < words.length ? { s, from, to, words: words.slice(from, to + 1) } : null;
	};

	router.post('/intensive/attempts/:id/note', own('note', async (req, res, a) => {
		const round = Number(req.body?.round);
		if (round !== 1 && round !== 2) return bad(res, 422, 'Bad round');
		if (a.finished_at) return bad(res, 409, 'Finished');
		if (round === 2 && !(await database('il_notes').where({ attempt_id: a.id, round: 1 }).first('round'))) return bad(res, 409, 'First note missing');
		const text = String(req.body?.text ?? '').trim().slice(0, NOTE_MAX) || null;
		await database('il_notes').insert({ attempt_id: a.id, round, text, listens: Math.max(0, Math.min(99, Math.round(Number(req.body?.listens) || 0))) })
			.onConflict(['attempt_id', 'round']).ignore();
		await touchStudy(database, a.user_id);
		return res.json({ success: true, data: await database('il_notes').where({ attempt_id: a.id, round }).first('round', 'text') });
	}));

	router.post('/intensive/attempts/:id/compare', own('compare', async (req, res, a, content) => {
		if (!a.finished_at) return bad(res, 409, 'Not finished');
		// Not waited for: the learner reviews while it runs, and the page asks again for the answer
		if (!(await database('il_note_checks').where('attempt_id', a.id).first('attempt_id'))) {
			void checkNotes(database, a, content, langOf(req.body?.lang), { logger }).catch((e) => logger?.error?.(`[intensive-self] compare: ${String(e)}`));
			return res.json({ success: true, data: { check: { status: 'pending', result: null } } });
		}
		return res.json({ success: true, data: { check: await noteCheckOf(database, a.id) } });
	}));
	router.get('/intensive/attempts/:id/compare', own('compare state', async (_req, res, a) =>
		res.json({ success: true, data: { check: await noteCheckOf(database, a.id) } })));

	router.post('/intensive/attempts/:id/review', own('review', async (req, res, a, content) => {
		const span = spanOf(content, req.body);
		const action = String(req.body?.action);
		if (!span || !ACTIONS.includes(action)) return bad(res, 422, 'Bad request');
		if (!a.finished_at && action !== 'flag') return bad(res, 409, 'Not finished');
		const key = { attempt_id: a.id, sentence_id: span.s.id, from_i: span.from, to_i: span.to, action };
		if (req.body?.on === false) await database('il_review_marks').where(key).delete();
		else {
			const asked = String(req.body?.sense_id ?? '');
			const sense_id = UUID_RE.test(asked) && await database('lex_senses').where('id', asked).first('id') ? asked : null;
			await database('il_review_marks').insert({ ...key, sense_id }).onConflict(['attempt_id', 'sentence_id', 'from_i', 'to_i', 'action']).merge(['sense_id']);
		}
		return res.json({ success: true });
	}));

	router.post('/intensive/attempts/:id/review-done', own('review done', async (_req, res, a) => {
		if (!a.finished_at) return bad(res, 409, 'Not finished');
		await database('il_attempts').where('id', a.id).whereNull('reviewed_at').update({ reviewed_at: database.fn.now() });
		return res.json({ success: true });
	}));

	router.get('/intensive/attempts/:id/lookup', own('lookup', async (req, res, a, content) => {
		// The sentence's words are only for a go that is done
		if (!a.finished_at) return bad(res, 409, 'Not finished');
		const span = spanOf(content, req.query);
		if (!span) return bad(res, 422, 'Bad request');
		const lang = langOf(req.query?.lang);
		const term = wordKey(span.words.join(' ')) ?? '';
		if (!term) return res.json({ success: true, data: { term: span.words.join(' '), ipa: null, here: [], senses: [], dict: null } });
		const [vocab, trs, entries] = await Promise.all([
			database('il_vocab').where({ lesson_id: a.lesson_id, sentence_n: span.s.n }).select('id', 'term', 'forms', 'meaning', database.raw('user_word_sense(lower(term), ?::uuid, meaning) AS sense_id', [span.s.id])),
			lang === 'vi-VN' ? [] : database('il_translations').where({ lesson_id: a.lesson_id, lang }).where('key', 'like', 'vocab:%').select('key', 'text'),
			database('lex_entries as e').where('e.norm', term).orWhereExists(database('lex_forms as f').whereRaw('f.entry_id = e.id').where('f.form', term))
				.select('e.id', 'e.lemma', 'e.kind', 'e.ipa_us', 'e.norm').limit(4),
		]);
		// What the passage's author wrote: the meaning in this very sentence. Also a longer phrase the span is part of
		const inside = (long: string, short: string) => ` ${long} `.includes(` ${short} `);
		const here = vocab.map((v: any) => {
			const names = [v.term, ...(v.forms || [])].map((x: string) => wordKey(x)).filter(Boolean) as string[];
			return { term: v.term as string, meaning: (trs.find((t: any) => t.key === `vocab:${v.id}`)?.text ?? v.meaning) as string, exact: names.includes(term), sense_id: v.sense_id as string | null, part: names.some((n) => inside(n, term)) };
		}).filter((v: any) => v.exact || v.part).sort((x: any, y: any) => Number(y.exact) - Number(x.exact)).map(({ part, ...v }: any) => v);
		const senses = entries.length ? await database('lex_senses as s').join('lex_sense_translations as t', function (this: any) { this.on('t.sense_id', 's.id').andOnVal('t.lang', lang); })
			.join('lex_entries as e', 'e.id', 's.entry_id').whereIn('s.entry_id', entries.map((e: any) => e.id)).whereNull('s.merged_into').orderBy([{ column: 's.teach', order: 'desc' }, { column: 'e.homograph' }, { column: 's.ord' }]).limit(6)
			.select('s.id', 'e.lemma', 's.pos', 't.short', 's.gloss_en') : [];
		const dict = await fromDict(database, term, lang);
		const ipa = cleanIpa(entries.find((e: any) => e.norm === term)?.ipa_us) ?? dict.ipa;
		return res.json({ success: true, data: { term, ipa, here, senses, dict: senses.length ? null : dict.meaning } });
	}));
}
