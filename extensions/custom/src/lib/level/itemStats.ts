/**
 * Each question's own numbers (learn_items.uses, correct, b), worked out once a night from learn_answer_log
 * (migration 2027-02-28). Handing in a lesson or a test only adds log rows (ability.ts recordAnswers), so learners who
 * answer the same question at the same time never wait on each other.
 *
 * The same formula as before, answer by answer in the order they came in (fit.ts nextB, or b_step when fit_item_on = 0).
 * 500 questions at a time, each batch in its own short transaction: memory stays flat however many answers there are
 * (measured: 1M answers, ~3 min, ~120 MB). Rows are kept 90 days after being counted, then deleted.
 */
import { chance, loadLevelRules } from './ability';
import { nextB } from './fit';

type Db = any;
const BATCH = 500;
const KEEP_DAYS = 90;
let running = false;

export async function processAnswerLog(db: Db): Promise<{ answers: number; questions: number; deleted: number } | null> {
	if (running) return null; // the last night's run is still going
	running = true;
	try {
		const rules = await loadLevelRules(db);
		await db.raw('ANALYZE learn_answer_log');
		let after = '00000000-0000-0000-0000-000000000000';
		let answers = 0;
		let questions = 0;
		for (;;) {
			const ids: string[] = (await db.raw(`SELECT DISTINCT item_id FROM learn_answer_log WHERE processed_at IS NULL AND item_id > ? ORDER BY item_id LIMIT ?`, [after, BATCH])).rows.map((r: any) => r.item_id);
			if (!ids.length) break;
			after = ids[ids.length - 1]!;
			answers += await db.transaction(async (trx: Db) => {
				const items = await trx('learn_items').whereIn('id', ids).forNoKeyUpdate().select('id', 'b', 'level', 'uses', 'correct');
				const by = new Map<string, any>(items.map((r: any) => [r.id, { id: r.id, level: Number(r.level), b: Number(r.b), uses: Number(r.uses), correct: Number(r.correct) }]));
				const log = (await trx.raw(`SELECT id, item_id, theta, is_right FROM learn_answer_log WHERE processed_at IS NULL AND item_id = ANY(?) ORDER BY item_id, id FOR UPDATE`, [ids])).rows;
				for (const a of log) {
					const q = by.get(a.item_id);
					if (!q) continue;
					const theta = Number(a.theta);
					q.b = rules.fit_item_on ? nextB(q, theta, a.is_right, rules) : q.b - rules.b_step * ((a.is_right ? 1 : 0) - chance(theta, q.b));
					q.uses++;
					if (a.is_right) q.correct++;
				}
				const rows = [...by.values()].map(({ id, b, uses, correct }) => ({ id, b, uses, correct }));
				await trx.raw(`UPDATE learn_items i SET b = v.b, uses = v.uses, correct = v.correct
					FROM jsonb_to_recordset(?::jsonb) AS v(id uuid, b real, uses int, correct int) WHERE i.id = v.id`, [JSON.stringify(rows)]);
				await trx.raw(`UPDATE learn_answer_log SET processed_at = now() WHERE id = ANY(?::bigint[])`, [log.map((a: any) => a.id)]);
				return log.length;
			});
			questions += ids.length;
		}
		const deleted = (await db.raw(`DELETE FROM learn_answer_log WHERE processed_at < now() - make_interval(days => ?)`, [KEEP_DAYS])).rowCount ?? 0;
		return { answers, questions, deleted };
	} finally {
		running = false;
	}
}
