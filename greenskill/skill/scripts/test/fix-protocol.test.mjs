import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../gs.mjs', import.meta.url));

test('CLI preserves an isolated baseline, keeps a gain and rolls back a behavior change', { timeout: 20000 }, (t) => {
  const root = mkdtempSync(join(tmpdir(), 'greenskill-fix-'));
  const baseline = mkdtempSync(join(tmpdir(), 'greenskill-baseline-'));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
    rmSync(baseline, { force: true, recursive: true });
  });
  const run = (binary, argv, code = 0, cwd = root) => {
    const result = spawnSync(binary, argv, { cwd, encoding: 'utf8', timeout: 12000 });
    if (result.error) throw result.error;
    assert.equal(result.status, code, result.stderr || result.stdout);
    return result.stdout;
  };
  const gs = (args, code) => JSON.parse(run(process.execPath, [cli, ...args, '--json'], code));
  run('git', ['init', '-q']);
  const target = join(root, 'work.mjs');
  const unrelated = join(root, 'unrelated.txt');
  const slow = 'export default async () => { await new Promise(resolve => setTimeout(resolve, 220)); return 42; };\n';
  const fast = 'export default () => 42;\n';
  writeFileSync(target, slow);
  chmodSync(target, 0o644);
  writeFileSync(unrelated, 'original');
  const check = (cwd) => run(process.execPath, ['--input-type=module', '-e',
    "import work from './work.mjs'; console.log(await work());"], 0, cwd).trim();
  const verdict = (expected, code) => gs(['bench', '--before', expected, '--after', target,
    '--primary', 'wallMs', '--tolerance', '1000', '--runs', '5', '--warmup', '0'], code);
  const stage = () => {
    const { id } = gs(['tx', 'begin', 'work.mjs']);
    const [file] = gs(['tx', 'status', id]).files;
    assert.equal(file.status, 'unchanged');
    const before = join(baseline, basename(file.path));
    copyFileSync(file.snapshotPath, before);
    chmodSync(before, file.mode);
    assert.equal(check(baseline), '42');
    return { id, before };
  };

  const setupStart = performance.now();
  const accepted = stage();
  t.diagnostic(`Baseline snapshot, staging and first harness run: ${(performance.now() - setupStart).toFixed(1)} ms`);
  writeFileSync(target, fast);
  assert.match(gs(['tx', 'diff', accepted.id]).patch, /export default/);
  assert.equal(check(root), '42');
  const improved = verdict(accepted.before, 0);
  assert.equal(improved.verdict, 'improved');
  assert.equal(improved.equivalent, true);
  assert.equal(gs(['tx', 'commit', accepted.id]).state, 'kept');
  assert.equal(readFileSync(target, 'utf8'), fast);
  assert.equal(readFileSync(accepted.before, 'utf8'), slow);

  const rejected = stage();
  writeFileSync(target, 'export default () => 43;\n');
  chmodSync(target, 0o755);
  gs(['tx', 'diff', rejected.id]);
  run(process.execPath, ['--check', target]);
  writeFileSync(unrelated, 'concurrent edit');
  assert.equal(verdict(rejected.before, 3).verdict, 'not-equivalent');
  assert.equal(gs(['tx', 'rollback', rejected.id]).state, 'rolled-back');
  assert.deepEqual(readFileSync(target), Buffer.from(fast));
  assert.equal(statSync(target).mode & 0o777, statSync(rejected.before).mode & 0o777);
  assert.equal(readFileSync(unrelated, 'utf8'), 'concurrent edit');
});
