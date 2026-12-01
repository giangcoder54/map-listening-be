/** Rate limits for public forms (register, contact, error reports, suggestions, AI explanations). */

/**
 * The visitor's IP. IP_CUSTOM_HEADER (the Directus setting, e.g. CF-Connecting-IP) comes first, for a
 * proxy chain without this repo's nginx. Else X-Real-IP, which nginx sets to the visitor's address
 * ($remote_addr), replacing anything the client sent.
 */
export function clientIp(req: any): string {
	const header = String(process.env.IP_CUSTOM_HEADER || '').trim().toLowerCase();
	const custom = header && header !== 'false' ? String(req.headers?.[header] || '').trim() : '';
	if (custom) return custom;
	const real = String(req.headers?.['x-real-ip'] || '').trim();
	return real || String(req.ip || req.socket?.remoteAddress || 'unknown');
}

/**
 * true when `key` already made `max` calls in the last `windowMs` (the call is then not counted). Counted in the
 * database (migration 2027-01-17), so several API processes share one count. If it cannot be counted, the call is
 * let through: a form must keep working.
 */
export async function isLimited(database: any, bucket: string, key: string, max: number, windowMs: number): Promise<boolean> {
	try {
		const { rows } = await database.raw('SELECT rate_limited(?, ?, ?) AS limited', [`${bucket}:${key}`, max, windowMs]);
		return !!rows[0]?.limited;
	} catch {
		return false;
	}
}
