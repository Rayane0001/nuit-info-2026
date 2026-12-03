#!/usr/bin/env node
// Redacts personal filesystem paths from published evidence, and proves that the redacted
// evidence equals the 4c01ed2 originals after the same mechanical replacement.
//   node greenskill/tools/redact-evidence.mjs --apply   rewrite greenskill/docs/evidence in place
//   node greenskill/tools/redact-evidence.mjs --check   compare with redacted 4c01ed2 blobs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const path = '[^/"\'<\\s,)]+';
// Order matters: worktree paths first (also the earlier "<home>/.ao/…" form), then any home dir.
const rules = [
  [new RegExp(`(?:/home/${path}|<home>)/\\.ao/data/worktrees/${path}/${path}`, 'g'), 'repo'],
  [new RegExp(`/home/${path}`, 'g'), 'home'],
];
export const redact = (text, html = false) => rules.reduce((out, [pattern, name]) =>
  out.replace(pattern, html ? `&lt;${name}&gt;` : `<${name}>`), text);

const oldPrefix = 'docs/greenskill/evidence/';
const newDir = 'greenskill/docs/evidence';
// Documented exception: national/README.md got a path-only fix after the move.
const changedOnPurpose = new Set(['national/README.md']);

// Starts from the baseline's file list, so a deleted or renamed original is reported, not skipped.
// Git failures (bad commit, not a repository) throw.
export function checkEvidence(repo, base = '4c01ed2') {
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const baseline = git('ls-tree', '-r', '-z', '--name-only', '--full-tree', base, '--', oldPrefix)
    .split('\0').filter(Boolean).map((file) => file.slice(oldPrefix.length));
  const result = { compared: 0, same: 0, differ: [], missing: [], excluded: [...changedOnPurpose] };
  for (const rel of baseline) {
    if (changedOnPurpose.has(rel)) continue;
    const current = join(repo, newDir, rel);
    if (!existsSync(current)) { result.missing.push(rel); continue; }
    result.compared++;
    if (redact(git('show', `${base}:${oldPrefix}${rel}`), rel.endsWith('.html')) === readFileSync(current, 'utf8')) result.same++;
    else result.differ.push(rel);
  }
  result.ok = result.compared > 0 && !result.differ.length && !result.missing.length;
  return result;
}

const files = (dir) => readdirSync(dir).flatMap((name) => {
  const full = join(dir, name);
  return statSync(full).isDirectory() ? files(full) : [full];
});

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = fileURLToPath(new URL('../..', import.meta.url));
  const evidence = join(repo, newDir);
  const mode = process.argv[2];
  if (mode === '--apply') {
    for (const file of files(evidence)) {
      if (relative(evidence, file) === 'README.md') continue; // defines the rule itself
      const before = readFileSync(file, 'utf8');
      const after = redact(before, file.endsWith('.html'));
      if (after !== before) { writeFileSync(file, after); console.log(`redacted ${relative(repo, file)}`); }
    }
  } else if (mode === '--check') {
    const r = checkEvidence(repo);
    console.log(`${r.same}/${r.compared} evidence files from 4c01ed2 identical after redaction` +
      `${r.differ.length ? `; differ: ${r.differ.join(', ')}` : ''}` +
      `${r.missing.length ? `; missing: ${r.missing.join(', ')}` : ''} (excluded on purpose: ${r.excluded.join(', ')})`);
    process.exitCode = r.ok ? 0 : 1;
  } else {
    console.error('Usage: redact-evidence.mjs --apply | --check');
    process.exitCode = 1;
  }
}
