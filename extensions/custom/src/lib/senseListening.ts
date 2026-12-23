import { vnDay } from './days';
import { diffWords } from './intensive';
import { wordQuestions } from './level/levelWords';
import { cardColumns, gradeOf, schedule } from './review';
import { freshFirst, metNow, NOT_TEST, videosMet } from './wordPlaces';

type Db = any;
type Choice = { id: string; text: string };
type Payload = { video_id: string; start: number; end: number; heard_as: string; options: Choice[]; answer_id: string };

const playable = (db: Db) => db('lex_occurrences as o')
	.join('lex_senses as s', 's.id', 'o.sense_id')
	.join('video_lines as line', 'line.id', 'o.line_id')
	.join('source_videos as video', 'video.id', 'line.source_video_id')
	.leftJoin('el_lessons as el', function (this: any) { this.on('el.id', 'o.owner_id').andOnVal('o.owner_type', 'el_lesson'); })
	.where({ 's.reviewed': true, 'line.verified': true, 'video.status': 'published' })
	.whereRaw('line.end_ms > line.start_ms')
	.whereNotNull('video.youtube_video_id')
	.whereRaw("((o.owner_type IN ('word', 'example') AND o.source_video_id = video.id) OR (o.owner_type = 'el_lesson' AND el.source_video_id = video.id AND el.status = 'published' AND NOT el.is_premium))")
	.whereRaw(NOT_TEST('video.id'));

/** The meaning's own card, when that meaning is in My words: the one schedule. Its dates reach learner_sense_reviews by a trigger
 *  (migration 2027-04-23), whoever writes the card */
const wordCard = (trx: Db, key: { user_id: string; sense_id: string }) => trx('review_cards as c').join('user_words as w', 'w.id', 'c.ref_id')
	.where({ 'c.kind': 'word', 'c.user_id': key.user_id, 'w.user_id': key.user_id }).whereRaw('kept_sense(w.sense_id) = kept_sense(?)', [key.sense_id]).forUpdate('c').first('c.*');

export async function dueSenseReviews(db: Db, userId: string) {
	const candidates = playable(db).whereRaw('o.sense_id = learner_sense_reviews.sense_id').select(db.raw('1'));
	return db('learner_sense_reviews').where({ user_id: userId }).whereNull('suspended_at').where('due_at', '<=', db.fn.now())
		.select('sense_id', 'due_at', 'listening_status', db.raw('EXISTS (?) AS has_audio', [candidates]))
		.orderBy('has_audio', 'desc').orderBy('due_at').orderBy('sense_id').limit(30);
}

const openOut = (row: any) => {
	const { video_id, start, end } = row.payload as Payload;
	return { attempt_id: row.id, audio: { video_id, start, end }, listens: row.listens ?? 0, assisted: !!row.assisted,
		...(row.recognized != null ? { options: row.payload.options } : {}) };
};

export async function issueSenseReview(db: Db, userId: string, senseId: string, lang: string) {
	return db.transaction(async (trx: Db) => {
		const key = { user_id: userId, sense_id: senseId };
		const card = await trx('learner_sense_reviews').where(key).forUpdate().first();
		if (!card) return null;
		const open = await trx('sense_listening_attempts').where(key).whereNull('closed_at').first();
		if (open) return openOut(open);
		if (new Date(card.due_at) > new Date()) return { state: 'not_due' };
		const examples = await playable(trx).where('o.sense_id', senseId)
			.select('o.id', 'line.id as line_id', 'line.start_ms', 'line.end_ms', 'video.id as video').orderBy('o.id').limit(20);
		const previous = await trx('sense_listening_attempts').where(key).whereNotNull('closed_at').orderBy('closed_at', 'desc').first('context_key');
		const contextKey = (example: any) => String(example.line_id);
		const questions = await wordQuestions(trx, examples.map((example: any) => example.id), lang);
		const ordered: any[] = freshFirst([...examples.filter((x: any) => contextKey(x) !== previous?.context_key), ...examples.filter((x: any) => contextKey(x) === previous?.context_key)], await videosMet(trx, userId, senseId));
		for (const example of ordered) {
			const q = questions.get(example.id);
			if (!q?.video_id || q.sense_id !== senseId || !q.heard_as || !q.answer_id || q.end <= q.start) continue;
			// The released range must be backed by the reviewed line selected above.
			if (q.start !== example.start_ms || q.end !== example.end_ms) continue;
			const payload: Payload = { video_id: q.video_id, start: q.start, end: q.end, heard_as: q.heard_as, options: q.options, answer_id: q.answer_id };
			const [row] = await trx('sense_listening_attempts').insert({
				...key, ...await metNow(trx, userId, senseId, example.id), occurrence_id: example.id, context_key: contextKey(example), payload: JSON.stringify(payload),
			}).returning('*');
			return openOut(row);
		}
		return { state: examples.length ? 'waiting_for_question' : 'waiting_for_audio' };
	});
}

export async function recognizeSenseReview(db: Db, userId: string, id: string, typed: string, listens: number, assisted: boolean) {
	return db.transaction(async (trx: Db) => {
		const attempt = await trx('sense_listening_attempts').where({ id, user_id: userId }).forUpdate().first();
		if (!attempt || attempt.closed_at) return null;
		const payload: Payload = attempt.payload;
		if (attempt.recognized == null) {
			const grade = diffWords(payload.heard_as, typed);
			await trx('sense_listening_attempts').where({ id }).update({ recognized: grade.total > 0 && grade.right === grade.total, listens, assisted });
		} else if (listens > attempt.listens || (assisted && !attempt.assisted)) {
			await trx('sense_listening_attempts').where({ id })
				.update({ listens: Math.max(listens, attempt.listens), assisted: assisted || attempt.assisted });
		}
		// Never reveal the right word or meaning before both steps are complete.
		return { options: payload.options };
	});
}

/**
 * How well a meaning is held by ear after an unaided answer (docs/nghiep-vu-tu-vung.md): mastered = right on the last N
 * review days in a row, in M different sentences, and remembered for long enough. The admin sets the three numbers.
 */
async function statusAfter(trx: Db, key: { user_id: string; sense_id: string }, right: boolean, stability: number) {
	const rules = await trx('sense_listening_rules').first();
	const days = (await trx.raw(`SELECT DISTINCT ON (review_day) recognized, understood
		FROM sense_listening_attempts WHERE user_id = ? AND sense_id = ? AND independent
		ORDER BY review_day DESC, closed_at DESC, id DESC LIMIT ?`, [key.user_id, key.sense_id, rules.successful_days])).rows;
	const contexts = await trx('sense_listening_attempts').where({ ...key, independent: true, recognized: true, understood: true })
		.countDistinct('context_key as count').first();
	const masteredDays = days.length >= rules.successful_days && days.every((row: any) => row.recognized && row.understood);
	return !right ? 'reinforce' : masteredDays && stability >= Number(rules.stability_days)
		? Number(contexts.count) >= rules.contexts ? 'mastered' : 'familiar_context' : 'learning';
}

/**
 * An old word reviewed in a session (lib/wordRecall.ts), kept by its meaning: was the word heard, was the meaning known,
 * in which sentence, with help or not. The schedule is the word's own card (review_cards). `alone`: nothing was on screen
 * before the one listen. `from` 'learn' (the word is taught again on My words) or `ahead` of its date: kept only as having
 * been met there. The video is written down as it is now. Null when the word is not saved by its meaning.
 */
export async function recordRecall(db: Db, userId: string, placeId: string, r: {
	recognized: boolean; understood: boolean | null; listens: number; alone: boolean; from?: 'recall' | 'learn'; ahead?: boolean; card: { stability: number };
}): Promise<string | null> {
	return db.transaction(async (trx: Db) => {
		const place = await trx('lex_occurrences').where('id', placeId).first('sense_id', 'line_id');
		if (!place?.sense_id) return null;
		const key = { user_id: userId, sense_id: place.sense_id };
		const saved = await trx('learner_sense_reviews').where(key).forUpdate().first('listening_status');
		if (!saved) return null;
		// Asked nothing about the meaning after hearing the word: it proves the ear only
		const independent = r.alone && !r.ahead && r.from !== 'learn' && r.listens === 1 && (!r.recognized || r.understood !== null);
		const now = new Date();
		const result = { outcome: 'answered', recognized: r.recognized, understood: r.understood, independent };
		await trx('sense_listening_attempts').insert({
			...key, ...await metNow(trx, userId, place.sense_id, placeId), occurrence_id: placeId, context_key: String(place.line_id ?? placeId),
			payload: JSON.stringify({ from: r.from ?? 'recall', ahead: !!r.ahead }),
			issued_at: now, closed_at: now, review_day: vnDay(now), outcome: 'answered', recognized: r.recognized, understood: r.understood,
			listens: r.listens, assisted: !r.alone, independent, result: JSON.stringify(result),
		});
		const status = independent ? await statusAfter(trx, key, r.recognized && !!r.understood, r.card.stability) : saved.listening_status;
		if (status !== saved.listening_status) await trx('learner_sense_reviews').where(key).update({ listening_status: status });
		return status;
	});
}

export async function finishSenseReview(db: Db, userId: string, id: string, body: {
	outcome: 'answered' | 'skipped' | 'playback_error'; option?: string; listens: number; assisted: boolean;
}) {
	return db.transaction(async (trx: Db) => {
		const locator = await trx('sense_listening_attempts').where({ id, user_id: userId }).first('sense_id');
		if (!locator) return null;
		// Same lock order as issue, to serialize attempts and the schedule.
		const key = { user_id: userId, sense_id: locator.sense_id };
		// The word's card before the meaning's row: the order its trigger takes them in
		const word = await wordCard(trx, key);
		const card = await trx('learner_sense_reviews').where(key).forUpdate().first();
		const attempt = await trx('sense_listening_attempts').where({ id, user_id: userId }).forUpdate().first();
		if (!card || !attempt) return null;
		if (attempt.closed_at) return attempt.result;
		const payload: Payload = attempt.payload;
		const answered = body.outcome === 'answered';
		if (answered && (attempt.recognized == null || !payload.options.some((o) => o.id === body.option))) return { invalid: true };
		const recognized = answered ? attempt.recognized : null;
		const understood = answered ? body.option === payload.answer_id : null;
		const listens = Math.max(attempt.listens ?? 0, body.listens);
		const assisted = !!attempt.assisted || body.assisted;
		const independent = answered && listens === 1 && !assisted;
		const right = !!recognized && !!understood;
		const now = new Date();
		const day = vnDay(now);
		await trx('sense_listening_attempts').where({ id }).update({
			closed_at: now, review_day: day, outcome: body.outcome, recognized, understood, listens, assisted, independent,
		});
		let status = card.listening_status;
		let due = card.due_at;
		if (independent) {
			const prior = await trx('sense_listening_attempts').where({ ...key, review_day: day, independent: true }).whereNot('id', id).first('id');
			const next = right && prior ? card.fsrs_card : cardColumns(schedule(word ?? card.fsrs_card, gradeOf({ correct: right, listens, slow: false, hint: false }), now));
			if (next) {
				status = await statusAfter(trx, key, right, next.stability);
				due = next.due;
				await trx('learner_sense_reviews').where(key).update({ due_at: due, fsrs_card: JSON.stringify(next), listening_status: status });
				if (word && next !== card.fsrs_card) await trx('review_cards').where('id', word.id).update({ ...next, right_streak: right ? (Number(word.right_streak) || 0) + 1 : 0 });
			}
		}
		const result = { outcome: body.outcome, recognized, understood, independent, status, due_at: new Date(due).toISOString(),
			...(answered ? { heard_as: payload.heard_as, answer_id: payload.answer_id } : {}) };
		await trx('sense_listening_attempts').where({ id }).update({ result: JSON.stringify(result) });
		return result;
	});
}
