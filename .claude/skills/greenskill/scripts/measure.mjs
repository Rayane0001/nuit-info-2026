import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

function median(values) {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function benchOne(fn, runs, warmup) {
	for (let i = 0; i < warmup; i++) await fn();
	const times = [];
	const heaps = [];
	for (let i = 0; i < runs; i++) {
		if (typeof globalThis.gc === 'function') globalThis.gc();
		const heapBefore = process.memoryUsage().heapUsed;
		const t0 = performance.now();
		await fn();
		const elapsed = performance.now() - t0;
		const heapAfter = process.memoryUsage().heapUsed;
		times.push(elapsed);
		heaps.push(heapAfter - heapBefore);
	}
	return {
		medianMs: Number(median(times).toFixed(3)),
		heapDeltaBytes: Math.round(median(heaps))
	};
}

export async function measure(beforeFn, afterFn, runs = 30) {
	if (typeof beforeFn !== 'function' || typeof afterFn !== 'function') {
		throw new Error('Both modules must export a default function.');
	}
	if (!Number.isInteger(runs) || runs < 1) {
		throw new Error(`Invalid run count: ${runs}`);
	}
	const warmup = Math.min(3, Math.max(1, Math.floor(runs / 5)));
	const before = await benchOne(beforeFn, runs, warmup);
	const after = await benchOne(afterFn, runs, warmup);
	const gainPct =
		before.medianMs > 0
			? Number((((before.medianMs - after.medianMs) / before.medianMs) * 100).toFixed(2))
			: 0;
	return { runs, warmup, before, after, gainPct };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [beforePath, afterPath, runsArg] = process.argv.slice(2);
	if (!beforePath || !afterPath) {
		console.error('Usage: node measure.mjs <before.mjs> <after.mjs> [runs]');
		process.exit(1);
	}
	const runs = runsArg === undefined ? 30 : Number.parseInt(runsArg, 10);
	const beforeMod = await import(pathToFileURL(resolve(beforePath)).href);
	const afterMod = await import(pathToFileURL(resolve(afterPath)).href);
	const report = await measure(beforeMod.default, afterMod.default, runs);
	const output = {
		runs: report.runs,
		warmup: report.warmup,
		before: { file: beforePath, ...report.before },
		after: { file: afterPath, ...report.after },
		gainPct: report.gainPct
	};
	console.log(JSON.stringify(output, null, 2));
	if (report.after.medianMs >= report.before.medianMs) {
		console.error(
			`Regression or zero gain: after (${report.after.medianMs} ms) >= before (${report.before.medianMs} ms)`
		);
		process.exit(1);
	}
}
