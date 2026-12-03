// GreenSkill — national evidence: GET /api/registre before vs after (bounded reads).
// Runs the REAL route handler, db.ts and journal.ts of each tree against node:sqlite with the real migration.
// Usage: node --import ./register.mjs registre-bench.mjs --before DIR --after DIR [--visits 100,1000,10000] [--runs 31] [--warmup 5] [--out FILE]
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import os from 'node:os';
import { d1 } from './d1-shim.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
if (!args.before || !args.after) throw new Error('usage: --before DIR --after DIR [--visits 100,1000] [--runs 31] [--warmup 5] [--out FILE]');
const VISITS = (args.visits ?? '100,1000,10000').split(',').map(Number);
const RUNS = Number(args.runs ?? 31);
const WARMUP = Number(args.warmup ?? 5);
const JOURNAL = 20; // a handful of audit decisions, as the Récolement page produces them one click at a time
const IA_SHARE = 0.1; // assumption: AI visitors (MCP) are a minority of tickets

const mulberry32 = (a) => () => {
	a |= 0; a = (a + 0x6d2b79f5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

async function load(dir) {
	const root = resolve(dir);
	const imp = (p) => import(pathToFileURL(join(root, p)).href);
	return {
		root,
		schema: await readFile(join(root, 'migrations/0001_init.sql'), 'utf8'),
		route: await imp('src/routes/api/registre/+server.ts'),
		db: await imp('src/lib/server/db.ts'),
		journal: await imp('src/lib/server/journal.ts'),
		ledger: await imp('src/lib/ledger.ts'),
		recolement: await imp('src/lib/recolement.ts'),
		memoryIds: JSON.parse(await readFile(join(root, 'src/data/collection.json'), 'utf8')).memories.map((m) => m.id)
	};
}

/** Same ledger in both trees: deterministic ids and clock, every row written by the app's own functions. */
async function seed(tree, visits) {
	const db = d1(tree.schema);
	const rnd = mulberry32(2026);
	const realNow = Date.now, realUuid = crypto.randomUUID;
	let clock = Date.UTC(2026, 11, 3, 17, 0), n = 0;
	Date.now = () => (clock += 1000);
	crypto.randomUUID = () => `${(++n).toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`;
	try {
		for (let v = 0; v < visits; v++) {
			const t = await tree.db.createTicket(db.api, rnd() < IA_SHARE ? 'ia' : 'humain');
			for (let jeton = 1; jeton <= 3; jeton++)
				await tree.db.placeMise(db.api, { ticket: t.id, jeton, memory: tree.memoryIds[Math.floor(rnd() * tree.memoryIds.length)] });
		}
		const refs = db.raw.prepare('SELECT ticket_id, jeton FROM mises ORDER BY rowid LIMIT ?').all(JOURNAL);
		for (const [i, r] of refs.entries())
			await tree.journal.appendJournal(db.api, { mise_ref: `${r.ticket_id}:${r.jeton}`, decision: i % 3 ? 'acceptee' : 'a_verifier', motif: 'doublon-reseau' });
	} finally {
		Date.now = realNow;
		crypto.randomUUID = realUuid;
	}
	return db;
}

/** What the Récolement page computes and shows from the response, per tree's own page logic. */
function view(tree, kind, data) {
	const { tally, countsOf } = tree.ledger;
	const { replayDoubleCount, countAVerifier } = tree.recolement;
	if (kind === 'before') {
		const raw = tally(countsOf(data.mises), tree.memoryIds);
		return { raw, total: raw.total, latest: data.mises.slice(-10).reverse(), replay: replayDoubleCount(data.mises, tree.memoryIds), toVerify: countAVerifier(data.journal), journal: data.journal };
	}
	const raw = tally(data.counts, tree.memoryIds);
	return { raw, total: raw.total, latest: data.latest, replay: replayDoubleCount(data.counts, data.first, tree.memoryIds), toVerify: countAVerifier(data.journal), journal: data.journal };
}

async function sample(tree, kind, db) {
	db.reset();
	globalThis.__GS_ENV = { DB: db.api };
	const c0 = process.cpuUsage(), t0 = performance.now();
	const res = await tree.route.GET({});
	const body = await res.text();
	const serverMs = performance.now() - t0, serverCpuMs = (process.cpuUsage(c0).user + process.cpuUsage(c0).system) / 1000;
	if (res.status !== 200) throw new Error(`${kind}: HTTP ${res.status} ${body}`);
	const t1 = performance.now();
	const v = view(tree, kind, JSON.parse(body));
	const clientMs = performance.now() - t1;
	const { sql, ...counters } = db.stats;
	return { serverMs, serverCpuMs, clientMs, bytes: Buffer.byteLength(body), ...counters, sql: [...sql], view: JSON.stringify(v) };
}

const stats = (xs) => {
	const s = [...xs].sort((a, b) => a - b);
	const q = (p) => { const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
	return { median: q(0.5), p25: q(0.25), p75: q(0.75), iqr: q(0.75) - q(0.25), min: s[0], max: s.at(-1), n: s.length };
};

const trees = { before: await load(args.before), after: await load(args.after) };
const out = {
	schema: 'greenskill.national-bench/1',
	name: 'GET /api/registre — lectures bornées',
	env: { node: process.version, os: `${os.type()} ${os.release()}`, arch: os.arch(), cpuModel: os.cpus()[0]?.model, cpus: os.cpus().length, date: new Date().toISOString() },
	method: { runs: RUNS, warmup: WARMUP, interleaved: true, journalEntries: JOURNAL, iaShare: IA_SHARE, misesPerVisit: 3, roots: { before: trees.before.root, after: trees.after.root } },
	sizes: []
};

for (const visits of VISITS) {
	const dbs = { before: await seed(trees.before, visits), after: await seed(trees.after, visits) };
	const samples = { before: [], after: [] };
	for (let i = 0; i < WARMUP + RUNS; i++)
		for (const kind of i % 2 ? ['after', 'before'] : ['before', 'after']) {
			const s = await sample(trees[kind], kind, dbs[kind]);
			if (i >= WARMUP) samples[kind].push(s);
		}
	const equivalent = samples.before.every((b, i) => b.view === samples.after[i].view);
	const summary = (kind) => {
		const xs = samples[kind];
		const one = (k) => { const v = new Set(xs.map((s) => s[k])); if (v.size !== 1) throw new Error(`${kind}.${k} not deterministic`); return [...v][0]; };
		return {
			counts: Object.fromEntries(['bytes', 'queries', 'rowsReturned', 'fullscanStep', 'sort', 'vmStep'].map((k) => [k, one(k)])),
			sql: xs[0].sql,
			timing: { serverMs: stats(xs.map((s) => s.serverMs)), serverCpuMs: stats(xs.map((s) => s.serverCpuMs)), clientMs: stats(xs.map((s) => s.clientMs)) }
		};
	};
	const r = { visits, mises: visits * 3, equivalent, before: summary('before'), after: summary('after') };
	out.sizes.push(r);
	const b = r.before, a = r.after;
	console.log(`${visits} visites (${r.mises} mises) équivalent=${equivalent}`);
	console.log(`  octets ${b.counts.bytes} → ${a.counts.bytes} | lignes renvoyées ${b.counts.rowsReturned} → ${a.counts.rowsReturned} | fullscanStep ${b.counts.fullscanStep} → ${a.counts.fullscanStep} | tris ${b.counts.sort} → ${a.counts.sort}`);
	console.log(`  serveur ms médiane ${b.timing.serverMs.median.toFixed(3)} [IQR ${b.timing.serverMs.iqr.toFixed(3)}] → ${a.timing.serverMs.median.toFixed(3)} [IQR ${a.timing.serverMs.iqr.toFixed(3)}] | client ms ${b.timing.clientMs.median.toFixed(3)} → ${a.timing.clientMs.median.toFixed(3)}`);
	if (!equivalent) process.exitCode = 3;
}
if (args.out) await writeFile(args.out, JSON.stringify(out, null, '\t') + '\n');
