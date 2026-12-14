/**
 * LOCAL ONLY: make the running API think today is another weekday of this week, to try the week schedule.
 *
 *   node database/tools/dev_day.mjs t3     (t2 … t7, cn)
 *   node database/tools/dev_day.mjs off    real today again; sessions made for later days are deleted
 *
 * It edits the built extension (extensions/custom/dist/api.js), never the source: `npm run build` also undoes it.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../../extensions/custom/dist/api.js', import.meta.url));
const DAYS = ['t2', 't3', 't4', 't5', 't6', 't7', 'cn'];
const want = (process.argv[2] || '').toLowerCase();
if (want !== 'off' && !DAYS.includes(want)) {
	console.error('Dùng: node database/tools/dev_day.mjs t2|t3|t4|t5|t6|t7|cn|off');
	process.exit(1);
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const index = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
const offset = want === 'off' ? 0 : DAYS.indexOf(want) - index;

// vnDay() as the build writes it (src/lib/days.ts), patched or not
const vnDay = /(\(([\w$]+)=new Date\)=>new Intl\.DateTimeFormat\("en-CA",\{timeZone:[\w$]+\}\)\.format\()(?:new Date\(\+\2\+-?\d+\*864e5\)|\2)\)/g;
const code = readFileSync(file, 'utf8');
if ((code.match(vnDay) || []).length !== 1) {
	console.error('Không tìm thấy hàm vnDay trong dist/api.js. Chạy `npm run build` rồi thử lại.');
	process.exit(1);
}
writeFileSync(file, code.replace(vnDay, (_, head, d) => `${head}${offset ? `new Date(+${d}+${offset}*864e5)` : d})`));

if (want === 'off') {
	execFileSync('docker', ['exec', 'map-listening-db', 'psql', '-U', 'postgres', '-d', 'map-listening', '-c',
		`DELETE FROM plan_sessions WHERE day > '${today}'`], { stdio: 'inherit' });
}
execFileSync('docker', ['restart', 'map-listening-api'], { stdio: 'inherit' });
console.log(offset ? `Server đang coi hôm nay là ${want.toUpperCase()} (lệch ${offset} ngày). Đợi vài giây rồi tải lại trang.` : 'Đã trở về ngày thật.');
