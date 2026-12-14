import { closeExpired, rankWindows } from '../lib/level/levelTest';
import { processAnswerLog } from '../lib/level/itemStats';
import { defineHook } from '@directus/extensions-sdk';
import { registerSepayRawBody } from './sepayRawBody';
import { registerLessonReadyCheck } from './lessonReadyCheck';
import { registerLessonTextCase } from './lessonTextCase';
import { registerEditorScope } from './editorScope';
import { registerGoogleAvatar } from './googleAvatar';
import { registerDefaultRole } from './defaultRole';
import { recordConversion, voidConversion } from '../lib/growth/referrals';
import { refreshGrowthConfig } from '../lib/growth/growthConfig';
import { creditCoinOrder } from '../lib/gems/gemOrders';
import { sweepRooms } from '../lib/rooms/rooms';
import { sweepCoop } from '../lib/rooms/coop';
import { drop as coopDrop, startTicker as startCoopTicker, subscribe as coopSubscribe } from '../lib/rooms/coopHub';
import { nightlyCoinJob } from '../lib/gems/coinLedger';
import { notifyAdmin } from '../lib/growth/telegram';

export default defineHook((registerEvents, context) => {
	const { filter, action } = registerEvents;

	// Giữ raw body cho webhook SePay (bắt buộc để xác thực HMAC-SHA256)
	registerSepayRawBody(registerEvents, context);

	// Google sign-in: keep their Google profile picture (avatar_url)
	registerGoogleAvatar(registerEvents);

	// User made without a role (e.g. in the Directus admin): Free User
	registerDefaultRole(registerEvents, context);

	// Referral / affiliate numbers edited in Directus (growth_settings): no restart needed. A timer, not a schedule:
	// every API process keeps its own copy, and a schedule runs in only one of them
	refreshGrowthConfig(context.database, context.logger);
	setInterval(() => refreshGrowthConfig(context.database, context.logger), 60_000).unref();
	action('growth_settings.items.create', () => refreshGrowthConfig(context.database, context.logger));
	action('growth_settings.items.update', () => refreshGrowthConfig(context.database, context.logger));

	// Kim cương: totals per day for the admin stats + ledger check, at 03:00 Vietnam time (lib/gems/coinLedger.ts)
	registerEvents.schedule('40 * * * *', async () => { await nightlyCoinJob(context.database, notifyAdmin, context.logger); });

	// Level system: the shared index of graded places follows the content (new, changed, unpublished; migration 2027-02-01)
	registerEvents.schedule('*/10 * * * *', async () => {
		await context.database.raw('SELECT learn_index_sync()').catch((e: any) => context.logger?.error?.(`[level] index sync failed: ${String(e)}`));
	});

	// Weekly test: hand in the ones whose time ran out, then "Top x%" once a window is closed (lib/level/levelTest.ts)
	registerEvents.schedule('20 * * * *', async () => {
		const failed = (e: unknown) => context.logger?.error?.(`[level] closing a test failed: ${String(e)}`);
		await closeExpired(context.database, undefined, failed).catch(failed);
		await rankWindows(context.database).catch((e: any) => context.logger?.error?.(`[level] ranking failed: ${String(e)}`));
	});

	// Each question's uses, right answers and difficulty from the day's answers, 03:10 Vietnam time (lib/level/itemStats.ts)
	registerEvents.schedule('10 20 * * *', async () => {
		try {
			const done = await processAnswerLog(context.database);
			if (done) context.logger?.info?.(`[level] question stats: ${done.answers} answers, ${done.questions} questions, ${done.deleted} old rows deleted`);
		} catch (e: any) {
			context.logger?.error?.(`[level] question stats failed: ${String(e)}`);
			await notifyAdmin(`Job thống kê câu hỏi (03:10) lỗi: ${String(e?.message || e).slice(0, 300)}. Đêm sau chạy bù phần còn lại.`).catch(() => {});
		}
	});

	// "The word in other videos": pick the lines of common words again, Mondays 03:30 Vietnam time (a few minutes
	// of database work; migration 2027-01-15)
	registerEvents.schedule('30 20 * * 0', async () => {
		await context.database.raw('SELECT word_clip_picks_rebuild()').catch((e: any) => context.logger?.error?.(`[word-clips] rebuild failed: ${String(e)}`));
	});

	// Intensive key words: lines of other videos picked ahead (migration 2027-01-19). Every 5 minutes only the words not
	// looked up yet (passages written by a script); all of them again Mondays 03:45 Vietnam time, so new videos are used
	const pickClips = (everything: boolean) => context.database.raw('SELECT il_clip_picks_rebuild(?)', [everything])
		.catch((e: any) => context.logger?.error?.(`[key-word-clips] rebuild failed: ${String(e)}`));
	registerEvents.schedule('*/5 * * * *', async () => { await pickClips(false); });
	registerEvents.schedule('45 20 * * 0', async () => { await pickClips(true); });

	// Admin Dashboard: count the last 3 days again, 02:15 Vietnam time (migration 2027-01-16)
	registerEvents.schedule('15 19 * * *', async () => {
		await context.database.raw('SELECT stats_catch_up(3)').catch((e: any) => context.logger?.error?.(`[dashboard] nightly count failed: ${String(e)}`));
		// Rate limit rows of callers that never came back
		await context.database.raw('DELETE FROM rate_hits WHERE until < now()').catch(() => null);
	});

	// Phong Dau: rooms past their deadline give the fees back or pay out, every 10 minutes (lib/rooms/rooms.ts)
	// Luyện cùng: rooms push their state over Directus's WebSocket (the browser sends { type: 'coop.sub', room })
	startCoopTicker(context.database, context.logger);
	action('websocket.message', ({ message, client }: any) => {
		if (message?.type === 'coop.sub' && /^[0-9a-f-]{36}$/i.test(String(message.room || ''))) coopSubscribe(context.database, client, String(message.room), Number(message.since) || 0, message.lang).catch(() => null);
		else if (message?.type === 'coop.unsub') coopDrop(client);
	});
	action('websocket.close', ({ client }: any) => coopDrop(client));
	registerEvents.schedule('*/10 * * * *', async () => { await sweepCoop(context.database).catch(() => 0); await sweepRooms(context.database).catch((e: any) => context.logger?.warn?.(`[rooms] sweep failed: ${String(e)}`)); });

	// An order marked paid (by hand in the admin, or by a webhook): its Kim cương are paid once
	action('purchase_histories.items.update', async (meta) => {
		if (meta.payload && meta.payload.status === 'published' && meta.keys?.length) {
			for (const id of meta.keys.map(String)) {
				await creditCoinOrder(context.database, id).catch((error: any) =>
					context.logger?.error(`[gems] Credit of order ${id} failed: ${String(error)}`));
				await recordConversion(id, context).catch((error: any) =>
					context.logger?.error(`[referral] Conversion of order ${id} failed: ${String(error)}`));
			}
		}
		// Order refunded by hand (bank transfer): its commission no longer counts
		if (meta.payload && meta.payload.status === 'refunded' && meta.keys?.length) {
			await voidConversion(context.database, meta.keys.map(String)).catch(() => {});
		}
	});

	// A published lesson must keep a Step 1 clip, else the site hides it
	registerLessonReadyCheck(registerEvents);
	registerLessonTextCase(registerEvents);
	// Content editors: own lessons only, never the premium status (see the migration too)
	registerEditorScope(registerEvents);

	// The author of a lesson never changes (editors' numbers on /admin/lessons count on it)
	filter('listening_lessons.items.update', (payload: any) => {
		if (payload && typeof payload === 'object') delete payload.user_created;
		return payload;
	});

	// New lesson: short_id (URL), a unique slug from its text, last place in its skill, and
	// who made it (the signed-in account, whatever the request says)
	filter('listening_lessons.items.create', async (payload: any, _meta, hookContext) => {
		const db = hookContext.database;
		payload.user_created = hookContext.accountability?.user ?? null;
		if (!payload.short_id) {
			const { nanoid } = await import('nanoid');
			payload.short_id = nanoid(8);
		}
		if (typeof payload.text === 'string' && payload.text.trim() && !payload.slug) {
			const base = payload.text.trim().toLowerCase()
				.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
				.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'lesson';
			let slug = base;
			for (let n = 1; await db('listening_lessons').where('slug', slug).first('id'); n++) slug = `${base}-${n}`;
			payload.slug = slug;
		}
		const skillId = typeof payload.skill_id === 'object' ? payload.skill_id?.id : payload.skill_id;
		if (payload.sort == null && skillId) {
			const row = await db('listening_lessons').where('skill_id', skillId).max('sort as max').first();
			payload.sort = (Number(row?.max) || 0) + 1;
		}
		return payload;
	});
});
