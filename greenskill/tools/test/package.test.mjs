// The packaged zip must work on its own inside an unrelated repository.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../package.sh', import.meta.url));

test('package.sh zip installs as greenskill-analyser and scans a foreign repo', (t) => {
  const work = mkdtempSync(join(tmpdir(), 'gs-pkg-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const zip = execFileSync('bash', [script, join(work, 'dist')], { encoding: 'utf8' }).trim();
  const repo = join(work, 'repo');
  execFileSync('mkdir', ['-p', join(repo, '.claude/skills')]);
  execFileSync('unzip', ['-q', zip, '-d', join(repo, '.claude/skills')]);
  const skill = join(repo, '.claude/skills/greenskill-analyser');
  assert.match(readFileSync(join(skill, 'SKILL.md'), 'utf8'), /^name: greenskill-analyser$/m);
  writeFileSync(join(repo, 'app.py'), 'out = ""\nfor x in items:\n    out = out + str(x)\n');
  const gs = (...args) => spawnSync(process.execPath, [join(skill, 'scripts/gs.mjs'), ...args],
    { cwd: repo, encoding: 'utf8' });
  const scan = gs('scan', '.', '--json');
  assert.equal(scan.status, 0, scan.stderr);
  const report = JSON.parse(scan.stdout);
  assert.deepEqual(report.findings.map((f) => [f.file, f.rule]), [['app.py', 'py.concat-loop']]);
  assert.equal(gs('rules', '--json').status, 0);
  const help = gs('bench', '--help');
  assert.equal(help.status, 0, help.stderr);
});
