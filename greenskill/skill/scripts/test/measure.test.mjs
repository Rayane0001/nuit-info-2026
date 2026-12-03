import assert from 'node:assert/strict';
import { chmodSync, statSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { benchmark, benchExitCode, compare, parseGnuTime } from '../lib/bench.mjs';
import { commands } from '../lib/cli-measure.mjs';
import { estimateEnergy, raplDelta, readRapl } from '../lib/energy.mjs';
import { writeReport } from '../lib/report.mjs';
import { mannWhitney, stats } from '../lib/stats.mjs';
import { begin, transaction } from '../lib/tx.mjs';

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'greenskill-test-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  return root;
}

test('stats interpolate quartiles and distinguish unavailable data from zero', () => {
  assert.deepEqual(stats([4, null, 1, 3, 2]), { median: 2.5, p25: 1.75, p75: 3.25, iqr: 1.5, min: 1, max: 4, n: 4 });
  assert.equal(stats([null]).median, null);
  assert.equal(stats([0]).median, 0);
});

test('fresh module samples measure improvement and gate deep JSON equivalence', async (t) => {
  const cwd = workspace(t);
  const make = (name, wait, output) => writeFileSync(join(cwd, name),
    `let calls = 0; export default async (input) => {
      if (++calls !== 1) throw Error('Process reused');
      if (${wait} > 1) {
        const memory = Buffer.alloc(48 * 1024 * 1024, 17);
        const start = performance.now();
        while (performance.now() - start < 70) {}
        if (memory.at(-1) !== 17) throw Error('Invalid buffer');
      }
      await new Promise(resolve => setTimeout(resolve, ${wait}));
      return ${output};
    };`);
  make('before.mjs', 150, '{ data: input, other: 1 }');
  make('after.mjs', 1, '{ data: input, other: 1 }');
  make('different.mjs', 1, '{ data: null }');
  const options = { cwd, before: 'before.mjs', after: 'after.mjs', runs: 5, warmup: 1, input: '{"nested":[1,2]}' };
  const good = await benchmark(options);
  assert.equal(good.equivalent, true);
  assert.equal(good.significance.metrics.wallMs, 'improved');
  assert.equal(good.verdict, 'improved');
  assert.equal(benchExitCode(good.verdict), 0);
  assert.equal(good.metrics.before.maxRssKb.n, 5);
  assert.ok(good.metrics.before.maxRssKb.min > 0);
  const bad = await benchmark({ ...options, after: 'different.mjs', runs: 1, warmup: 0 });
  assert.equal(bad.verdict, 'not-equivalent');
  assert.equal(benchExitCode(bad.verdict), 3);
});

const nodeCommand = (code) => [process.execPath, '-e', code];

test('command benchmark improves wall time, compares raw stdout and accepts an argv manifest', async (t) => {
  const cwd = workspace(t);
  const path = join(cwd, 'demo.json');
  const text = 'literal ; $(unused) <>';
  const before = nodeCommand(`
    const memory = Buffer.alloc(64 * 1024 * 1024, 17);
    const start = performance.now();
    while (performance.now() - start < 120) {}
    if (memory.at(-1) !== 17) throw Error('Invalid buffer');
    console.log(${JSON.stringify(text)});
  `);
  const after = nodeCommand(`console.log(${JSON.stringify(text)})`);
  writeFileSync(path, JSON.stringify({ name: 'test manifest', before: { cmd: before }, after: { cmd: after },
    build: [nodeCommand("require('node:fs').appendFileSync('build-count', '1')")],
    runs: 5, warmup: 1, timeoutMs: 2000 }));
  const result = await benchmark({ manifest: path });
  assert.equal(result.commands.cwd, cwd);
  assert.equal(readFileSync(join(cwd, 'build-count'), 'utf8'), '1');
  assert.equal(result.equivalent, true);
  assert.equal(result.significance.metrics.wallMs, 'improved');
  assert.equal(result.verdict, 'improved', JSON.stringify(result.significance));
  if (result.sampler) {
    assert.ok(result.metrics.before.maxRssKb.min > 0);
    assert.ok(result.metrics.before.cpuMs.min >= 0);
  } else assert.equal(result.metrics.before.maxRssKb.median, null);
  const changed = await benchmark({ 'cmd-before': JSON.stringify(after),
    'cmd-after': JSON.stringify(nodeCommand("process.stdout.write('different')")), runs: 1, warmup: 0 });
  assert.equal(changed.verdict, 'not-equivalent');
  await assert.rejects(benchmark({ 'cmd-before': JSON.stringify(before), 'cmd-after': JSON.stringify(after),
    runs: 1, warmup: 0, 'timeout-ms': 30 }), /Timed out after 30 ms/);
});

test('comparable repeated samples do not demonstrate a gain in either mode', async (t) => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'same.mjs'), 'export default () => [1, 2]');
  const command = JSON.stringify(nodeCommand('console.log(42)'));
  const samples = { runs: 23, warmup: 0 };
  for (const options of [{ cwd, before: 'same.mjs', after: 'same.mjs' },
    { 'cmd-before': command, 'cmd-after': command }]) {
    const result = await benchmark({ ...options, ...samples });
    assert.equal(result.verdict, 'no-gain', JSON.stringify(result.significance));
    assert.equal(benchExitCode(result.verdict), 2);
  }
});

test('transaction diffs and restores exact bytes, retaining rejected versions', (t) => {
  const root = workspace(t);
  const file = join(root, 'a.js');
  const other = join(root, 'unrelated.js');
  const unchanged = join(root, 'unchanged.js');
  const old = Buffer.from('line 1\r\nline 2\r\n');
  const edited = Buffer.from('line 1\r\nnew line');
  writeFileSync(file, old);
  writeFileSync(other, 'keep');
  writeFileSync(unchanged, 'keep too');
  const { id } = begin(['a.js', unchanged], { root, label: 'trial' });
  assert.equal(readFileSync(join(root, '.greenskill', '.gitignore'), 'utf8'), '*\n');
  writeFileSync(file, edited);
  assert.deepEqual(transaction('status', id, { root }).files.map(({ path, status }) => ({ path, status })), [
    { path: 'a.js', status: 'changed' }, { path: 'unchanged.js', status: 'unchanged' }
  ]);
  const patch = transaction('diff', id, { root });
  assert.match(patch, /@@ -1,2 \+1,2 @@\n line 1\r\n-line 2\r\n\+new line\n\\ No newline at end of file/);
  const result = transaction('rollback', id, { root });
  assert.deepEqual(readFileSync(file), old);
  assert.equal(readFileSync(result.patch, 'utf8'), patch);
  assert.equal(readFileSync(other, 'utf8'), 'keep');
  assert.equal(readFileSync(unchanged, 'utf8'), 'keep too');
  assert.equal(transaction('status', id, { root }).state, 'rolled-back');
});

test('transactions refuse out-of-root files, symlinks, and rollback after deletion', (t) => {
  const root = workspace(t);
  const outside = join(workspace(t), 'outside');
  const local = join(root, 'local');
  writeFileSync(local, 'original');
  writeFileSync(outside, 'outside');
  assert.throws(() => begin([outside], { root }), /outside transaction scope/);
  symlinkSync(outside, join(root, 'link'));
  symlinkSync(dirname(outside), join(root, 'directory-link'));
  assert.throws(() => begin(['link'], { root }), /real regular file/);
  assert.throws(() => begin(['directory-link/outside'], { root }), /real directory/);
  const { id } = begin(['local'], { root });
  unlinkSync(local);
  assert.throws(() => transaction('rollback', id, { root }), /ENOENT/);
  symlinkSync(outside, local);
  assert.throws(() => transaction('rollback', id, { root }), /real regular file/);
  assert.equal(readFileSync(outside, 'utf8'), 'outside');
});

test('commit saves the final patch, and closes the transaction', (t) => {
  const root = workspace(t);
  const file = join(root, 'a.js');
  writeFileSync(file, '');
  const { id } = begin(['a.js'], { root });
  writeFileSync(file, 'kept\n');
  const result = transaction('commit', id, { root });
  assert.equal(result.state, 'kept');
  assert.match(readFileSync(result.patch, 'utf8'), /@@ -0,0 \+1,1 @@\n\+kept\n/);
  assert.throws(() => transaction('rollback', id, { root }), /already kept/);
});

test('reports escape findings as text and support HTML, JSON and Markdown', (t) => {
  const root = workspace(t);
  const scan = join(root, 'scan.json');
  const out = join(root, 'report');
  const message = '<script>alert("GreenSkill")</script>';
  writeFileSync(scan, JSON.stringify({ schema: 'greenskill.scan/1', findings: [{
    message, severity: 'high', resources: ['cpu'], file: 'path', line: 42, rule: 'js.test'
  }] }));
  const bench = join(root, 'bench.json');
  const values = (wallMs, cpuMs, maxRssKb) =>
    Array.from({ length: 5 }, () => ({ wallMs, cpuMs, maxRssKb, outputHash: 'equal' }));
  writeFileSync(bench, JSON.stringify({ schema: 'greenskill.bench/1',
    ...compare({ before: values(100, 80, 120), after: values(50, 20, 150) }),
    energy: { before: estimateEnergy(80, 100), after: estimateEnergy(20, 50) } }));
  writeReport({ scan, bench: [bench], out });
  const html = readFileSync(out, 'utf8');
  assert.match(html, /lang="fr"/);
  assert.match(html, /&lt;script&gt;alert\(&quot;GreenSkill&quot;\)&lt;\/script&gt;/);
  assert.match(html, /path:42/);
  assert.match(html, /Compromis/);
  assert.match(html, /Projection pour 1 000 000/);
  assert.doesNotMatch(html, /<script/);
  writeReport({ scan, bench: [bench], out, format: 'md', lang: 'en' });
  assert.match(readFileSync(out, 'utf8'), /^# GreenSkill report/);
  assert.match(readFileSync(out, 'utf8'), /Trade-offs/);
  writeReport({ scan, out, format: 'json' });
  assert.equal(JSON.parse(readFileSync(out)).scan.findings[0].message, message);
});

test('reports never render a coarse CPU counter at 0 ms as a 100 % gain', (t) => {
  const root = workspace(t);
  const scan = join(root, 'scan.json');
  const out = join(root, 'report');
  writeFileSync(scan, JSON.stringify({ schema: 'greenskill.scan/1', findings: [] }));
  const values = (wallMs, cpuMs) => Array.from({ length: 5 }, () => ({ wallMs, cpuMs, maxRssKb: 100, outputHash: 'equal' }));
  const result = compare({ before: values(260, 250), after: values(2, 0) });
  assert.equal(result.gainPct.cpuMs, 100);
  const write = (sampler) => {
    const bench = join(root, `${sampler.replace(/\W/g, '')}.json`);
    writeFileSync(bench, JSON.stringify({ schema: 'greenskill.bench/1', sampler, ...result }));
    return bench;
  };
  const cpuRow = (text) => text.split('\n').find((line) => line.startsWith('| CPU time'));
  writeReport({ scan, bench: [write('GNU time')], out, format: 'md', lang: 'en' });
  const md = readFileSync(out, 'utf8');
  assert.match(md, /CPU resolution: 10 ms — a value of 0 means &lt; 10 ms/);
  assert.match(cpuRow(md), /\| ≥ 96 \|/);
  assert.doesNotMatch(cpuRow(md), /\| 100 \|/);
  writeReport({ scan, bench: [write('GNU time')], out });
  assert.match(readFileSync(out, 'utf8'), /résolution CPU : 10 ms — une valeur 0 signifie &lt; 10 ms/);
  writeReport({ scan, bench: [write('Node process.resourceUsage')], out, format: 'md', lang: 'en' });
  assert.match(cpuRow(readFileSync(out, 'utf8')), /\| 100 \|/);
});

test('trade-offs use the primary metric, tolerance and equivalence gate', () => {
  const values = (wallMs, cpuMs, maxRssKb, outputHash = 'equal') =>
    Array.from({ length: 5 }, () => ({ wallMs, cpuMs, maxRssKb, outputHash }));
  const samples = { before: values(100, 80, 120), after: values(50, 20, 150) };
  const result = compare(samples);
  assert.equal(result.verdict, 'trade-off');
  assert.equal(benchExitCode(result.verdict), 4);
  assert.deepEqual(result.perMetric, { wallMs: 'improved', cpuMs: 'improved', maxRssKb: 'regressed' });
  assert.deepEqual(result.tradeOffs, [{ metric: 'maxRssKb', deltaPct: 25, deltaAbs: 30, unit: 'KiB' }]);
  assert.equal(compare(samples, 'cpuMs', 25).verdict, 'improved');
  assert.equal(compare(samples, 'maxRssKb').verdict, 'regressed');
  assert.equal(compare({ ...samples, after: values(50, 20, 150, 'different') }).verdict, 'not-equivalent');
  const fallback = compare({ before: values(100, null, 120), after: values(50, null, 120) });
  assert.equal(fallback.primary, 'wallMs');
  assert.equal(fallback.perMetric.maxRssKb, 'unchanged');
  assert.equal(fallback.verdict, 'improved');
});

test('a CPU rise within counter resolution next to a wall gain is disclosed, not hidden', (t) => {
  const values = (wallMs, cpuMs) => Array.from({ length: 7 }, () => ({ wallMs, cpuMs, maxRssKb: 100, outputHash: 'equal' }));
  const result = compare({ before: values(100, 50), after: values(50, 70) }, 'wallMs', 5, 3, { cpuMs: 20 });
  assert.equal(result.verdict, 'improved');
  assert.equal(result.perMetric.cpuMs, 'within-resolution');
  assert.equal(result.gainPct.cpuMs, -40);
  const root = workspace(t);
  const scan = join(root, 'scan.json');
  const bench = join(root, 'bench.json');
  const out = join(root, 'report.md');
  writeFileSync(scan, JSON.stringify({ schema: 'greenskill.scan/1', findings: [] }));
  writeFileSync(bench, JSON.stringify({ schema: 'greenskill.bench/1', sampler: 'GNU time', ...result }));
  writeReport({ scan, bench: [bench], out, format: 'md', lang: 'en' });
  const cpuRow = readFileSync(out, 'utf8').split('\n').find((line) => line.startsWith('| CPU time'));
  assert.match(cpuRow, /\| -40 \|.*Difference within counter resolution/);
});

test('energy models a single vCPU, distinguishes grid factors and scales estimates', (t) => {
  const result = estimateEnergy(500, 1000);
  assert.equal(result.region, 'fr');
  assert.equal(result.kWh.status, 'estimate (sourced factors)');
  assert.equal(result.kWh.value, 2.12 / 3.6e6);
  assert.equal(result.co2eG.value, result.kWh.value * 51.9);
  assert.equal(result.per1MRuns.kWh.value, result.kWh.value * 1e6);
  assert.match(result.per1MRuns.emissionsG.status, /scaled/);
  const world = estimateEnergy(3000, 1000, {}, 'world');
  assert.equal(world.emissionsG.unit, 'gCO2');
  assert.equal(world.emissionsG.value, 3.5 / 3.6e6 * 435);
  const supplied = estimateEnergy(500, 3600000, { wattsPerCore: 50, gCO2ePerKWh: 200 });
  assert.equal(supplied.kWh.status, 'estimate (user-supplied factors)');
  assert.equal(supplied.kWh.value, 0.05);
  assert.equal(supplied.co2eG.value, 10);
  assert.equal(estimateEnergy(null, 1000).kWh.value, null);
  const counters = readRapl(join(workspace(t), 'missing'));
  assert.equal(counters, null);
  assert.equal(raplDelta(counters, counters).category, 'unavailable');
});

test('CLI validates arguments and returns a usage error code', async (t) => {
  const error = t.mock.method(console, 'error', () => {});
  assert.equal(await commands.bench(['--unknown']), 1);
  assert.equal(await commands.tx(['rollback', '../../x']), 1);
  assert.equal(await commands.report(['--scan', 'missing']), 1);
  assert.equal(error.mock.callCount(), 3);
});

test('commit refuses a tracked file changed after the benchmarked checkpoint', (t) => {
  const root = workspace(t);
  const a = join(root, 'a.js');
  writeFileSync(a, 'original');
  const { id } = begin(['a.js'], { root });
  writeFileSync(a, 'benchmarked');
  transaction('diff', id, { root });
  writeFileSync(a, 'untested later edit');
  assert.throws(() => transaction('commit', id, { root }), /changed since the last checkpoint.*a.js/);
  assert.equal(readFileSync(a, 'utf8'), 'untested later edit');
  assert.equal(transaction('status', id, { root }).state, 'open');
  assert.equal(transaction('commit', id, { root }).state, 'kept');
});

test('transaction holds paths, restores chmod-only edits and rejects stale checkpoints', (t) => {
  const root = workspace(t);
  const a = join(root, 'a.js');
  const b = join(root, 'b.js');
  writeFileSync(a, 'first');
  writeFileSync(b, 'second');
  chmodSync(a, 0o644);
  const { id } = begin(['a.js', 'b.js'], { root });
  assert.throws(() => begin(['a.js'], { root }), new RegExp(id));
  chmodSync(a, 0o755);
  assert.equal(transaction('status', id, { root }).files[0].status, 'changed');
  assert.match(transaction('diff', id, { root }), /old mode 100644\nnew mode 100755/);
  writeFileSync(b, 'later edit');
  assert.throws(() => transaction('rollback', id, { root }), /changed since the last checkpoint.*b.js/);
  assert.equal(statSync(a).mode & 0o777, 0o755);
  assert.equal(readFileSync(b, 'utf8'), 'later edit');
  transaction('status', id, { root });
  transaction('rollback', id, { root });
  assert.equal(statSync(a).mode & 0o777, 0o644);
  assert.equal(readFileSync(b, 'utf8'), 'second');
  assert.notEqual(begin(['a.js'], { root }).id, id);
});

test('benchmark verdict requires sample size, median effect, IQR separation and Mann–Whitney significance', () => {
  const values = (cpu) => cpu.map((cpuMs) => ({ cpuMs, wallMs: 100, maxRssKb: 100, outputHash: 'equal' }));
  const compareCpu = (a, b, effect) => compare({ before: values(a), after: values(b) }, 'cpuMs', 5, effect);
  const small = compareCpu([100, 100, 100, 100], [10, 10, 10, 10]);
  assert.equal(small.verdict, 'insufficient-samples');
  assert.equal(benchExitCode(small.verdict), 2);
  assert.equal(compareCpu([100, 100, 100, 100, 100], [98, 98, 98, 98, 98]).verdict, 'no-gain');
  assert.equal(compareCpu([100, 100, 100, 100, 100], [98, 98, 98, 98, 98], 2).verdict, 'improved');
  const weak = compareCpu([1, 100, 101, 102, 103], [10, 11, 12, 13, 200]);
  assert.equal(weak.verdict, 'no-gain');
  assert.ok(weak.significance.tests.cpuMs.pValue >= 0.05);
  // Identical code under GNU time: ~25 ms CPU reads 30 or 20 (10 ms counters). Seen as "improved" before.
  const ticks = (a, b, delta) => compare({ before: values(a), after: values(b) }, 'cpuMs', 5, 3, { cpuMs: delta });
  assert.equal(compareCpu(Array(7).fill(30), Array(7).fill(20)).verdict, 'improved');
  assert.equal(ticks(Array(7).fill(30), Array(7).fill(20), 20).verdict, 'no-gain');
  assert.equal(ticks(Array(7).fill(40), Array(7).fill(20), 20).verdict, 'no-gain');
  assert.equal(ticks(Array(7).fill(20), Array(7).fill(40), 20).verdict, 'no-gain');
  assert.equal(ticks(Array(7).fill(50), Array(7).fill(20), 20).verdict, 'improved');
  assert.equal(ticks(Array(7).fill(20), Array(7).fill(50), 20).verdict, 'regressed');
  // Exactly two ticks with nonzero user and system: float seconds made 90 - 69.99999999999999 > 20.
  const [twoTicksBefore] = parseGnuTime('0.00 0.09 1000\n');
  const [twoTicksAfter] = parseGnuTime('0.01 0.06 1000\n');
  assert.deepEqual([twoTicksBefore, twoTicksAfter], [90, 70]);
  assert.deepEqual(parseGnuTime('1.23 0.45 2048'), [1680, 2048]);
  const boundary = ticks(Array(7).fill(twoTicksBefore), Array(7).fill(twoTicksAfter), 20);
  assert.equal(boundary.perMetric.cpuMs, 'within-resolution');
  assert.equal(boundary.verdict, 'no-gain');
  const full = mannWhitney([10, 10, 10, 10, 10], [1, 1, 1, 1, 1]);
  assert.equal(full.u, 25);
  assert.ok(Math.abs(full.pValue - 0.00398) < 0.0001);
  assert.equal(mannWhitney([1, 1, 1, 1, 1], [1, 1, 1, 1, 1]).pValue, 1);
});

test('module results preserve structured values and parent wall time includes imports', async (t) => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'before.mjs'), `await new Promise(r => setTimeout(r, 80));
    export default () => [new Map([[1, 2]]), new Set([1]), new Date(0), NaN, undefined, -0];`);
  writeFileSync(join(cwd, 'after.mjs'), `export default () => [new Map([[1, 2]]), new Set([1]), new Date(0), NaN, undefined, 0];`);
  writeFileSync(join(cwd, 'invalid.mjs'), 'export default () => ({ fn() {}, symbol: Symbol() });');
  const options = { cwd, before: 'before.mjs', after: 'after.mjs', runs: 1, warmup: 0 };
  const result = await benchmark(options);
  assert.equal(result.verdict, 'not-equivalent');
  assert.ok(result.metrics.before.wallMs.min >= 80);
  assert.ok(['os', 'self-reported'].includes(result.source));
  assert.equal((await benchmark({ ...options, after: 'before.mjs' })).verdict, 'insufficient-samples');
  await assert.rejects(benchmark({ ...options, after: 'invalid.mjs' }), /result is not V8-serializable/);
  writeFileSync(join(cwd, 'bad-telemetry.mjs'), `import { writeSync } from 'node:fs';
    export default () => { writeSync(3, JSON.stringify({ outputHash: 'forged' })); return 1; };`);
  await assert.rejects(benchmark({ ...options, after: 'bad-telemetry.mjs' }), /JSON|telemetry|output hash/);
});
