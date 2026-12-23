/**
 * "Từ của tôi": every word a learner is learning: saved with the bookmark button (Extensive, Intensive, the dictionary)
 * or added by itself when they did not know it (an Intensive result, the diagnostic test), in one store (user_words, migration 2026-11-20_user_words.sql) its schedule is a card in review_cards; reviewing is /review (v1/reviewRoutes.ts).
 *
 *   GET  /words                 ?q=&stage=all|due|new|learning|known&sort=new|due|az&page=&limit=  the list, with counts
 * One row is one meaning of a word, with its own card (migration 2027-04-26_words_by_sense.sql).
 *   GET  /words/saved           ?w=a,b|<sense id>,c  which of these are saved (for bookmark buttons): a word in any meaning, or that one
 *   POST /words                 { word, sense_id?, shown?, meaning?, ipa?, source, source_id?, video_id?, start_ms?, end_ms?, example?, forms? }
 *                               saves a meaning (once; one already saved keeps its card, made by a trigger). Without sense_id the
 *                               database finds the meaning (user_word_sense: the lesson's, the one written the same, the first). Meaning and IPA come from
 *                               the dictionary when the caller has none.
 *                               A sense_id of the word's base form ("stressed" looked up as "stress") saves the base form, heard as the word.
 *   POST /words/remove          { word, sense_id?, source_id?, meaning? }  one meaning, never the others: the one given, else the one
 *                               saving would pick, else the last one saved
 *
 * A word's stage: new (never reviewed), learning, known (held for 21 days or more).
 */
import { dueSenseReviews, finishSenseReview, issueSenseReview, recognizeSenseReview } from '../lib/senseListening';
import { saveSenseReview } from '../lib/senseReview';
import { wordKey } from '../lib/dict';
import { newWordsLeft } from '../lib/level/levelWords';
import { UUID_RE } from '../lib/lessons';
import { QUESTION_ISSUES, type IssueDelivery } from '../lib/issueDelivery';
import { withSense } from '../lib/savedWords';
import { cleanIpa, englishGlosses, meaningFor, meaningsOf, VIETNAMESE } from '../lib/meanings';

const SOURCES = ['extensive', 'intensive', 'dict'];
const KNOWN_DAYS = 21;
const clean = (v: unknown, max = 600) => String(v ?? '').slice(0, max);
/** A whole number the integer columns can hold; anything else is not kept */
const intOr = (v: unknown) => (v !== null && v !== '' && Math.abs(Math.round(Number(v))) <= 2147483647 ? Math.round(Number(v)) : null);
/** Meaning (the learner's language when Wiktionary has it, else the English gloss) and IPA */
export const fromDict = async (database: any, word: string, lang: string) => {
	const row = await database('wiktionary_en').select('doc').where({ w: word }).first();
	let doc = row?.doc;
	if (!doc) return { meaning: null, ipa: null };
	const l = String(lang || 'vi').slice(0, 2);
	const own = await meaningFor(database, word, l);
	if (own) return { meaning: own.meaning, ipa: cleanIpa(row.doc.ipa || doc.ipa) };
	let meaning = (Array.isArray(doc.tr?.[l]) ? doc.tr[l].join(', ') : doc.tr?.[l]) || doc.senses?.[0]?.g || null;
	if (!meaning && doc.form_of?.lemma) {
		doc = (await database('wiktionary_en').select('doc').where({ w: doc.form_of.lemma }).first())?.doc || doc;
		meaning = doc.senses?.[0]?.g || null;
	}
	return { meaning, ipa: cleanIpa(row.doc.ipa || doc.ipa) };
};

export function registerWordsRoutes(router: any, context: any) {
	const { database, logger } = context;
	const wrap = (what: string, handler: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try {
			return await handler(req, res);
		} catch (error: any) {
			logger?.error?.(`[words] ${what} failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	};
	const userOf = (req: any) => (req.accountability?.user as string | undefined) || null;
	const senseOf = (v: unknown) => (UUID_RE.test(String(v || '')) ? String(v).toLowerCase() : null);
	const stageOf = (r: any) => (!r.last_review ? 'new' : Number(r.stability) >= KNOWN_DAYS ? 'known' : 'learning');
	const item = (r: any) => ({
		id: r.id, word: r.word, sense_id: r.sense_id ?? null, shown: r.shown, meaning: r.meaning, ipa: cleanIpa(r.ipa), source: r.source,
		video_id: r.video_id, start: r.start_ms, end: r.end_ms, example: r.example,
		stage: stageOf(r), due: r.due, saved_at: r.date_created,
	});

	router.get('/words', wrap('list', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const page = Math.max(1, Number(req.query?.page) || 1);
		const limit = Math.min(60, Math.max(1, Number(req.query?.limit) || 24));
		const q = wordKey(String(req.query?.q || ''));
		const filter = String(req.query?.stage || 'all');
		const sort = String(req.query?.sort || 'new');
		// The schedule of a word is its card in review_cards (the one table of every review card)
		const list = database('user_words as w').leftJoin('review_cards as c', function (this: any) { this.on('c.ref_id', 'w.id').andOn('c.kind', database.raw("'word'")); })
			.select('w.*', 'c.due', 'c.stability', 'c.last_review').where('w.user_id', userId);
		if (q) list.where((w: any) => w.where('w.word', 'like', `%${q}%`).orWhereRaw('lower(w.meaning) like ?', [`%${q}%`])
			.orWhereRaw('EXISTS (SELECT 1 FROM lex_sense_translations t WHERE t.sense_id = kept_sense(w.sense_id) AND lower(t.meaning) like ?)', [`%${q}%`]));
		if (filter === 'due') list.where('c.due', '<=', database.fn.now());
		else if (filter === 'new') list.whereNull('c.last_review');
		else if (filter === 'learning') list.whereNotNull('c.last_review').where('c.stability', '<', KNOWN_DAYS);
		else if (filter === 'known') list.whereNotNull('c.last_review').where('c.stability', '>=', KNOWN_DAYS);
		// Without a search the number of the list is one of the counts below; with one it is counted on its own
		const searched = q ? Number((await list.clone().clearSelect().count('* as n').first())?.n || 0) : null;
		list.orderBy(sort === 'az' ? [{ column: 'w.word' }, { column: 'w.date_created' }] : sort === 'due' ? [{ column: 'c.due' }, { column: 'w.word' }] : [{ column: 'w.date_created', order: 'desc' }]);
		const c = (await database.raw(`SELECT count(*)::int AS all,
				count(*) FILTER (WHERE c.due <= now())::int AS due,
				min(c.due) FILTER (WHERE c.due > now()) AS next_due,
				count(*) FILTER (WHERE c.last_review IS NULL)::int AS new,
				count(*) FILTER (WHERE c.last_review IS NOT NULL AND c.stability < ?)::int AS learning,
				count(*) FILTER (WHERE c.last_review IS NOT NULL AND c.stability >= ?)::int AS known
			FROM user_words w LEFT JOIN review_cards c ON c.ref_id = w.id AND c.kind = 'word' WHERE w.user_id = ?`, [KNOWN_DAYS, KNOWN_DAYS, userId])).rows[0];
		const total = searched ?? Number(c[['due', 'new', 'learning', 'known'].includes(filter) ? filter : 'all']);
		// The meaning is shown in the learner's language now, not the one it was saved in (the saved text is the last fallback)
		const l = String(req.query?.lang || 'vi').slice(0, 2).toLowerCase();
		const rows = await withSense(database, await list.limit(limit).offset((page - 1) * limit) as any[], String(req.query?.lang || 'vi'));
		// A word the lexicon does not have: the dictionary's, by the word
		const meanings = await meaningsOf(database, rows.filter((r) => !r.of).map((r) => r.word), l);
		// Another language never falls back to a Vietnamese line: phrases have their English gloss in the lexicon
		const vi = l === 'vi';
		const glosses = vi ? new Map<string, string>() : await englishGlosses(database, rows.filter((r: any) => !r.of && !meanings.has(r.word)).map((r: any) => r.word));
		const saved = (text: string | null) => (vi || !text || !VIETNAMESE.test(text) ? text : null);
		const items = rows.map((r: any) => ({ ...item(r), meaning: r.of?.meaning || meanings.get(r.word) || glosses.get(r.word) || saved(r.meaning) }));
		c.new_left = await newWordsLeft(database, userId);
		return res.json({ success: true, data: { items, total, page, limit, counts: c } });
	}));

	router.get('/words/saved', wrap('saved', async (req, res) => {
		const userId = userOf(req);
		const asked = String(req.query?.w || '').split(',').slice(0, 100).map((k) => { const [w, sense] = k.split('|'); return { word: wordKey(w!), sense: senseOf(sense) }; }).filter((a) => a.word);
		if (!userId || !asked.length) return res.json({ success: true, data: { saved: [] } });
		// A meaning is saved whatever form of the word it was looked up by; one merged since is the meaning it became
		const senses = [...new Set(asked.map((a) => a.sense).filter(Boolean))] as string[];
		const kept = new Map<string, string>(senses.length ? (await database('lex_senses').whereIn('id', senses).select('id', database.raw('kept_sense(id) AS kept'))).map((r: any) => [r.id, r.kept]) : []);
		const rows: any[] = await database('user_words').select('word', database.raw('kept_sense(sense_id) AS sense_id')).where('user_id', userId)
			.where((x: any) => x.whereIn('word', asked.map((a) => a.word)).orWhereRaw('kept_sense(sense_id) = ANY(?::uuid[])', [[...kept.values()]]));
		const saved = asked.filter((a) => rows.some((r) => (a.sense ? r.sense_id === kept.get(a.sense) : r.word === a.word)));
		return res.json({ success: true, data: { saved: [...new Set(saved.map((a) => (a.sense ? `${a.word}|${a.sense}` : a.word)))] } });
	}));

	router.get('/words/senses/due', wrap('sense reviews due', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		return res.json({ success: true, data: await dueSenseReviews(database, userId) });
	}));

	router.post('/words/senses/:id/start', wrap('sense review start', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const id = String(req.params.id);
		if (!UUID_RE.test(id)) return res.status(400).json({ success: false, message: 'Bad sense id' });
		const requestedLang = String(req.body?.lang ?? '');
		const data = await issueSenseReview(database, userId, id, /^[a-z]{2}-[A-Z]{2}$/.test(requestedLang) ? requestedLang : 'vi-VN');
		if (!data) return res.status(404).json({ success: false, message: 'Sense not found' });
		return res.json({ success: true, data });
	}));

	const reviewInputs = (body: any) => {
		const listens = body?.listens;
		const assisted = body?.assisted;
		return Number.isInteger(listens) && listens >= 0 && listens <= 50 && typeof assisted === 'boolean' ? { listens, assisted } : null;
	};
	router.post('/words/sense-attempts/:id/recognize', wrap('sense recognition', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const id = String(req.params.id);
		const input = reviewInputs(req.body);
		if (!UUID_RE.test(id) || !input || input.listens < 1 || typeof req.body?.typed !== 'string') {
			return res.status(400).json({ success: false, message: 'Bad recognition result' });
		}
		const data = await recognizeSenseReview(database, userId, id, clean(req.body.typed, 200), input.listens, input.assisted);
		if (!data) return res.status(404).json({ success: false, message: 'Attempt not open' });
		return res.json({ success: true, data });
	}));

	router.post('/words/sense-attempts/:id/finish', wrap('sense meaning', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const id = String(req.params.id);
		const input = reviewInputs(req.body);
		const outcome = req.body?.outcome;
		if (!UUID_RE.test(id) || !input || !['answered', 'skipped', 'playback_error'].includes(outcome)) {
			return res.status(400).json({ success: false, message: 'Bad review result' });
		}
		const data = await finishSenseReview(database, userId, id, { ...input, outcome, option: clean(req.body?.option, 20) });
		if (!data) return res.status(404).json({ success: false, message: 'Attempt not found' });
		if ('invalid' in data) return res.status(409).json({ success: false, message: 'Complete recognition and select a meaning' });
		return res.json({ success: true, data });
	}));

	/** "Report a problem" on a listening review: POST /words/sense-attempts/:id/report { issue, comment? }. What was delivered
	 *  comes from the learner's own attempt (its pinned payload), never from the client; it lands in the Báo lỗi câu hỏi box */
	router.post('/words/sense-attempts/:id/report', wrap('sense report', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const id = String(req.params.id);
		const issue = String(req.body?.issue || '');
		if (!UUID_RE.test(id) || !QUESTION_ISSUES.includes(issue)) return res.status(400).json({ success: false, message: 'Bad report' });
		const attempt = await database('sense_listening_attempts').where({ id, user_id: userId }).first();
		if (!attempt) return res.status(404).json({ success: false, message: 'Attempt not found' });
		const p = attempt.payload as { video_id: string; start: number; end: number; heard_as: string; options: { id: string; text: string }[]; answer_id: string };
		const line = await database('lex_occurrences as o').join('video_lines as l', 'l.id', 'o.line_id').where('o.id', attempt.occurrence_id).first('l.id', 'l.text');
		const answer = p.options.find((o) => o.id === p.answer_id)?.text ?? '';
		const lang = /^[a-z]{2}-[A-Z]{2}$/.test(String(req.body?.lang)) ? String(req.body.lang) : 'vi-VN';
		const delivery: IssueDelivery = {
			channel: 'sense', attempt_id: id, pinned: true, lang, version_hash: null, bank_revision: null, source: null,
			options: p.options, answer_id: p.answer_id,
			submitted_option_id: attempt.outcome === 'answered' ? (attempt.understood ? p.answer_id : null) : null,
			lines: line && p.end > p.start ? [{ start: p.start, end: p.end, text: line.text, tr: null, line_id: line.id }] : [],
		};
		await database('level_issues').insert({
			item_id: attempt.occurrence_id, user_id: userId, source: 'word', issue, comment: clean(req.body?.comment, 2000).trim() || null,
			question: clean(p.heard_as, 1000), answer: clean(answer, 500), video_id: clean(p.video_id, 40), start_ms: p.start, end_ms: p.end,
			delivery: JSON.stringify(delivery),
		});
		return res.json({ success: true });
	}));

	router.put('/admin/sense-listening/rules', wrap('sense listening rules', async (req, res) => {
		if (!userOf(req) || !req.accountability.admin) return res.status(403).json({ success: false, message: 'Admins only' });
		const { successful_days, contexts, stability_days } = req.body || {};
		if (!Number.isInteger(successful_days) || successful_days < 1 || successful_days > 90 ||
			!Number.isInteger(contexts) || contexts < 1 || contexts > 90 ||
			!Number.isFinite(stability_days) || stability_days < 1 || stability_days > 365) {
			return res.status(400).json({ success: false, message: 'Bad review thresholds' });
		}
		const [data] = await database('sense_listening_rules').where('singleton', true)
			.update({ successful_days, contexts, stability_days }).returning(['successful_days', 'contexts', 'stability_days']);
		return res.json({ success: true, data });
	}));

	router.post('/words/senses', wrap('save sense', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const { sense_id, occurrence_id } = req.body || {};
		if (typeof sense_id !== 'string' || !UUID_RE.test(sense_id) ||
			(occurrence_id !== undefined && (typeof occurrence_id !== 'string' || !UUID_RE.test(occurrence_id)))) {
			return res.status(400).json({ success: false, message: 'Bad sense or example' });
		}
		const data = await database.transaction((trx: any) => saveSenseReview(trx, userId, sense_id, occurrence_id));
		if (!data) return res.status(404).json({ success: false, message: 'Sense or matching example not found' });
		return res.json({ success: true, data });
	}));

	router.post('/words', wrap('save', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const b = req.body || {};
		const typed = wordKey(String(b.word || ''));
		if (!typed) return res.status(400).json({ success: false, message: 'Bad word' });
		// The meaning asked for, when it is one of this word's or of its base form's
		const asked = senseOf(b.sense_id) ? (await database.raw(`SELECT e.norm, kept_sense(s.id) AS sense FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id
			WHERE s.id = ?::uuid AND (e.norm = ? OR EXISTS (SELECT 1 FROM lex_forms f WHERE f.entry_id = e.id AND f.form = ?)
				OR EXISTS (SELECT 1 FROM wiktionary_en d WHERE d.w = ? AND d.doc->'form_of'->>'lemma' = e.norm))`, [senseOf(b.sense_id), typed, typed, typed])).rows[0] : null;
		const word: string = asked?.norm ?? typed;
		const source = SOURCES.includes(b.source) ? b.source : 'dict';
		let meaning = clean(b.meaning, 400).trim() || null;
		let ipa = clean(b.ipa, 80).trim() || null;
		if (!meaning || !ipa) {
			const d = await fromDict(database, word, b.lang);
			meaning ||= d.meaning; ipa ||= d.ipa;
		}
		const forms = (Array.isArray(b.forms) ? b.forms : []).concat(typed).map((f: unknown) => wordKey(String(f || ''))).filter((f: string | null) => f && f !== word).slice(0, 8);
		const sourceId = UUID_RE.test(String(b.source_id || '')) ? String(b.source_id) : null;
		const sense = asked?.sense ?? (await database.raw('SELECT user_word_sense(?, ?, ?) AS sense', [word, sourceId, meaning])).rows[0].sense;
		await database('user_words').insert({
			user_id: userId, word, sense_id: sense, shown: clean(b.shown, 80).trim() || word, forms, meaning, ipa, source,
			source_id: sourceId,
			video_id: /^[\w-]{11}$/.test(String(b.video_id || '')) ? b.video_id : null,
			start_ms: intOr(b.start_ms), end_ms: intOr(b.end_ms), example: clean(b.example, 400).trim() || null,
		}).onConflict().ignore();
		const row = await database('user_words as w').leftJoin('review_cards as c', function (this: any) { this.on('c.ref_id', 'w.id').andOn('c.kind', database.raw("'word'")); })
			.select('w.*', 'c.due', 'c.stability', 'c.last_review').where({ 'w.user_id': userId, 'w.word': word }).orderByRaw('(kept_sense(w.sense_id) IS NOT DISTINCT FROM ?::uuid) DESC', [sense]).first();
		return res.json({ success: true, data: { ...item(row), ...((of) => (of ? { meaning: of.meaning } : {}))((await withSense(database, [row], String(b.lang || 'vi')))[0]!.of) } });
	}));

	router.post('/words/remove', wrap('remove', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		const word = wordKey(String(req.body?.word || ''));
		const sense = senseOf(req.body?.sense_id);
		if (sense) await database('user_words').where({ user_id: userId }).whereRaw('kept_sense(sense_id) = kept_sense(?)', [sense]).delete();
		else if (word) {
			const sourceId = UUID_RE.test(String(req.body?.source_id || '')) ? String(req.body.source_id) : null;
			const row = await database('user_words').where({ user_id: userId, word })
				.orderByRaw('(kept_sense(sense_id) IS NOT DISTINCT FROM user_word_sense(?, ?, ?)) DESC, date_created DESC', [word, sourceId, clean(req.body?.meaning, 400).trim() || null]).first('id');
			if (row) await database('user_words').where('id', row.id).delete();
		}
		return res.json({ success: true, data: null });
	}));
}
