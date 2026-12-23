import { createHash } from 'node:crypto';
import type { Cover } from './burnedSubs';
import type { GistPoint } from './ilNotes';
import type { Trap } from './intensive';

export type IlDeliveredSentence = {
    id: string;
    lesson_id: string;
    n: number;
    text: string;
    start_ms: number;
    end_ms: number;
    part: number;
    sub: string | null;
    traps: Trap[];
    key_words: string[];
    /** Read by the ability evidence only (never sent to the learner); older versions lack them and fall back to the live sentence */
    wpm?: number | null;
    accent?: string | null;
};

export type IlDeliveredContent = {
    video_id: string;
    start: number;
    end: number;
    burned_subs: Cover;
    gist: { prompt: string | null; options: string[]; answer: number; explain: string | null; sentences: number[] };
    sentences: IlDeliveredSentence[];
    /** Self-review mode (lib/ilNotes.ts): there = this go writes notes and reviews by itself. Absent = the usual flow */
    points?: GistPoint[];
    lesson?: { accent: string | null; level9: number | null };
};

export async function bindIlVersion(trx: any, attemptId: string, content: IlDeliveredContent) {
    const serialized = JSON.stringify(content);
    const hash = createHash('sha256').update(serialized).digest('hex');
    await trx('il_delivered_versions').insert({ hash, content: serialized }).onConflict('hash').ignore();
    await trx('il_attempt_versions').insert({ attempt_id: attemptId, version_hash: hash });
}

export async function ilVersionOf(db: any, attemptId: string): Promise<IlDeliveredContent | null> {
    const row = await db('il_attempt_versions as av').join('il_delivered_versions as v', 'v.hash', 'av.version_hash')
        .where('av.attempt_id', attemptId).first('v.content');
    return row?.content ?? null;
}
