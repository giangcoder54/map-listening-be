/**
 * Invite someone to your waiting room through their bell. Who can be invited: friends (user_friends) and people
 * you have been in a room with before, so a stranger can never be sent a notice.
 */
import { publicName } from '../../v1/engagementRoutes';
import { CoopError } from './coop';
import { notify } from '../notify';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SHOWN = 8;

/** A friend's room (not from the queue) that is still waiting, with the caller in it */
async function waitingRoom(db: any, userId: string, roomId: string) {
	if (!UUID.test(roomId)) throw new CoopError('NO_ROOM');
	const room = await db('coop_rooms as r').join('coop_members as m', 'm.room_id', 'r.id').where({ 'r.id': roomId, 'm.user_id': userId, 'r.status': 'waiting', 'r.auto': false }).first('r.id', 'r.mode');
	if (!room) throw new CoopError('NO_ROOM');
	return room;
}

/** Past room partners first (newest first), then friends */
async function knownPeople(db: any, userId: string): Promise<string[]> {
	const partners = await db('coop_members as mine').join('coop_members as other', 'other.room_id', 'mine.room_id')
		.where('mine.user_id', userId).whereNot('other.user_id', userId).groupBy('other.user_id').orderByRaw('max(other.joined_at) desc').limit(MAX_SHOWN).select('other.user_id as id');
	const friends = await db('user_friends').where('user_id', userId).limit(MAX_SHOWN).select('friend_id as id');
	return [...new Set<string>([...partners, ...friends].map((r: any) => r.id))].slice(0, MAX_SHOWN);
}

export async function invitees(db: any, userId: string, roomId: string) {
	await waitingRoom(db, userId, roomId);
	const ids = await knownPeople(db, userId);
	if (!ids.length) return [];
	const users = await db('directus_users').whereIn('id', ids).select('id', 'first_name', 'last_name');
	const sent = new Set((await db('notifications').whereIn('user_id', ids).where('dedupe_key', `room:${roomId}`).select('user_id')).map((r: any) => r.user_id));
	return ids.flatMap((id) => {
		const u = users.find((x: any) => x.id === id);
		return u ? [{ id, name: publicName(u.first_name, u.last_name), invited: sent.has(id) }] : [];
	});
}

export async function invite(db: any, userId: string, roomId: string, friendId: string) {
	const room = await waitingRoom(db, userId, roomId);
	if (!(await knownPeople(db, userId)).includes(friendId)) throw new CoopError('BAD_REQUEST');
	const me = await db('directus_users').where('id', userId).first('first_name', 'last_name');
	await notify(db, friendId, 'room_invite', `room:${roomId}`, { name: publicName(me?.first_name, me?.last_name), code: roomId.slice(0, 8), mode: room.mode });
	return { sent: true };
}
