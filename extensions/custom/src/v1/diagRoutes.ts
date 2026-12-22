/**
 * Diagnostic test and listening profile (docs/diagnostic-plan.md).
 *
 *   GET  /diag/form?level=&lang=      the form for the learner's own answer to "how is your listening" (options shuffled, right one stays here)
 *   GET  /diag/read/:questionId       the sentences that hold a passage question's answer ("read, then answer again")
 *   POST /diag/attempts               { form, self_level, answers[], passage[] } → graded here again, saved, profile written
 *   GET  /diag/attempts/:id           a finished test, as the result screen shows it
 *   GET  /diag/me                     the profile: level, % per error, main error, contexts, next retest
 *
 * Every learner-facing name comes from diag_group_translations / listen_level_translations, falling back to vi-VN.
 * The grading rules are lib/diag/diagScore.ts (pure, shared with the browser); thresholds come from growth_settings.diag_rules.
 */
import { coverOf } from '../lib/burnedSubs';
import { gapOf } from '../lib/diag/diagGap';
import { thumbOf } from '../lib/extensive';
import { typedRight, typedWhole } from '../lib/diag/diagTyped';
import { wordKey } from '../lib/dict';
import { fromDict } from './wordsRoutes';
import { applyEvidence, loadRules } from '../lib/evidence';
import { recordAnswers, skillsOf } from '../lib/level/ability';
import { contexts, gradeItem, gradeTest, type AnswerIn, type Item, type PassageIn, type Question } from '../lib/diag/diagScore';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const modeOf = (m: unknown): 'choice' | 'type' | 'full' => (m === 'type' || m === 'full' ? m : 'choice');
const shuffle = <T>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };

export function registerDiagRoutes(router: any, context: any) {
	const { database, logger } = context;
	const wrap = (what: string, h: (req: any, res: any) => Promise<any>) => async (req: any, res: any) => {
		try { return await h(req, res); } catch (e: any) { logger?.error?.(`[diag] ${what} failed: ${String(e)}`); return res.status(500).json({ success: false, message: 'Server error' }); }
	};
	const userOf = (req: any) => (req.accountability?.user as string | undefined) || null;
	const langOf = (req: any) => (/^[a-z]{2}-[A-Z]{2}$/.test(String(req.query?.lang ?? req.body?.lang ?? '')) ? String(req.query?.lang ?? req.body?.lang) : 'vi-VN');

	/** group code → { name, short, advice, example, methods } in the learner's language, vi-VN where missing */
	const groupNames = async (lang: string) => {
		const rows = await database('diag_group_translations').whereIn('lang', [lang, 'vi-VN']);
		const out: Record<string, any> = {};
		for (const r of rows.sort((a: any, b: any) => (a.lang === 'vi-VN' ? -1 : 1) - (b.lang === 'vi-VN' ? -1 : 1))) out[r.group_code] = { ...(out[r.group_code] || {}), ...(r.mistake ? { mistake: r.mistake } : {}), ...Object.fromEntries(Object.entries(r).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))) };
		// learners read the mistake they feel, not the skill's name (migration 2027-03-03)
		for (const g of Object.values(out)) if (g.mistake) g.name = g.mistake;
		return out;
	};
	const levelInfo = async (level: number | null, lang: string) => {
		if (!level) return null;
		const rows = await database('listen_level_translations').where('level', level).whereIn('lang', [lang, 'vi-VN']);
		const t = rows.find((r: any) => r.lang === lang) || rows[0];
		const base = await database('listen_levels').where('level', level).first();
		return { level, cefr: base?.cefr ?? null, name: t?.name ?? String(level), text: t?.text ?? null };
	};

	/** By code, or for the learner's level: of the forms that fit, one never taken first, else the one taken longest ago
	 *  (so a retest brings other videos) */
	const formOf = async (code: string | null, selfLevel: string | null, userId: string | null = null) => {
		const q = database('diag_forms').where('status', 'published');
		if (code) return q.where('code', code).first();
		const fits = selfLevel ? await q.clone().whereRaw('? = ANY(for_levels)', [selfLevel]).orderBy('code') : [];
		if (!fits.length) return q.clone().where('code', 'A').first();
		if (!userId || fits.length === 1) return fits[0];
		const taken = await database('diag_attempts').where('user_id', userId).groupBy('form_id').select('form_id').max('finished_at as at');
		const at = new Map<string, number>(taken.map((t: any) => [t.form_id, new Date(t.at).getTime()]));
		return fits.sort((a: any, b: any) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0))[0];
	};

	/** The published items of a form with the sentence line each one plays. A test phrase points at a shared line (line_id);
	 *  an older one is read through its Intensive sentence. An item with neither is left out until the team gives it a line. */
	const playedItems = (formId: string) => database('diag_items as i')
		.leftJoin('il_sentences as s0', 's0.id', 'i.il_sentence_id')
		.join('video_lines as vl', 'vl.id', database.raw('coalesce(i.line_id, s0.line_id)'))
		.join('source_videos as sv', 'sv.id', 'vl.source_video_id')
		.where({ 'i.form_id': formId, 'i.status': 'published' }).orderBy('i.sort');

	router.get('/diag/form', wrap('form', async (req, res) => {
		const lang = langOf(req);
		const form = await formOf(req.query?.code ? String(req.query.code) : null, req.query?.level ? String(req.query.level) : null, userOf(req));
		if (!form) return res.status(404).json({ success: false, message: 'No test' });
		const items = await playedItems(form.id)
			.select('i.id', 'i.part', 'i.mode', 'i.sort', 'vl.start_ms', 'vl.end_ms', 'vl.text as sentence', 'i.target_text', 'sv.youtube_video_id as video_id', 'sv.has_burned_subs', 'sv.burned_subs_band');
		const options = await database('diag_options').whereIn('item_id', items.map((i: any) => i.id)).orderBy('sort');
		const tr = options.length ? await database('diag_option_translations').whereIn('option_id', options.map((o: any) => o.id)).where('lang', lang) : [];
		const trOf = new Map(tr.map((t: any) => [t.option_id, t.text]));
		// The passage is the form's own video and window; an older form without one reads the lesson its questions were made from
		const questions = await database('diag_questions as q').leftJoin('il_lessons as l', 'l.id', 'q.il_lesson_id').leftJoin('source_videos as lv', 'lv.id', 'l.source_video_id')
			.where('q.form_id', form.id).orderBy('q.sort').select('q.id', 'q.half', 'q.il_lesson_id', 'l.start_ms', 'l.end_ms', 'lv.youtube_video_id as video_id', 'lv.has_burned_subs', 'lv.burned_subs_band');
		const pv = form.passage_video_id ? await database('source_videos').where('id', form.passage_video_id).first('youtube_video_id') : null;
		const qt = questions.length ? await database('diag_question_translations').whereIn('question_id', questions.map((q: any) => q.id)).whereIn('lang', [lang, 'vi-VN']) : [];
		const rules = await loadRules(database);
		return res.json({ success: true, data: {
			code: form.code, title: form.title, early_stop_wrong: rules.early_stop_wrong, slow_listens_max: rules.slow_listens_max,
			items: items.map((i: any) => ({ id: i.id, part: i.part, video_id: i.video_id, start: i.start_ms, end: i.end_ms, burned: coverOf(i), // a whole sentence to type: its text stays here
				gap: i.mode === 'full' ? null : gapOf(i.sentence, i.target_text), mode: modeOf(i.mode), options: i.mode === 'type' || i.mode === 'full' ? [] : shuffle(options.filter((o: any) => o.item_id === i.id)).map((o: any) => ({ id: o.id, text: trOf.get(o.id) ?? o.text })) })),
			passage: questions.length ? {
				video_id: pv ? pv.youtube_video_id : questions[0].video_id, start: pv ? form.passage_start_ms : questions[0].start_ms, end: pv ? form.passage_end_ms : questions[0].end_ms, burned: pv ? !!form.passage_cover : coverOf(questions[0]),
				questions: questions.map((q: any) => {
					const t = qt.find((x: any) => x.question_id === q.id && x.lang === lang) || qt.find((x: any) => x.question_id === q.id);
					const opts: string[] = typeof t?.options === 'string' ? JSON.parse(t.options) : t?.options || [];
					// the right answer is options[right_index]; shuffled here, the page gets the new order and a key to send back
					const order = shuffle(opts.map((_, k) => k));
					return { id: q.id, half: q.half, prompt: t?.prompt ?? '', options: order.map((k) => ({ key: k, text: opts[k] })) };
				}),
			} : null,
		} });
	}));


	/** Right or wrong for one pick, so the page can offer the slow listen and the "words you did not know" step.
	 *  { item_id, option_id } or { question_id, choice }. A wrong item answer also gives the phrase (to pick unknown words from). */
	router.post('/diag/check', wrap('check', async (req, res) => {
		const b = req.body || {};
		if (b.item_id && UUID.test(String(b.item_id))) {
			const item = await database('diag_items as i').leftJoin('il_sentences as s0', 's0.id', 'i.il_sentence_id').leftJoin('video_lines as vl', 'vl.id', database.raw('coalesce(i.line_id, s0.line_id)'))
				.where('i.id', b.item_id).first('i.target_text', 'i.mode', 'vl.text as sentence');
			const right = await database('diag_options').where({ item_id: b.item_id, is_right: true }).first('id', 'text');
			if (!right || !item) return res.status(404).json({ success: false });
			const ok = item.mode === 'full' ? typedWhole(item.sentence || '', item.target_text, String(b.typed || '').slice(0, 400)).right : item.mode === 'type' ? typedRight([item.target_text, right.text], b.typed) : !!b.option_id && String(b.option_id) === right.id;
			return res.json({ success: true, data: { right: ok, target: ok ? null : item.target_text } });
		}
		if (b.question_id && UUID.test(String(b.question_id))) {
			const q = await database('diag_questions').where('id', b.question_id).first('right_index');
			if (!q) return res.status(404).json({ success: false });
			return res.json({ success: true, data: { right: Number.isInteger(b.choice) && b.choice === q.right_index } });
		}
		return res.status(400).json({ success: false });
	}));

	router.get('/diag/read/:id', wrap('read', async (req, res) => {
		if (!UUID.test(String(req.params.id))) return res.status(404).json({ success: false });
		const q = await database('diag_questions').where('id', req.params.id).first();
		if (!q) return res.status(404).json({ success: false });
		// The answer lines of the question (shared sentence lines); an older question reads the sentences of its lesson by number
		let lines = await database('diag_question_lines as k').join('video_lines as vl', 'vl.id', 'k.line_id').where('k.question_id', q.id).orderBy('vl.start_ms')
			.select(database.raw('row_number() over (order by vl.start_ms)::int as n'), 'vl.text', 'vl.start_ms', 'vl.end_ms');
		if (!lines.length && q.il_lesson_id) lines = await database('il_sentences_v').where('lesson_id', q.il_lesson_id).whereIn('n', q.answer_sentences).orderBy('n').select('n', 'text', 'start_ms', 'end_ms');
		return res.json({ success: true, data: { lines } });
	}));

	const resultOf = async (a: any, lang: string) => {
		const r = typeof a.result === 'string' ? JSON.parse(a.result) : a.result;
		const names = await groupNames(lang);
		const label = (k: string) => ({ code: k, name: names[k]?.name ?? k, short: names[k]?.short ?? null });
		const groups = Object.fromEntries(Object.entries(r.groups || {}).filter(([k]) => k !== 'M2').map(([k, g]: any) => [k, { ...g, ...label(k) }]));
		const primary = r.primary ? { ...r.primary, ...label(r.primary.group), family_name: r.primary.family ? names[r.primary.family]?.name ?? null : null, advice: names[r.primary.group]?.advice ?? null, methods: names[r.primary.group]?.methods ?? [], example: names[r.primary.family || r.primary.group]?.example ?? null } : null;
		return { id: a.id, kind: a.kind, finished_at: a.finished_at, stopped_early: a.stopped_early, level: await levelInfo(a.level, lang), percent: a.percent, read_ok: a.read_ok, groups, primary,
			secondary: r.secondary ? label(r.secondary) : null, contexts: r.contexts || null, track: r.track, example: r.example || null };
	};

	/** The words the learner said they did not know go to "Từ của tôi", with the sentence they were heard in */
	const saveUnknown = async (userId: string, answers: AnswerIn[], itemRows: any[], lang: string) => {
		for (const a of answers) {
			const i = itemRows.find((x: any) => x.id === a.item_id);
			for (const raw of a.unknown_words || []) {
				const word = wordKey(raw);
				if (!i || !word) continue;
				const d = await fromDict(database, word, lang);
				await database('user_words').insert({ user_id: userId, word, shown: word, forms: [], meaning: d.meaning, ipa: d.ipa, source: 'intensive',
					source_id: i.sentence_id, video_id: i.video_id, start_ms: i.start_ms, end_ms: i.end_ms, example: i.sentence }).onConflict(['user_id', 'word']).ignore();
			}
		}
	};

	router.post('/diag/attempts', wrap('attempt', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false, message: 'Login' });
		const lang = langOf(req);
		const body = req.body || {};
		const form = await formOf(String(body.form || ''), null);
		if (!form) return res.status(404).json({ success: false, message: 'No test' });
		// wpm, accent and level9 are the item's own (filled from its Intensive sentence when it was made); an older row falls back to that sentence
		const itemRows = await playedItems(form.id)
			.select('i.id', 'i.part', 'i.mode', 'i.group_code', 'i.family_code', 'i.level', 'i.weight',
				database.raw('coalesce(i.wpm, s0.wpm) as wpm'), 'i.level9', database.raw('coalesce(i.accent, s0.accent) as accent'),
				'i.target_text', 'vl.start_ms', 'vl.end_ms',
				database.raw('(SELECT l.short_id FROM il_sentences s2 JOIN il_lessons l ON l.id = s2.lesson_id WHERE s2.line_id = vl.id LIMIT 1) as short_id'),
				database.raw('(SELECT s2.id FROM il_sentences s2 WHERE s2.line_id = vl.id LIMIT 1) as sentence_id'),
				'vl.text as sentence', 'sv.youtube_video_id as video_id');
		const optRows = await database('diag_options').whereIn('item_id', itemRows.map((i: any) => i.id));
		const items: Item[] = itemRows.map((i: any) => ({ id: i.id, part: i.part, group: i.group_code, family: i.family_code, level: i.level, weight: Number(i.weight), wpm: i.wpm, accent: i.accent, mode: modeOf(i.mode), target: i.target_text, sentence: i.sentence, level9: i.level9,
			options: optRows.filter((o: any) => o.item_id === i.id).map((o: any) => ({ id: o.id, text: o.text, is_right: o.is_right, cause_group: o.cause_group, cause_family: o.cause_family })) }));
		const qrows = await database('diag_questions').where('form_id', form.id);
		const questions: Question[] = qrows.map((q: any) => ({ id: q.id, half: q.half, right_index: q.right_index }));
		const known = new Set(items.map((i) => i.id));
		const answers: AnswerIn[] = (Array.isArray(body.answers) ? body.answers : []).filter((a: any) => known.has(String(a?.item_id))).map((a: any) => ({
			item_id: String(a.item_id), option_id: a.option_id ? String(a.option_id) : null, listens: Math.max(1, Math.min(9, Number(a.listens) || 1)),
			slow_option_id: a.slow_option_id ? String(a.slow_option_id) : null, asked_slow: !!a.asked_slow, typed: typeof a.typed === 'string' ? a.typed.slice(0, 400) : null, slow_typed: typeof a.slow_typed === 'string' ? a.slow_typed.slice(0, 400) : null,
			unknown_words: (Array.isArray(a.unknown_words) ? a.unknown_words : []).slice(0, 8).map((w: any) => String(w).slice(0, 60)),
		}));
		const passage: PassageIn[] = (Array.isArray(body.passage) ? body.passage : []).filter((p: any) => qrows.some((q: any) => q.id === p?.question_id)).map((p: any) => ({
			question_id: String(p.question_id), choice: Number.isInteger(p.choice) ? p.choice : null, read_choice: Number.isInteger(p.read_choice) ? p.read_choice : null,
		}));
		if (!answers.length) return res.status(400).json({ success: false, message: 'No answers' });
		const rules = await loadRules(database);
		const prio: Record<string, number> = {};
		for (const g of await database('diag_groups').whereNull('parent').select('code', 'priority')) prio[g.code] = g.priority;
		const bands = typeof form.level_bands === 'string' ? JSON.parse(form.level_bands) : form.level_bands;
		const t = gradeTest({ code: form.code, level_bands: bands }, items, questions, answers, passage, prio, rules);
		const ctx = contexts(t.evidence.map((e) => ({ value: e.value, wpm: e.wpm ?? null, accent: e.accent ?? null })), rules);
		// one example the learner missed: the phrase and where it is heard (shown on the result; never replayed as a question)
		const missed = itemRows.find((i: any) => t.missed.includes(i.id) && i.part !== 'anchor');
		const kind = body.kind === 'retest' ? 'retest' : 'first';
		const result = { ...t, evidence: undefined, missed: undefined, contexts: ctx, example: missed ? { text: missed.target_text, short_id: missed.short_id, start: missed.start_ms, end: missed.end_ms } : null };
		const before = (await database('learner_profile').where('user_id', userId).first('level'))?.level ?? null;
		const id = await database.transaction(async (trx: any) => {
			const [a] = await trx('diag_attempts').insert({ user_id: userId, form_id: form.id, kind, self_level: String(body.self_level || '').slice(0, 20) || null, stopped_early: t.stopped_early,
				read_ok: t.read_ok, level: t.level, percent: t.percent, result: JSON.stringify(result), started_at: body.started_at && !isNaN(Date.parse(body.started_at)) ? new Date(body.started_at) : null }).returning('id');
			const attemptId = a.id ?? a;
			const byItem = new Map(items.map((i) => [i.id, i]));
			const rows = answers.filter((x) => byItem.has(x.item_id)).map((x) => {
				const it = byItem.get(x.item_id)!;
				const g = gradeItem(it, x);
				const slowGiven = it.mode === 'type' || it.mode === 'full' ? !!x.slow_typed : !!x.slow_option_id;
				return { attempt_id: attemptId, item_id: x.item_id, option_id: x.option_id, is_right: g.right, listens: x.listens ?? 1, unknown_words: x.unknown_words || [],
					slow_option_id: x.slow_option_id, slow_is_right: slowGiven ? g.final_right && !g.right : null, typed: x.typed ?? null, slow_typed: x.slow_typed ?? null };
			});
			if (rows.length) await trx('diag_answers').insert(rows);
			await applyEvidence(trx, userId, 'diag', attemptId, t.evidence, { setLevel: t.level, firstForm: form.code });
			await trx('learner_profile').where('user_id', userId).update({ track: t.track, primary_group: t.primary?.group ?? null, primary_family: t.primary?.family ?? null, secondary_group: t.secondary, first_form: database.raw('coalesce(first_form, ?)', [form.code]), next_full_test_at: database.raw(`now() + (? || ' days')::interval`, [String(rules.retest_days)]) });
			await trx('notifications').where({ user_id: userId, kind: 'retest_due' }).whereNull('read_at').update({ read_at: trx.fn.now() });
			return attemptId;
		});
		// Level system: the test moves each skill more than practice does (no help while taking it)
		await recordAnswers(database, userId, t.evidence.map((e) => ({ family: e.family ?? (e.group === 'VOCAB' ? 'V1' : e.group === 'MEANING' ? 'M1' : null), level: e.itemLevel ?? t.level, right: e.value === 1 })), { test: true })
			.catch((e: any) => logger?.error?.(`[level] test answers: ${e?.message}`));
		if (t.level && t.level !== before) {
			await database('level_history').insert({ user_id: userId, from_level: before, to_level: t.level, reason: before ? 'retake' : 'entry', attempt_id: id })
				.catch((e: any) => logger?.error?.(`[level] history: ${e?.message}`));
		}
		// A failure here never loses the test result
		await saveUnknown(userId, answers, itemRows, lang).catch((e: any) => logger?.error?.(`[diag] unknown words: ${e?.message}`));
		const a = await database('diag_attempts').where('id', id).first();
		return res.json({ success: true, data: await resultOf(a, lang) });
	}));

	router.get('/diag/attempts/:id', wrap('attempt-get', async (req, res) => {
		const userId = userOf(req);
		if (!userId || !UUID.test(String(req.params.id))) return res.status(404).json({ success: false });
		const a = await database('diag_attempts').where({ id: req.params.id, user_id: userId }).first();
		if (!a) return res.status(404).json({ success: false });
		return res.json({ success: true, data: await resultOf(a, langOf(req)) });
	}));

	router.get('/diag/me', wrap('me', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false });
		const lang = langOf(req);
		const p = await database('learner_profile').where('user_id', userId).first();
		const last = await database('diag_attempts').where('user_id', userId).orderBy('finished_at', 'desc').first('id', 'finished_at', 'kind');
		if (!p) return res.json({ success: true, data: { has_test: !!last, level: null, groups: {}, primary: null, last_attempt: last ?? null } });
		const names = await groupNames(lang);
		const raw = typeof p.groups === 'string' ? JSON.parse(p.groups) : p.groups || {};
		const rules = await loadRules(database);
		const groups = Object.fromEntries(Object.entries(raw).filter(([k]) => k !== 'FAST' && k !== 'ACCENT' && k !== 'M2').map(([k, g]: any) => {
			const n = g.last?.length ?? 0;
			const pct = n ? Math.round((g.last.reduce((x: number, y: number) => x + y, 0) / n) * 100) : null;
			return [k, { n, pct, tier: g.tier, estimate: n < rules.min_n, name: names[k]?.name ?? k, short: names[k]?.short ?? null }];
		}));
		const primary = p.primary_group ? { group: p.primary_group, family: p.primary_family, name: names[p.primary_group]?.name ?? p.primary_group, family_name: p.primary_family ? names[p.primary_family]?.name ?? null : null,
			advice: names[p.primary_group]?.advice ?? null, methods: names[p.primary_group]?.methods ?? [], example: names[p.primary_family || p.primary_group]?.example ?? null } : null;
		const ctx = (k: string) => ({ ...(raw[k] || { status: 'unknown' }), name: names[k]?.name ?? k, short: names[k]?.short ?? null });
		// Vocabulary is not a score: it is the words in "Từ của tôi" not yet known (known = held 21 days, as in wordsRoutes)
		const words = Number((await database('user_words as w').leftJoin('review_cards as c', function (this: any) { this.on('c.ref_id', 'w.id').andOn('c.kind', database.raw("'word'")); })
			.where('w.user_id', userId).whereNull('c.suspended_at').where((b: any) => b.whereNull('c.last_review').orWhere('c.stability', '<', 21)).count('* as n').first())?.n || 0);
		return res.json({ success: true, data: { has_test: !!last, level: await levelInfo(p.level, lang), track: p.track, groups, words, primary,
			secondary: p.secondary_group ? { group: p.secondary_group, name: names[p.secondary_group]?.name ?? p.secondary_group } : null,
			contexts: { FAST: ctx('FAST'), ACCENT: ctx('ACCENT') }, next_full_test_at: p.next_full_test_at, last_attempt: last ?? null } });
	}));

	/**
	 * Intensive passages that train a group or family: the ones whose traps teach a skill of it (listening_skills.diag_family),
	 * not done yet first, then the nearest above the learner's level (one step up at most), most spots first.
	 */
	const lessonsFor = async (userId: string | null, code: string, level: number | null, limit: number) => {
		const fam = /^D\d$/.test(code) ? [code] : code === 'DECODE' ? ['D1', 'D2', 'D3', 'D4', 'D5'] : [];
		if (!fam.length) return [];
		const rows = (await database.raw(`
			SELECT l.id, l.short_id, l.slug, l.title, l.level9, count(*)::int AS spots, sv.youtube_video_id, sv.thumbnail_url,
				${userId ? `EXISTS (SELECT 1 FROM il_attempts a WHERE a.lesson_id = l.id AND a.user_id = ? AND a.finished_at IS NOT NULL)` : 'false'} AS done
			FROM il_lessons l JOIN il_sentences s ON s.lesson_id = l.id JOIN source_videos sv ON sv.id = l.source_video_id
			CROSS JOIN LATERAL jsonb_array_elements(s.traps) t
			JOIN listening_skills k ON k.slug = t->>'skill' AND k.diag_family = ANY(?)
			WHERE l.status = 'published' AND NOT l.is_premium
			GROUP BY l.id, sv.youtube_video_id, sv.thumbnail_url ORDER BY done, abs(coalesce(l.level9, 3) - (coalesce(?::int, 3) + 1)) , spots DESC LIMIT ?`,
		[...(userId ? [userId] : []), fam, level, limit])).rows;
		return rows.map(({ youtube_video_id, thumbnail_url, ...r }: any) => ({ ...r, thumbnail: thumbOf({ youtube_video_id, thumbnail_url }) }));
	};

	router.get('/diag/focus/:code', wrap('focus', async (req, res) => {
		const code = String(req.params.code).toUpperCase();
		const g = await database('diag_groups').where('code', code).first();
		if (!g) return res.status(404).json({ success: false });
		const userId = userOf(req);
		const names = await groupNames(langOf(req));
		const p = userId ? await database('learner_profile').where('user_id', userId).first() : null;
		const raw = p ? (typeof p.groups === 'string' ? JSON.parse(p.groups) : p.groups || {}) : {};
		// one skill: the same percent as the profile and Today (lib/level/mistakes.ts); a whole group keeps its last answers
		const skill = userId && p?.level && /^[DM]\d$/.test(code) ? (await skillsOf(database, userId, p.level, [code]))[0]! : null;
		const mine = skill ? { n: skill.n, pct: skill.n ? skill.percent : null, tier: skill.status } : raw[code]?.last ? { n: raw[code].last.length, pct: raw[code].last.length ? Math.round((raw[code].last.reduce((a: number, b: number) => a + b, 0) / raw[code].last.length) * 100) : null, tier: raw[code].tier } : null;
		const skills = await database('listening_skills').where('diag_family', code).orWhere((b: any) => { if (code === 'DECODE') b.whereNotNull('diag_family'); else b.whereRaw('false'); }).select('slug', 'name');
		const lessons = await lessonsFor(userId, code, p?.level ?? null, 12);
		return res.json({ success: true, data: { code, parent: g.parent, short: null, advice: null, example: null, ...(names[code] || {}), methods: names[code]?.methods?.length ? names[code].methods : (g.parent ? names[g.parent]?.methods ?? [] : []), mine, skills, lessons } });
	}));

	/** One passage for today: the main error's family at the learner's level. Nothing until there is a profile with a main error */
	router.get('/diag/today', wrap('today', async (req, res) => {
		const userId = userOf(req);
		if (!userId) return res.status(401).json({ success: false });
		const p = await database('learner_profile').where('user_id', userId).first();
		if (!p?.primary_group) return res.json({ success: true, data: null });
		const code = p.primary_family && /^D\d$/.test(p.primary_family) ? p.primary_family : p.primary_group;
		const lesson = (await lessonsFor(userId, code, p.level, 1))[0] || (await lessonsFor(userId, 'DECODE', p.level, 1))[0] || null;
		if (!lesson) return res.json({ success: true, data: null });
		const names = await groupNames(langOf(req));
		return res.json({ success: true, data: { lesson, focus: { code, name: names[code]?.name ?? code } } });
	}));
}
