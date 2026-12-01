// A slow, far network in front of the copy: every byte waits half the round trip each way, downloads share one
// narrow pipe. netlag.mjs [round-trip ms=150] [download kbit/s=1600] [upload kbit/s=750]
import { connect, createServer } from 'node:net';

const [rtt = '150', down = '1600', up = '750'] = process.argv.slice(2);
const pipe = (kbit) => ({ free: 0, perMs: Number(kbit) / 8 });
const downPipe = pipe(down), upPipe = pipe(up);

function slow(from, to, line) {
	let last = 0;
	const later = (at, run) => setTimeout(run, Math.max(0, at - Date.now()));
	from.on('data', (chunk) => {
		for (let i = 0; i < chunk.length; i += 1400) {
			const part = chunk.subarray(i, i + 1400);
			line.free = Math.max(Date.now(), line.free) + part.length / line.perMs;
			last = Math.max(last + 0.001, line.free + Number(rtt) / 2);
			later(last, () => to.writable && to.write(part));
		}
	});
	from.on('end', () => later(last + 1, () => to.end()));
	from.on('error', () => to.destroy());
}

createServer((client) => {
	const server = connect(80, process.env.TARGET || 'sim-nginx');
	slow(client, server, upPipe);
	slow(server, client, downPipe);
}).listen(8099, () => console.log(`slow network on :8099 (${rtt} ms, ${down}/${up} kbit/s)`));
