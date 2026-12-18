/**
 * Questions to look at again, for the team (admin "Câu cần xem lại"). A question is listed when its measured
 * difficulty is a level or more from the Level it was given, when one wrong answer is picked more than the rest, or
 * when a learner reported it. The team then sets its Level, hides it from the daily session and the weekly test
 * (state = retired; the lesson it comes from is untouched), or says it is fine.
 */
import { BASE, LevelError, familyNames, questionsOf } from './levelQuestions';

type Db = any;
export type ReviewFlag = 'hard' | 'easy' | 'wrong_pick' | 'reported';

/** b from its Level's b: 0.5 = one Level */
const ONE_LEVEL = 0.5;
/** One wrong answer picked this often (share of all answers, and at least this many times) points at the question itself */
const WRONG_SHARE = 0.5;
const WRONG_MIN = 3;
/** Answers older than this do not say much about today's question */
const DAYS = 90;

export type ReviewRow = {
	id: string; source: string; family: string; skill: string; level: number; locked: boolean; hidden: boolean
	uses: number; correct: number; flags: ReviewFlag[]; reports: number
	question: string; answer: string
	/** the wrong answer picked most often in daily sessions and tests */
	wrong: { text: string; count: number; answers: number } | null
	video_id: string; start_ms: number
}

/** What learners picked (or typed) in daily sessions and tests, per question */
const PICKS = `
	SELECT x.key AS id, x.value->>'option' AS option, (x.value->>'right')::boolean AS ok
	FROM plan_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.stages) st
	CROSS JOIN LATERAL jsonb_each(coalesce(st->'answers', '{}'::jsonb)) x
	WHERE s.date_created > now() - make_interval(days => :days) AND x.value->>'slow' IS NULL AND x.value->>'share' IS NULL
	UNION ALL
	SELECT x.key, x.value->>'option', NULL
	FROM test_attempts a CROSS JOIN LATERAL jsonb_each(a.answers) x
	WHERE a.date_created > now() - make_interval(days => :days)`;

export async function reviewList(db: Db, opts: { min?: number; page?: number; limit?: number; hidden?: boolean } = {}): Promise<{ items: ReviewRow[]; total: number }> {
	const min = Math.max(1, Math.round(opts.min ?? 10));
	const limit = Math.min(50, Math.max(1, Math.round(opts.limit ?? 20)));
	const page = Math.max(1, Math.round(opts.page ?? 1));
	const rows: any[] = (await db.raw(`
		WITH picks AS (${PICKS}),
		by_option AS (SELECT id, option, count(*)::int AS n, bool_or(ok) AS ok FROM picks WHERE coalesce(option, '') <> '' GROUP BY id, option),
		answers AS (SELECT id, sum(n)::int AS total FROM by_option GROUP BY id),
		-- a test keeps no right / wrong: an option never marked right in a session is judged against the key below
		reports AS (SELECT item_id, count(*)::int AS n FROM level_issues WHERE status = 'new' GROUP BY item_id)
		SELECT i.id, i.source, i.family, i.level, i.level_locked, i.state, i.uses, i.correct, i.b,
			coalesce(r.n, 0) AS reports, coalesce(a.total, 0) AS answers,
			(SELECT json_agg(json_build_object('option', o.option, 'n', o.n, 'ok', o.ok) ORDER BY o.n DESC) FROM by_option o WHERE o.id = i.id::text) AS options
		FROM learn_items i
		LEFT JOIN answers a ON a.id = i.id::text
		LEFT JOIN reports r ON r.item_id = i.id
		WHERE i.active AND CASE WHEN :hidden THEN i.state = 'retired' AND i.hidden_at IS NOT NULL
			ELSE i.state IN ('practice', 'test') AND (
				r.n > 0
				OR ((i.checked_uses IS NULL OR i.uses >= i.checked_uses + :min)
					AND ((i.uses >= :min AND abs(i.b - (i.level - 5) * 0.5) >= :one) OR coalesce(a.total, 0) >= :min))
			) END
		ORDER BY coalesce(r.n, 0) DESC, abs(i.b - (i.level - 5) * 0.5) DESC, i.uses DESC, i.id`,
		{ days: DAYS, min, one: ONE_LEVEL - 0.001, hidden: !!opts.hidden })).rows;

	// The key of each question is read with its text (a clip's right option is not stored): flags are worked out here
	const questions = await questionsOf(db, rows.map((x) => x.id), BASE);
	const name = await familyNames(db, BASE, true);
	const all: ReviewRow[] = [];
	for (const x of rows) {
		const q = questions.get(x.id);
		if (!q) continue;
		const right = q.typed ? null : q.answer_id;
		const top = (x.options || []).find((o: any) => (right ? o.option !== right : o.ok === false));
		const wrong = top ? { text: q.typed ? top.option : q.options.find((o) => o.id === top.option)?.text ?? top.option, count: top.n, answers: x.answers } : null;
		const moved = Number(x.b) - (x.level - 5) * ONE_LEVEL;
		const flags: ReviewFlag[] = [];
		if (x.uses >= min && moved >= ONE_LEVEL - 0.001) flags.push('hard');
		if (x.uses >= min && moved <= -(ONE_LEVEL - 0.001)) flags.push('easy');
		if (wrong && x.answers >= min && wrong.count >= WRONG_MIN && wrong.count / x.answers >= WRONG_SHARE) flags.push('wrong_pick');
		if (x.reports) flags.push('reported');
		if (!opts.hidden && !flags.length) continue;
		all.push({
			id: x.id, source: x.source, family: x.family, skill: name(x.family), level: x.level, locked: x.level_locked, hidden: x.state === 'retired',
			uses: x.uses, correct: x.correct, flags, reports: x.reports,
			question: q.prompt || (q.typed ? `${q.typed.before}___${q.typed.after}` : q.line || ''),
			answer: q.typed?.answer ?? q.options.find((o) => o.id === q.answer_id)?.text ?? '',
			wrong, video_id: q.video_id, start_ms: q.start,
		});
	}
	return { items: all.slice((page - 1) * limit, page * limit), total: all.length };
}

/** level: set it (and keep it); hidden: out of the daily session and the test, or back; ok: looked at, it is fine */
export async function reviewItem(db: Db, id: string, body: { level?: unknown; hidden?: unknown; ok?: unknown }) {
	const item = await db('learn_items').where('id', id).first('id', 'level', 'uses', 'state', 'passage_id', 'hidden_at');
	if (!item) throw new LevelError(404, 'NOT_FOUND');
	const set: Record<string, unknown> = {};
	if (body.level !== undefined) {
		const level = Number(body.level);
		if (!Number.isInteger(level) || level < 1 || level > 9) throw new LevelError(422, 'BAD_LEVEL');
		// a new Level: measuring starts again from it
		if (level !== item.level) Object.assign(set, { level, level_locked: true, b: (level - 5) * ONE_LEVEL, uses: 0, correct: 0, checked_uses: null });
	}
	if (body.hidden === true && item.state !== 'retired') Object.assign(set, { state: 'retired', hidden_at: db.fn.now() });
	// only what was hidden here comes back: a test question rejected in its own tab stays rejected
	if (body.hidden === false && item.state === 'retired' && item.hidden_at) {
		const passage = await db('learn_passages').where('id', item.passage_id).first('pool');
		Object.assign(set, { state: passage?.pool === 'test' ? 'test' : 'practice', hidden_at: null });
	}
	if (body.ok === true) {
		set.checked_uses = item.uses;
		await db('level_issues').where({ item_id: id, status: 'new' }).update({ status: 'done', resolution: 'Đã kiểm tra và giữ nguyên câu.' });
	}
	if (Object.keys(set).length) await db('learn_items').where('id', id).update({ ...set, date_updated: db.fn.now() });
}
