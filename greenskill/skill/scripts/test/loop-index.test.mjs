// Direct regression test of the production loop index (lib/scan.mjs loopLookup).
// Expected values are written by hand from the pre-index linear rule:
//   ranges.filter(r => r.start <= offset && r.end > offset).at(-1)
// i.e. half-open [start, end), and the LATEST range in source order wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loopLookup, scanSource } from '../lib/scan.mjs';

const at = (ranges, offset) => loopLookup(ranges)(offset)?.kind;

test('loop index: nested, adjacent half-open and same-start ranges', () => {
  const ranges = [
    { head: 0, start: 0, end: 100, kind: 'A' },     // outer
    { head: 10, start: 10, end: 50, kind: 'B' },    // nested in A
    { head: 50, start: 50, end: 80, kind: 'C' },    // adjacent to B (B.end === C.start)
    { head: 10, start: 10, end: 30, kind: 'D' },    // same start as B, listed later
    { head: 100, start: 100, end: 120, kind: 'E' }, // adjacent to A
  ];
  const expected = { [-1]: undefined, 0: 'A', 9: 'A', 10: 'D', 29: 'D', 30: 'B', 49: 'B',
    50: 'C', 79: 'C', 80: 'A', 99: 'A', 100: 'E', 119: 'E', 120: undefined };
  for (const [offset, kind] of Object.entries(expected))
    assert.equal(at(ranges, Number(offset)), kind, `offset ${offset}`);
});

test('loop index: a later outer range beats an earlier inner one (order, not depth)', () => {
  const ranges = [{ start: 0, end: 10, kind: 'inner' }, { start: 0, end: 20, kind: 'outer' }];
  assert.equal(at(ranges, 5), 'outer');
  assert.equal(at(ranges, 15), 'outer');
  assert.equal(at([], 0), undefined);
});

test('loop index through scanSource: finding on the line after a nested loop closes', () => {
  const src = 'for (const a of xs) {\n  while (more()) {\n    await fetch(a);\n  }\n  await fetch(a);\n}\n' +
    'for (const c of ys) await fetch(c);\n';
  const got = scanSource(src, 'javascript', 'x.js').findings
    .map(({ rule, line, context: { loopLine, loopKind } }) => `${rule}@${line}:${loopKind}@${loopLine}`);
  assert.deepEqual(got, [
    'js.request-in-loop@3:while@2',
    'js.await-in-loop@5:for@1',
    'js.request-in-loop@5:for@1',
    'js.await-in-loop@7:for@7',
    'js.request-in-loop@7:for@7',
  ]);
});
