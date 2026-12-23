/**
 * Ops: health check, error reports from the site, contact form.
 *
 *   GET  /health          Directus + database up? (uptime monitors)
 *   GET  /version         which code and which migrations this server runs: the extension's git commit (scripts/build-info.mjs,
 *                         at build time), the last migrations in schema_migrations, and the ones of migration-order.txt
 *                         not applied yet. The web's own commit is at <site>/version.json, which also shows this.
 *   POST /client-errors   { message, stack?, url?, source? } -> Telegram, deduplicated
 *   POST /video-errors    { video_id, code, page? }  a video that did not play for a learner -> video_play_errors
 *   POST /support         { email, name?, topic?, message, website (honeypot) }
 */
import { createHash } from 'node:crypto';
import { notifyAdmin } from '../lib/growth/telegram';
import { clientIp, isLimited } from '../lib/rateLimit';
import { verifyTurnstile } from '../lib/growth/turnstile';
import { PLAY_CODES } from '../lib/learnersToday';
import { BUILD_INFO } from '../generated/buildInfo';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Same error: one Telegram message per 30 minutes. At most 20 messages per hour overall.
const seen = new Map<string, number>();
let windowStart = Date.now();
let sentInWindow = 0;
function shouldReport(key: string) {
	const now = Date.now();
	if (now - windowStart > 3600000) {
		windowStart = now;
		sentInWindow = 0;
	}
	const last = seen.get(key);
	if (last && now - last < 1800000) return false;
	if (sentInWindow >= 20) return false;
	seen.set(key, now);
	if (seen.size > 2000) seen.clear();
	sentInWindow++;
	return true;
}

export function registerOpsRoutes(router: any, context: any) {
	const { database, logger } = context;

	router.get('/health', async (_req: any, res: any) => {
		try {
			await database.raw('SELECT 1');
			return res.json({ status: 'ok', time: new Date().toISOString() });
		} catch (error) {
			logger?.error?.(`[health] database: ${String(error)}`);
			return res.status(503).json({ status: 'error', database: false });
		}
	});

	router.get('/version', async (_req: any, res: any) => {
		res.set('Cache-Control', 'no-store');
		const { migrations: order, ...build } = BUILD_INFO;
		let applied: { name: string; applied_at: string; applied_by: string | null }[] | null = null;
		try {
			applied = (await database.raw('SELECT name, applied_at, applied_by FROM schema_migrations ORDER BY name')).rows;
		} catch {
			/* no schema_migrations yet (2027-01-22_schema_migrations.sql not run) */
		}
		const names = new Set((applied || []).map((m) => m.name));
		return res.json({
			api: build,
			migrations: applied
				? {
					applied: applied.length,
					last: applied.slice(-3).reverse(),
					pending: order.filter((n) => !names.has(n)),
				}
				: { applied: null, last: [], pending: null, note: 'schema_migrations missing: run database/deploy/migrate.sh' },
		});
	});

	router.post('/client-errors', async (req: any, res: any) => {
		// 30 reports per 10 minutes per IP: a bot cannot use up the hourly Telegram quota alone
		if (await isLimited(database, 'client-errors', clientIp(req), 30, 600000)) return res.status(204).end();
		const body = req.body || {};
		const message = str(body.message, 500);
		if (!message) return res.status(204).end();
		const source = body.source === 'ssr' ? 'ssr' : 'browser';
		const url = str(body.url, 300);
		const stack = str(body.stack, 1500);
		// Noise from browser extensions, old cached bundles and aborted loads
		if (/ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|Failed to fetch dynamically imported module|Importing a module script failed|Load failed$/i.test(`${message} ${stack}`)) {
			return res.status(204).end();
		}
		const key = createHash('sha1').update(`${source}|${message}|${stack.split('\n')[1] || ''}`).digest('hex');
		logger?.warn?.(`[client-error] ${source} ${url} ${message}`);
		if (shouldReport(key)) {
			notifyAdmin(`🐞 Lỗi ${source === 'ssr' ? 'server (SSR)' : 'trình duyệt'}\n${message}\nTrang: ${url || '?'}\n${stack.split('\n').slice(0, 4).join('\n')}`);
		}
		return res.status(204).end();
	});

	// Sent by the player itself, signed in or not (web src/utils/playError.ts). The same failure again within 10 minutes is one row
	router.post('/video-errors', async (req: any, res: any) => {
		const video = str(req.body?.video_id, 20), code = String(req.body?.code ?? '').slice(0, 10);
		if (!/^[A-Za-z0-9_-]{11}$/.test(video) || !PLAY_CODES.includes(code)) return res.status(204).end();
		if (await isLimited(database, 'video-errors', clientIp(req), 30, 600000)) return res.status(204).end();
		const user = req.accountability?.user ?? null, page = str(req.body?.page, 200).split('?')[0]!;
		try {
			await database.raw(`INSERT INTO video_play_errors (user_id, video_id, code, page) SELECT :user::uuid, :video, :code, :page
				WHERE NOT EXISTS (SELECT 1 FROM video_play_errors WHERE user_id = :user::uuid AND video_id = :video AND code = :code AND date_created > now() - interval '10 minutes')`, { user, video, code, page });
		} catch (e) { logger?.warn?.(`[video-errors] ${String(e)}`); }
		return res.status(204).end();
	});

	router.post('/support', async (req: any, res: any) => {
		const body = req.body || {};
		if (str(body.website, 100)) return res.status(201).json({ success: true }); // honeypot
		const email = str(body.email, 255).toLowerCase();
		const message = str(body.message, 5000);
		if (!EMAIL_RE.test(email) || message.length < 5) {
			return res.status(400).json({ success: false, code: 'INVALID', message: 'Enter your email and a message.' });
		}
		// Contact form: 3 messages per 10 minutes per IP
		if (await isLimited(database, 'support', clientIp(req), 3, 600000)) return res.status(429).json({ success: false, code: 'TOO_MANY_REQUESTS', message: 'Please try again in a few minutes.' });
		if (!(await verifyTurnstile(body.turnstile_token, clientIp(req), logger))) {
			return res.status(400).json({ success: false, code: 'CAPTCHA_FAILED', message: 'Captcha check failed' });
		}
		const topic = ['account', 'payment', 'lesson', 'affiliate', 'other'].includes(body.topic) ? body.topic : 'other';
		try {
			await database('support_messages').insert({
				user_id: req.accountability?.user ?? null,
				email,
				name: str(body.name, 255) || null,
				topic,
				message,
			});
			notifyAdmin(`✉️ Liên hệ mới (${topic}) từ ${email}\n${message.slice(0, 600)}`);
			return res.status(201).json({ success: true });
		} catch (error) {
			logger?.error?.(`[support] save failed: ${String(error)}`);
			return res.status(500).json({ success: false, message: 'Server error' });
		}
	});
}
