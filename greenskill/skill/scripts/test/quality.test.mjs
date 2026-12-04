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

test('a local execute renderer does not silence a database-backed query on the same session', () => {
  const source = [
    'class RenderSession:',
    '    def execute(self, command):',
    '        return command.render()',
    '    def query(self, sql):',
    '        return self.db.cursor().execute(sql).fetchall()',
    '',
    'def render(commands):',
    '    session = RenderSession()',
    '    for command in commands:',
    '        draw(session.execute(command))',
    '        rows = session.query("SELECT * FROM t WHERE id = " + command.id)',
  ].join('\n');
  const hits = scanSource(source, 'python', 'render.py').findings.filter(hit => hit.rule === 'py.query-in-loop');
  assert.deepEqual(hits.map(hit => hit.line), [11]);
});
