// redact-evidence --check must start from the baseline: a deleted original or a Git error fails.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkEvidence, redact } from '../redact-evidence.mjs';

test('evidence check requires every baseline file and fails loudly on Git errors', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'gs-redact-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: repo });
  git('init', '-q');
  const old = join(repo, 'docs/greenskill/evidence');
  mkdirSync(join(old, 'demos'), { recursive: true });
  const raw = { 'demos/a.json': '{"cwd":"/home/someone/x"}', 'b.html': '<p>/home/someone</p>', 'national/README.md': 'doc' };
  mkdirSync(join(old, 'national'));
  for (const [rel, text] of Object.entries(raw)) writeFileSync(join(old, rel), text);
  git('add', '.');
  git('commit', '-qm', 'baseline');
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();
  const moved = join(repo, 'greenskill/docs/evidence');
  mkdirSync(join(moved, 'demos'), { recursive: true });
  writeFileSync(join(moved, 'demos/a.json'), redact(raw['demos/a.json']));
  writeFileSync(join(moved, 'b.html'), redact(raw['b.html'], true));
  assert.equal(redact(raw['demos/a.json']), '{"cwd":"<home>/x"}');

  const ok = checkEvidence(repo, base);
  assert.deepEqual([ok.ok, ok.same, ok.compared, ok.missing], [true, 2, 2, []]);

  rmSync(join(moved, 'b.html'));
  const missing = checkEvidence(repo, base);
  assert.deepEqual([missing.ok, missing.compared, missing.missing], [false, 1, ['b.html']]);

  writeFileSync(join(moved, 'b.html'), 'edited');
  assert.deepEqual(checkEvidence(repo, base).differ, ['b.html']);

  assert.throws(() => checkEvidence(repo, 'deadbeef'), /Command failed: git ls-tree/);
});
