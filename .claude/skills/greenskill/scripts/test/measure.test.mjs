import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { benchmark, benchExitCode } from '../lib/bench.mjs';
import { commands } from '../lib/cli-measure.mjs';
import { estimateEnergy, raplDelta, readRapl } from '../lib/energy.mjs';
import { writeReport } from '../lib/report.mjs';
import { stats } from '../lib/stats.mjs';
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
  make('after.mjs', 1, '{ other: 1, data: input }');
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
  assert.deepEqual(transaction('status', id, { root }).files, [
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
  writeReport({ scan, out });
  const html = readFileSync(out, 'utf8');
  assert.match(html, /lang="fr"/);
  assert.match(html, /&lt;script&gt;alert\(&quot;GreenSkill&quot;\)&lt;\/script&gt;/);
  assert.match(html, /path:42/);
  assert.doesNotMatch(html, /<script/);
  writeReport({ scan, out, format: 'md', lang: 'en' });
  assert.match(readFileSync(out, 'utf8'), /^# GreenSkill report/);
  writeReport({ scan, out, format: 'json' });
  assert.equal(JSON.parse(readFileSync(out)).scan.findings[0].message, message);
});

test('energy reports unsourced factors, reads unavailable RAPL and calculates supplied estimates', (t) => {
  assert.equal(estimateEnergy(1).kWh.status, 'unavailable: unsourced factor');
  assert.equal(estimateEnergy(1).co2eG.value, null);
  const result = estimateEnergy(3600, { wattsPerCore: 50, gCO2ePerKWh: 200 });
  assert.equal(result.kWh.status, 'estimate (user-supplied factors)');
  assert.equal(result.kWh.value, 0.05);
  assert.equal(result.co2eG.value, 10);
  assert.equal(estimateEnergy(1, { wattsPerCore: 50 }).co2eG.status, 'unavailable: unsourced factor');
  assert.equal(estimateEnergy(null, { wattsPerCore: 50 }).kWh.value, null);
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
