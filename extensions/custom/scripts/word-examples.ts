/**
 * Look for sentences of other videos for every taught meaning heard in too few of them (lib/wordExamples.ts), for the team
 * to listen to in the admin ("Câu ở video khác"). Safe to run again: it only adds, and never brings back a refused one.
 *   npm run examples:find -- [kinds: word,phrase,...] [max senses]
 */
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { suggestExamples } from '../src/lib/wordExamples';

const modules = '/directus/node_modules/.pnpm';
const knex = createRequire(import.meta.url)(`${modules}/${readdirSync(modules).find((n) => n.startsWith('knex@'))}/node_modules/knex`);
const db = knex({ client: 'pg', connection: process.env.DB_CONNECTION_STRING, pool: { min: 1, max: 4 } });
// Pieces of sentences kept for sound practice ('chunk') are not taught as words
const kinds = (process.argv[2] || 'word,phrase,phrasal_verb,idiom').split(',');
const max = Number(process.argv[3]) || 1000;

// A word with one meaning first: its sentences cannot be about another one. Then the most common
const senses: string[] = (await db.raw(`
	SELECT s.id FROM lex_senses s JOIN lex_entries e ON e.id = s.entry_id
	WHERE e.kind = ANY(?) AND e.cefr IN ('A2', 'B1', 'B2')
		AND EXISTS (SELECT 1 FROM lex_occurrences o WHERE o.sense_id = s.id AND o.owner_type IN ('el_lesson', 'word') AND (o.owner_type = 'el_lesson' OR o.source_video_id IS NOT NULL))
		AND (SELECT count(*) FROM lex_example_checks c WHERE c.sense_id = s.id AND c.verdict IS NULL) < 2
	ORDER BY (SELECT count(*) FROM lex_senses x WHERE x.entry_id = e.id) > 1, e.freq_rank NULLS LAST, s.id LIMIT ?`, [kinds, max])).rows.map((r: any) => r.id);
let added = 0, at = 0;
await Promise.all([0, 1, 2, 3].map(async () => { while (at < senses.length) { const n = await suggestExamples(db, senses[at++]!); added += n; } }));
console.log(`${senses.length} meanings looked at, ${added} sentences added`);
await db.destroy();
