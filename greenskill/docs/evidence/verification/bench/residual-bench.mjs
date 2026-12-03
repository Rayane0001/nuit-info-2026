// Verifies the "not corrected" national findings by measuring the real e5e31e3 code paths.
// Usage: node --import ./register.mjs residual-bench.mjs --root <e5e31e3 tree> [--runs 31] [--out FILE]
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import os from 'node:os';
import { d1 } from './d1-shim.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
if (!args.root) throw new Error('usage: --root DIR [--runs 31] [--out FILE]');
const root = resolve(args.root);
const RUNS = Number(args.runs ?? 31);
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const route = await imp('src/routes/api/registre/+server.ts');
const db = await imp('src/lib/server/db.ts');
const journal = await imp('src/lib/server/journal.ts');
const ledger = await imp('src/lib/ledger.ts');
const clock = await imp('src/lib/clock.ts');
const boutique = await imp('src/lib/boutique.ts');
const memoryIds = JSON.parse(await readFile(join(root, 'src/data/collection.json'), 'utf8')).memories.map((m) => m.id);
const schema = await readFile(join(root, 'migrations/0001_init.sql'), 'utf8');

const stats = (xs) => {
	const s = [...xs].sort((a, b) => a - b);
	const q = (p) => { const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
	return { median: q(0.5), p25: q(0.25), p75: q(0.75), iqr: q(0.75) - q(0.25), min: s[0], max: s.at(-1), n: s.length };
};
const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const out = { schema: 'greenskill.national-residual/1', root, runs: RUNS, env: { node: process.version, cpuModel: os.cpus()[0]?.model, date: new Date().toISOString() } };

// 1. journal.ts:9 readJournal — the journal grows with every POST /api/registre (format-checked mise_ref only).
out.journal = [];
for (const entries of [20, 1000, 10000]) {
	const j = d1(schema);
	const realNow = Date.now;
	let clockMs = Date.UTC(2026, 11, 3);
	Date.now = () => (clockMs += 1000);
	try {
		for (let i = 0; i < entries; i++)
			await journal.appendJournal(j.api, { mise_ref: `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000:1`, decision: i % 3 ? 'acceptee' : 'a_verifier', motif: 'double-clic' });
	} finally { Date.now = realNow; }
	globalThis.__GS_ENV = { DB: j.api };
	const server = [], client = [];
	let bytes, rows, broken;
	for (let r = 0; r < RUNS + 3; r++) {
		j.reset();
		let body;
		const s = await time(async () => { body = await (await route.GET({})).text(); });
		const data = JSON.parse(body);
		const c = await time(async () => { broken = await ledger.firstBroken(data.journal); });
		if (r >= 3) { server.push(s); client.push(c); }
		bytes = Buffer.byteLength(body); rows = j.stats.rowsReturned;
	}
	if (broken !== -1) throw new Error(`chain broken at ${broken}`);
	out.journal.push({ entries, responseBytes: bytes, rowsReturned: rows, serverMs: stats(server), clientFirstBrokenMs: stats(client) });
	console.log(`journal ${entries}: ${bytes} B, ${rows} rows, server ${stats(server).median.toFixed(2)} ms, client chain check ${stats(client).median.toFixed(2)} ms`);
}

// 2. clock.ts:27 aliveAfter — loop bound is floor(elapsed / TICK_MS): does work grow with the ticket's age?
out.clock = [];
const ages = { '1 min': 60e3, '1 h': 3.6e6, '1 jour': 8.64e7, '1 an': 3.15576e10, '100 ans': 3.15576e12 };
for (const [label, ms] of Object.entries(ages))
	for (const jetons of [{}, { [memoryIds[0]]: 3 }]) {
		// Each loop pass removes one memory or breaks: removals = passes that did work (+1 final null check).
		const removed = memoryIds.length - clock.aliveAfter(ms, memoryIds, jetons).length;
		const xs = [];
		for (let r = 0; r < RUNS; r++) {
			const t = performance.now();
			for (let k = 0; k < 10000; k++) clock.aliveAfter(ms, memoryIds, jetons);
			xs.push((performance.now() - t) / 10000 * 1000);
		}
		out.clock.push({ age: label, elapsedMs: ms, jetons, removed, loopUpperBound: Math.floor(ms / clock.TICK_MS), usPerCall: stats(xs) });
		console.log(`aliveAfter ${label} jetons=${JSON.stringify(jetons)}: ${removed} removals (loop bound ${Math.floor(ms / clock.TICK_MS)}), ${stats(xs).median.toFixed(3)} µs/call`);
	}

// 3. catalogue.ts:6 — regex + normalize run at module load (build/prerender and each Worker isolate serving /api/boutique).
out.catalogue = [];
for (const slug of ['velo-gravel', 'chaussettes']) {
	const text = await readFile(join(root, `src/data/decathlon/${slug}.json`), 'utf8');
	const path = `/src/data/decathlon/${slug}.json`;
	const regex = [], norm = [], parse = [];
	for (let r = 0; r < RUNS; r++) {
		regex.push(await time(() => path.match(/([\w-]+)\.json$/)[1]));
		let raw;
		parse.push(await time(() => { raw = JSON.parse(text); }));
		norm.push(await time(() => boutique.normalize(raw, slug)));
	}
	out.catalogue.push({ slug, jsonBytes: Buffer.byteLength(text), regexMs: stats(regex), jsonParseMs: stats(parse), normalizeMs: stats(norm) });
	console.log(`catalogue ${slug}: ${Buffer.byteLength(text)} B JSON, regex ${stats(regex).median.toFixed(4)} ms, parse ${stats(parse).median.toFixed(2)} ms, normalize ${stats(norm).median.toFixed(2)} ms`);
}

if (args.out) await writeFile(args.out, JSON.stringify(out, null, '\t') + '\n');
