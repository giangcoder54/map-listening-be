// How fast is this machine's CPU for the kind of work the API does (JSON, strings, hashing)? Run the same command on
// two machines and divide the results. About 25 seconds, no network, no files.
import { createHash } from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

function work(ms) {
	const rows = Array.from({ length: 200 }, (_, i) => ({ id: createHash('md5').update(String(i)).digest('hex'), text: 'i think the people of this town are very kind '.repeat(3), n: i, tags: ['a', 'b'] }));
	let done = 0;
	for (const end = Date.now() + ms; Date.now() < end; done++) {
		const copy = JSON.parse(JSON.stringify(rows));
		copy.sort((a, b) => a.id.localeCompare(b.id));
		createHash('sha256').update(JSON.stringify(copy.map((r) => r.text.split(' ').filter((w) => w.length > 2).join(' ')))).digest('hex');
	}
	return done / (ms / 1000);
}

if (!isMainThread) parentPort.postMessage(work(workerData));
else {
	for (const threads of [1, 2]) {
		const rates = await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
			new Worker(new URL(import.meta.url), { workerData: 10000 }).once('message', resolve).once('error', reject);
		})));
		console.log(`${threads} thread(s): ${rates.reduce((a, b) => a + b, 0).toFixed(0)} rounds a second`);
	}
}
