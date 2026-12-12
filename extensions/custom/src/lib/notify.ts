/**
 * Send a notice to a learner's bell. The only way a row gets into `notifications`.
 *
 * A new kind of notice: add it to NoticeData here, call notify() where the thing happens, and give it a line in the
 * web's src/utils/notices.ts. `dedupe` names the event itself (an order id, a due date), so a webhook that arrives
 * twice still makes one notice. Pass the caller's transaction to send only if the event is saved.
 */
export type NoticeData = {
	/** A top-up was paid and the Kim cương are in the purse */
	gems_added: { coins: number; order_id: string };
	/** A top-up was refunded or charged back and its Kim cương taken away */
	gems_removed: { coins: number; order_id: string };
	/** A friend the learner invited made a first top-up */
	referral_reward: { coins: number };
	/** Someone is waiting for the learner in a room; `code` makes the /join link */
	room_invite: { name: string; code: string; mode: string };
	/** The team answered the learner's feedback on a lesson */
	feedback_reply: { message: string; lesson: string };
	/** The date to take the listening test again has come */
	retest_due: Record<string, never>;
	/** Level system (lib/level/levelNotices.ts) */
	study_reminder: Record<string, never>;
	test_open: Record<string, never>;
	test_last_call: Record<string, never>;
	week_result: { pct: number; level: number };
	level_up: { level: number };
};
export type NoticeKind = keyof NoticeData;

export async function notify<K extends NoticeKind>(db: any, userId: string, kind: K, dedupe: string, data: NoticeData[K]) {
	await db('notifications').insert({ user_id: userId, kind, dedupe_key: dedupe, data: JSON.stringify(data) }).onConflict(['user_id', 'dedupe_key']).ignore();
}
