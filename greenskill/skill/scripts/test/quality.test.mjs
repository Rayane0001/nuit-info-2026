import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { languageFor } from '../lib/langs.mjs';
import { scanSource } from '../lib/scan.mjs';

const cases = {
  'array.js.fixture': 'js.find-in-loop',
  'array.ts.fixture': 'js.find-in-loop',
  'session.py': 'py.query-in-loop',
  'cache.cs': 'cs.request-in-loop',
  'query.java': 'java.query-in-loop',
  'lifetimes.c': 'c.allocation-in-loop',
  'state.svelte': 'svelte.effect-write-read',
  'predicate.sql': 'sql.unbounded-select',
};

for (const [fixture, rule] of Object.entries(cases)) {
  for (const [kind, expected] of [['positive', true], ['negative', false]]) {
    test(`quality ${fixture} ${kind}`, () => {
      const file = fixture.replace(/\.fixture$/, '');
      const source = readFileSync(new URL(`./fixtures/quality/${kind}/${fixture}`, import.meta.url), 'utf8');
      const { findings } = scanSource(source, languageFor(file), file);
      assert.equal(findings.some(hit => hit.rule === rule), expected);
    });
  }
}

test('embedded SQL stays silent when a filter is assembled at runtime', () => {
  const source = [
    'const filter = accountId ? " AND account_id = ?" : "";',
    'db.prepare(`SELECT id FROM journal WHERE 1 = 1 ${filter} ORDER BY id`);',
  ].join('\n');
  const { findings } = scanSource(source, 'typescript', 'journal.ts');
  assert.equal(findings.some(hit => hit.rule === 'sql.unbounded-select'), false);
});
