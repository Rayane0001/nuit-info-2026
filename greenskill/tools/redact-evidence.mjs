#!/usr/bin/env node
// Redacts personal filesystem paths from published evidence, and proves that the redacted
// evidence equals the 4c01ed2 originals after the same mechanical replacement.
//   node greenskill/tools/redact-evidence.mjs --apply   rewrite greenskill/docs/evidence in place
//   node greenskill/tools/redact-evidence.mjs --check   compare with redacted 4c01ed2 blobs
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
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

const repo = fileURLToPath(new URL('../..', import.meta.url));
const evidence = join(repo, 'greenskill/docs/evidence');
const files = (dir) => readdirSync(dir).flatMap((name) => {
  const full = join(dir, name);
  return statSync(full).isDirectory() ? files(full) : [full];
});
// Documented exceptions: national/README.md got a path-only fix after the move.
const changedOnPurpose = new Set(['national/README.md']);

const mode = process.argv[2];
if (mode === '--apply') {
  for (const file of files(evidence)) {
    if (relative(evidence, file) === 'README.md') continue; // defines the rule itself
    const before = readFileSync(file, 'utf8');
    const after = redact(before, file.endsWith('.html'));
    if (after !== before) { writeFileSync(file, after); console.log(`redacted ${relative(repo, file)}`); }
  }
} else if (mode === '--check') {
  let same = 0, compared = 0;
  const differ = [];
  for (const file of files(evidence)) {
    const rel = relative(evidence, file);
    let old;
    try {
      old = execFileSync('git', ['show', `4c01ed2:docs/greenskill/evidence/${rel}`],
        { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { continue; } // file added after 4c01ed2
    if (changedOnPurpose.has(rel)) continue;
    compared++;
    if (redact(old, file.endsWith('.html')) === readFileSync(file, 'utf8')) same++;
    else differ.push(rel);
  }
  console.log(`${same}/${compared} evidence files from 4c01ed2 identical after redaction` +
    `${differ.length ? `; differ: ${differ.join(', ')}` : ''} (excluded on purpose: ${[...changedOnPurpose].join(', ')})`);
  process.exitCode = differ.length || !compared ? 1 : 0;
} else {
  console.error('Usage: redact-evidence.mjs --apply | --check');
  process.exitCode = 1;
}
