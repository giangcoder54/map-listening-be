import { metNow } from './wordPlaces';

export async function saveSenseReview(trx: any, userId: string, senseId: string, occurrenceId?: string) {
	const sense = await trx('lex_senses').where('id', senseId).forShare().first('id');
	if (!sense) return null;
	if (occurrenceId) {
		const occurrence = await trx('lex_occurrences').where({ id: occurrenceId, sense_id: senseId }).forShare().first('id');
		if (!occurrence) return null;
	}
	const key = { user_id: userId, sense_id: senseId };
	await trx('learner_sense_reviews').insert(key).onConflict(['user_id', 'sense_id']).ignore();
	if (occurrenceId) {
		const { video_id } = await metNow(trx, userId, senseId, occurrenceId);
		await trx('learner_sense_contexts').insert({ ...key, occurrence_id: occurrenceId, video_id })
			.onConflict(['user_id', 'sense_id', 'occurrence_id']).ignore();
	}
	return trx('learner_sense_reviews').where(key).first('sense_id', 'saved_at', 'due_at');
}

/** A learner's declaration about meaning, separate from observed listening. */
export async function declareKnownSense(db: any, userId: string, senseId: string) {
	await db('learner_known_senses').insert({ user_id: userId, sense_id: senseId })
		.onConflict(['user_id', 'sense_id']).ignore();
}
