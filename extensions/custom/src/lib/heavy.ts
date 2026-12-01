/**
 * Admin reads that scan a lot of history. Left alone they hold database connections for as long as they run,
 * and every reload adds another, until learners cannot get one. Through here:
 *   - one run per key at a time: callers who ask meanwhile get the same answer,
 *   - the database stops a statement after STATEMENT_MS (the connection comes back), answered as 503,
 *   - with ttlMs the answer is kept that long (fresh: true asks again).
 * Kept in memory: with several API processes each has its own.
 */
const STATEMENT_MS = 15000;

const running = new Map<string, Promise<any>>();
const kept = new Map<string, { until: number; value: any }>();

export const tooSlow = () => Object.assign(new Error('Đang tính quá lâu nên đã dừng. Thử lại sau ít phút.'), { status: 503 });

/** Drop the kept answers whose key starts with `prefix` (something they show was just edited) */
export function forget(prefix: string): void {
	for (const key of kept.keys()) if (key.startsWith(prefix)) kept.delete(key);
}

export async function heavy<T>(database: any, key: string, work: (db: any) => Promise<T>, opts: { ttlMs?: number; fresh?: boolean } = {}): Promise<T> {
	const hit = opts.ttlMs && !opts.fresh ? kept.get(key) : undefined;
	if (hit && hit.until > Date.now()) return hit.value;
	let job = running.get(key) as Promise<T> | undefined;
	if (!job) {
		// One transaction: all its queries share one connection, and SET LOCAL ends with it
		job = database.transaction(async (trx: any) => {
			await trx.raw(`SET LOCAL statement_timeout = ${STATEMENT_MS}`);
			return work(trx);
		}).then((value: T) => {
			if (opts.ttlMs) {
				if (kept.size > 100) kept.clear();
				kept.set(key, { until: Date.now() + opts.ttlMs, value });
			}
			return value;
		}).catch((error: any) => {
			// 57014 = query_canceled (the timeout)
			throw error?.code === '57014' ? tooSlow() : error;
		}).finally(() => running.delete(key)) as Promise<T>;
		running.set(key, job);
	}
	return job;
}
