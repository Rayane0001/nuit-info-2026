// Integration: each demo's baseline must trigger its declared rule and its fix must no longer trigger it
// (other rules may legitimately fire on the fix, e.g. an intentional full read; those are triaged in the demo README).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scan } from '../../../.claude/skills/greenskill/scripts/lib/scan.mjs';

const demos = fileURLToPath(new URL('../demos/', import.meta.url));
const files = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : [path];
});

for (const name of readdirSync(demos).filter((entry) => statSync(join(demos, entry)).isDirectory())) {
  test(`demo ${name}: before flagged, after free of the demo rule`, () => {
    const dir = join(demos, name);
    const { rule } = JSON.parse(readFileSync(join(dir, 'demo.json'), 'utf8'));
    const { findings } = scan([dir], { root: dir });
    const side = (prefix) => new Set(files(dir).map((path) => relative(dir, path))
      .filter((path) => path.split('/').some((part) => part.toLowerCase().startsWith(prefix)) &&
        !/(^|\/)(demo\.json|README\.md)$/.test(path) && !/\.csproj$/.test(path)));
    const before = side('before');
    const after = side('after');
    assert.ok(before.size && after.size, 'demo needs before and after sources');
    assert.ok(findings.some((f) => f.rule === rule && before.has(f.file)), `${rule} not reported on ${[...before]}`);
    assert.deepEqual(findings.filter((f) => f.rule === rule && after.has(f.file)), [], `after sources must not report ${rule}`);
  });
}
