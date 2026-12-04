/**
 * Runs before every build (package.json "build" / "dev"): writes src/generated/buildInfo.ts with the git commit the
 * extension is built from and the list of database/deploy/migration-order.txt, for GET /v1/version.
 * The generated file is not committed (.gitignore).
 */
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const git = (args) => {
	try { return execSync(`git ${args}`, { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
};

let order = [];
try {
	order = readFileSync(resolve(repo, 'database/deploy/migration-order.txt'), 'utf8')
		.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
} catch { /* no list: the endpoint shows none pending */ }

const info = {
	commit: git('rev-parse --short HEAD') || 'unknown',
	branch: git('rev-parse --abbrev-ref HEAD') || null,
	/** Uncommitted changes in the extension or the migrations when it was built */
	dirty: git('status --porcelain -- extensions/custom/src database/migrations') !== '',
	built_at: new Date().toISOString(),
	migrations: order,
};

const out = resolve(here, '../src/generated/buildInfo.ts');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `// Written by scripts/build-info.mjs at build time. Do not edit, not committed.\nexport const BUILD_INFO = ${JSON.stringify(info, null, '\t')} as const;\n`);
console.log(`build-info: ${info.commit}${info.dirty ? ' (dirty)' : ''}, ${order.length} migrations listed`);
