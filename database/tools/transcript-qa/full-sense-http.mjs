import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request } from './full-http.mjs';

const user = '90000000-0000-4000-8000-000000000004';
const learner = 'guidelingo-full-qa-learner-fixture-only';
const bank = '90000000-0000-4000-8000-000000000042';
const river = '90000000-0000-4000-8000-000000000043';
const financialExample = '90000000-0000-4000-8000-000000000044';
const riverExample = '90000000-0000-4000-8000-000000000045';
const otherRiverExample = '90000000-0000-4000-8000-000000000046';
const save = (sense_id, occurrence_id, status = 200) => request('/words/senses', learner, { sense_id, occurrence_id }, 'POST', status);
await save(river, financialExample, 404);
const first = await save(river, riverExample);
await save(bank, financialExample);
const duplicates = await Promise.all([save(river, riverExample), save(river, otherRiverExample)]);
for (const result of duplicates) assert.deepEqual(result, first);
const counts = execFileSync('docker', [
    'compose', '-f', 'database/tools/transcript-qa/full-compose.yml', 'exec', '-T', 'db',
    'psql', '-X', '-qAt', '-U', 'full_qa', '-d', 'guidelingo_full_qa',
    '-c', `SELECT (SELECT count(*) FROM learner_sense_reviews WHERE user_id = '${user}'),
                   (SELECT count(*) FROM learner_sense_contexts WHERE user_id = '${user}');`,
], { encoding: 'utf8' }).trim();
assert.equal(counts, '2|3');
console.log('Sense reviews: one schedule per meaning, three distinct contexts, mismatched example rejected');
