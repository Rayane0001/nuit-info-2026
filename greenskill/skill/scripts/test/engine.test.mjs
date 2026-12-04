import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { markdown, priorArt } from '../lib/format.mjs';
import { languages, languageFor, support } from '../lib/langs.mjs';
import { lex } from '../lib/lexer.mjs';
import { rules, scan, scanSource } from '../lib/scan.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skill = resolve(here, '../..');
const cli = join(skill, 'scripts', 'gs.mjs');
const run = (cwd, ...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
const invoke = (...args) => run(process.cwd(), cli, ...args);
const output = result => {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};
const fixtureRoot = { javascript: 'typescript' };
const fixtureExtension = { typescript: 'ts.fixture' };

for (const rule of rules) {
  test(rule.id, () => {
    const lang = fixtureRoot[rule.langs[0]] ?? rule.langs[0];
    const extension = fixtureExtension[lang] ?? languages[lang][0];
    const filename = `${rule.id}.${extension}`;
    for (const kind of ['positive', 'negative']) {
      const source = readFileSync(join(here, 'fixtures', lang, kind, filename), 'utf8');
      if (kind === 'positive') assert.ok(source.trim().includes('\n'), 'positive fixture must be multiline');
      const result = scanSource(source, lang, filename);
      assert.equal(result.findings.some(finding => finding.rule === rule.id), kind === 'positive');
    }
    assert.equal(rule.verified, support[lang] === 'verified');
  });
}

const jsDialects = [
  ['javascript', 'file.js', source => source],
  ['javascript', 'file.mjs', source => source],
  ['svelte', 'file.svelte', source => `<script>\n${source}\n</script>`],
];

for (const [lang, file, wrap] of jsDialects) {
  test(`shared JS rule fixtures hold in ${file}`, () => {
    assert.equal(languageFor(file), lang);
    for (const rule of rules.filter(rule => rule.id.startsWith('js.'))) {
      for (const kind of ['positive', 'negative']) {
        const original = join(here, 'fixtures', 'typescript', kind, `${rule.id}.ts.fixture`);
        const result = scanSource(wrap(readFileSync(original, 'utf8')), lang, file);
        assert.equal(result.findings.some(hit => hit.rule === rule.id), kind === 'positive', `${rule.id} ${kind}`);
      }
    }
  });
}

test('standalone JS, ESM and Svelte template fixtures exercise shared rules', () => {
  const cases = [
    ['javascript', 'await-in-loop.js.fixture', ['js.await-in-loop', 'js.request-in-loop']],
    ['javascript', 'regex-in-loop.mjs.fixture', ['js.regex-in-loop']],
    ['svelte', 'shared-rules.svelte', ['js.json-deep-clone', 'js.find-in-loop']],
  ];
  for (const [lang, file, expected] of cases) {
    for (const kind of ['positive', 'negative']) {
      const fixture = readFileSync(join(here, 'fixtures', lang, kind, file), 'utf8');
      const { findings } = scanSource(fixture, lang, file.replace(/\.fixture$/, ''));
      assert.deepEqual(findings.map(hit => hit.rule), kind === 'positive' ? expected : []);
    }
  }
});

test('catalogue is generated from current metadata', () => {
  assert.equal(readFileSync(join(skill, 'catalogue.md'), 'utf8'), markdown());
  assert.equal(new Set(rules.map(rule => rule.id)).size, rules.length);
  const ids = new Set(rules.map(rule => rule.id));
  for (const [id, { gci, match, note }] of Object.entries(priorArt.rules)) {
    assert.ok(ids.has(id) && gci.length && gci.every(code => /^GCI\d+$/.test(code)), id);
    assert.ok(match === 'equivalent' || (match === 'partial' && note), `${id}: a partial match needs a scope note`);
  }
});

test('a scan of the host repo skips the installed skill itself unless asked explicitly', () => {
  const host = dirname(skill);
  const report = scan(['.'], { root: host });
  assert.equal(report.findings.filter(f => f.file.startsWith(relative(host, skill) + '/')).length, 0);
  assert.equal(report.files.excluded['greenskill-self'], 1);
  assert.ok(scan([relative(host, skill)], { root: host }).findings.length > 0);
});

// A host repo holding a GreenSkill-shaped project at <host>/greenskill (copied skill + one demo).
function greenskillHost(t, { marker = true, packageName = 'greenskill' } = {}) {
  const host = mkdtempSync(join(tmpdir(), 'gs-host-'));
  t.after(() => rmSync(host, { recursive: true, force: true }));
  const project = join(host, 'greenskill');
  cpSync(skill, join(project, 'skill'), { recursive: true });
  writeFileSync(join(project, 'package.json'), JSON.stringify({ name: packageName }));
  if (marker) writeFileSync(join(project, '.greenskill-project'), 'greenskill-project/1\n');
  mkdirSync(join(project, 'demos'));
  const concat = 'out = ""\nfor x in items:\n    out = out + str(x)\n';
  writeFileSync(join(project, 'demos', 'before.py'), concat);
  writeFileSync(join(host, 'app.py'), concat);
  return (...args) => {
    const run = spawnSync(process.execPath, [join(project, 'skill/scripts/gs.mjs'), 'scan', ...args, '--json'],
      { cwd: host, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  };
}

test('a host-root scan skips the whole GreenSkill project, explicit targets still scan', (t) => {
  const gs = greenskillHost(t);
  const all = gs('.');
  assert.deepEqual(all.findings.map(f => f.file), ['app.py']);
  assert.equal(all.files.excluded['greenskill-self'], 1);
  assert.deepEqual(gs('greenskill/demos').findings.map(f => f.file), ['greenskill/demos/before.py']);
});

test('a package merely named greenskill, without the project marker, is scanned', (t) => {
  const gs = greenskillHost(t, { marker: false });
  assert.deepEqual(gs('.').findings.map(f => f.file), ['app.py', 'greenskill/demos/before.py']);
});

test('explicit targets are honored whatever the argument order', (t) => {
  const gs = greenskillHost(t);
  for (const args of [['.', 'greenskill/demos'], ['greenskill/demos', '.'], ['.', 'greenskill'], ['greenskill', '.']]) {
    assert.deepEqual(gs(...args).findings.map(f => f.file).sort(), ['app.py', 'greenskill/demos/before.py'], args.join(' '));
  }
});

test('CLIs run when invoked through a symlinked skill directory', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gs-link-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  symlinkSync(skill, join(dir, 'greenskill'), 'dir');
  const run = (script, ...args) => spawnSync(process.execPath, [join(dir, 'greenskill/scripts', script), ...args],
    { cwd: skill, encoding: 'utf8' });
  const rules = run('gs.mjs', 'rules', '--json');
  assert.equal(rules.status, 0, rules.stderr);
  assert.equal(JSON.parse(rules.stdout).length, 45);
  const detect = run('detect.mjs', 'scripts/test/fixtures/python/positive');
  assert.equal(detect.status, 0, detect.stderr);
  assert.ok(JSON.parse(detect.stdout).findings.length > 0);
});

test('extension detection handles uppercase and unsupported files', () => {
  for (const [lang, extensions] of Object.entries(languages)) {
    for (const ext of extensions) assert.equal(languageFor(`test.${ext.toUpperCase()}`), lang);
  }
  assert.equal(languageFor('file.txt'), null);
});

test('mask preserves UTF-16 offsets and hides comments, quotes, and nested templates', () => {
  const hidden = 'const a = `🌳 ${`nested JSON.parse(JSON.stringify(x))`}`;\n'
    + '// JSON.parse(JSON.stringify(x))\nconst b = "JSON.parse(JSON.stringify(x))";\n';
  const real = 'const result = JSON.parse(JSON.stringify(x));';
  const source = hidden + real;
  const { code } = lex(source, 'typescript');
  assert.equal(code.length, source.length);
  assert.equal(code.indexOf('JSON.parse'), source.lastIndexOf('JSON.parse'));
  assert.deepEqual(scanSource(source, 'typescript', 'file.ts').findings.map(f => f.line), [4]);
  assert.equal(scanSource('SELECT $$SELECT * FROM users$$;', 'sql', 'file.sql').findings.length, 0);
});

test('Svelte scans script and each expressions while ignoring markup and HTML comments', () => {
  const source = '<!-- <script>JSON.parse(JSON.stringify(x));</script> -->\n'
    + '<script>const rows = [];\n</script>\n'
    + '<p>JSON.parse(JSON.stringify(x))</p>\n'
    + '{#each rows as row}<p>{items.find(i => i.id === row.id)}</p>{/each}\n'
    + '<p>{items.find(i => i.id === id)}</p>';
  const { findings } = scanSource(source, 'svelte', 'file.svelte');
  assert.deepEqual(findings.map(f => [f.rule, f.line, f.context.loopKind]), [['js.find-in-loop', 5, 'foreach']]);
});

test('bounded and per-record searches stay silent', () => {
  const source = `const flags = ['a', 'b', 'c'];
const output = records.filter(record => flags.includes(record.key));
records.map(record => record.parts.find(part => part.available));
records.map(record => external.find(part => part.key === record.key));`;
  assert.deepEqual(scanSource(source, 'typescript', 'file.ts').findings.map(f => f.line), [4]);
});

test('CSS, C++ raw strings and Rust nested comments cannot produce findings', () => {
  const sources = {
    svelte: '<style>.a { content: "JSON.parse(JSON.stringify(x))" }</style>',
    cpp: 'auto text = R"raw(" void fn(std::string value) {} ")raw";',
    rust: '/* outer /* nested */ for item in items { use(item.clone()); } */',
  };
  for (const [lang, source] of Object.entries(sources)) {
    assert.deepEqual(scanSource(source, lang, 'fixture').findings, []);
  }
});

test('nested loops use innermost scope and stable IDs ignore line shifts', () => {
  const source = 'for (const x of xs) {\n  rows.map(row => db.query(row));\n}\nfetch(url);';
  const first = scanSource(source, 'typescript', 'file.ts').findings;
  const second = scanSource('\n' + source, 'typescript', 'file.ts').findings;
  assert.equal(first.length, 1);
  assert.deepEqual(first[0].context, { inLoop: true, loopLine: 2, loopKind: 'callback' });
  assert.equal(first[0].id, second[0].id);
});

test('callback arguments passed to a non-callback expression do not create loops', () => {
  const source = 'records.map(buildMapper(() => db.query(key)));';
  assert.deepEqual(scanSource(source, 'typescript', 'file.ts').findings, []);
});

test('only comments can suppress findings and rule selector is respected', () => {
  const source = 'const a = "greenskill-ignore";\nJSON.parse(JSON.stringify(x));\n'
    + '// greenskill-ignore: js.json-deep-clone\nJSON.parse(JSON.stringify(y));\n'
    + 'JSON.parse(JSON.stringify(z)); // greenskill-ignore: other.rule\n';
  const { findings, suppressed } = scanSource(source, 'javascript', 'file.js');
  assert.deepEqual(findings.map(f => f.line), [2, 5]);
  assert.equal(suppressed, 1);
});

test('CLI validates scans and options', () => {
  for (const [args, message] of [
    [['scan'], /path/i], [['scan', '..'], /outside root/i], [['scan', 'missing-engine-input'], /ENOENT/],
    [['scan', '.', '--min-confidence', 'no'], /confidence/i],
    [['scan', '.', '--format', 'xml'], /format/i],
    [['scan', '.', '--max-file-kb=-1'], /size/i],
    [['scan', '.', '--lang', 'unknown'], /language/i],
  ]) {
    const result = invoke(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
});

test('copied skill scans an unrelated repo with skips, stable inputs, JSON and SARIF', t => {
  const temp = mkdtempSync(join(tmpdir(), 'greenskill-engine-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const target = join(temp, 'target');
  const copied = join(temp, 'skill');
  mkdirSync(target);
  cpSync(skill, copied, { recursive: true });
  const copiedCli = join(copied, 'scripts', 'gs.mjs');
  const input = join(target, 'input.ts');
  writeFileSync(input, 'throw new Error("DO NOT EXECUTE");\nJSON.parse(JSON.stringify(value));');
  writeFileSync(join(target, 'binary.ts'), Buffer.from([0, 0, 1]));
  writeFileSync(join(target, 'large.ts'), ' '.repeat(2048));
  writeFileSync(join(target, 'README.md'), 'unsupported');
  writeFileSync(join(target, 'packed.min.js'), 'alert(1)');
  mkdirSync(join(target, 'node_modules'));
  symlinkSync(temp, join(target, 'escape'));
  const time = statSync(input).mtimeMs;
  const invalidRoot = run(temp, copiedCli, 'scan', '.', '--root', input);
  assert.equal(invalidRoot.status, 1);
  assert.match(invalidRoot.stderr, /directory/);

  const response = run(temp, copiedCli, 'scan', '.', '--root', target, '--json', '--max-file-kb', '1');
  const result = output(response);
  assert.equal(result.schema, 'greenskill.scan/1');
  assert.deepEqual(result.tool, { name: 'greenskill', version: '2.0.0' });
  assert.equal(result.root, target);
  assert.equal(typeof result.durationMs, 'number');
  assert.deepEqual(result.languages, { typescript: 1 });
  assert.equal(result.files.scanned, 1);
  assert.deepEqual(result.files.skipped.map(item => item.reason).sort(),
    ['binary', 'symlink', 'too-large']);
  assert.equal(result.files.unsupported, 1);
  assert.deepEqual(result.files.excluded, { 'ignored-dir': 1, minified: 1 });
  assert.match(result.findings[0].id, /^[a-f0-9]{12}$/);
  assert.equal(result.findings[0].column, 1);
  assert.deepEqual(result.summary.byRule, { 'js.json-deep-clone': 1 });
  assert.equal(result.selfCost.outputBytes, Buffer.byteLength(response.stdout));
  assert.equal(result.selfCost.estTokensIfPrinted, Math.ceil(result.selfCost.outputBytes / 4));
  const text = run(temp, copiedCli, 'scan', '.', '--root', target, '--max-file-kb', '1').stdout;
  const cost = text.match(/coût du skill \(estimation\) : (\d+) o lus, (\d+) o en sortie ≈ (\d+) tokens\n$/);
  assert.ok(cost, text);
  assert.equal(Number(cost[1]), result.selfCost.bytesRead);
  assert.equal(Number(cost[2]), Buffer.byteLength(text));
  assert.equal(Number(cost[3]), Math.ceil(Buffer.byteLength(text) / 4));
  assert.equal(statSync(input).mtimeMs, time);

  const sarif = output(run(target, copiedCli, 'scan', 'input.ts', '--format', 'sarif', '--min-confidence', 'high'));
  assert.equal(sarif.version, '2.1.0');
  assert.equal(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri, 'input.ts');
  assert.equal(sarif.runs[0].results[0].locations[0].physicalLocation.region.startLine, 2);
  assert.deepEqual(output(run(target, copiedCli, 'scan', 'escape/target/input.ts', '--json')).files.skipped,
    [{ path: 'escape/target/input.ts', reason: 'symlink' }]);
  assert.deepEqual(output(run(target, copiedCli, 'langs', '.', '--json')).map(row => row.lang), ['typescript']);
  const refused = run(target, copiedCli, 'scan', 'input.ts', '--out', 'input.ts');
  assert.equal(refused.status, 1);
  assert.equal(statSync(input).mtimeMs, time);

  const measure = join(copied, 'scripts', 'lib', 'cli-measure.mjs');
  rmSync(measure, { force: true });
  const missing = run(target, copiedCli, 'bench');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /not installed/);
  writeFileSync(measure, 'export const commands = { bench: async args => Number(args[0]) };');
  assert.equal(run(target, copiedCli, 'bench', '3').status, 3);
});

test('string concatenation requires evidence and rejects numeric self-add in every pack', () => {
  const cases = [
    ['java', 'java.string-concat-loop', 'String x = "";', 'int x = 0;'],
    ['csharp', 'cs.string-concat-loop', 'string x = "";', 'int x = 0;'],
    ['typescript', 'js.string-concat-loop', 'let x = "";', 'let x = 0;'],
    ['python', 'py.concat-loop', 'x = ""', 'x = 0'],
    ['go', 'go.concat-loop', 'var x string', 'var x int'],
  ];
  for (const [lang, rule, string, number] of cases) {
    const body = lang === 'python' ? '\nfor _ in items:\n    x = x + value'
      : lang === 'go' ? '\nfor range items { x = x + value }'
        : '\nwhile (next()) { x = x + value; }';
    const fires = source => scanSource(source + body, lang, 'fixture').findings.some(hit => hit.rule === rule);
    assert.ok(fires(string), lang);
    assert.equal(fires(number), false, lang);
  }
  const shadowed = 'let x = ""; function f() { let x = 0; while (next()) { x = x + 1; } }';
  assert.deepEqual(scanSource(shadowed, 'javascript', 'fixture').findings, []);
});

test('database calls distinguish a repeated execution from iterating one query', () => {
  const cases = [
    ['typescript', 'js.request-in-loop',
      'const stmt = env.DB.prepare(sql);\nfor (const id of ids) { await stmt.bind(id).first(); }',
      'for (const item of await db.query(sql)) { use(item); }'],
    ['python', 'py.query-in-loop',
      'for item in items:\n    rows.append(Entry.objects.get(id=item))',
      'for row in conn.execute(sql):\n    use(row)'],
    ['csharp', 'cs.request-in-loop',
      'foreach (var id in ids) { Use(command.ExecuteReader()); }',
      'foreach (var row in db.Items.FirstOrDefault()) { Use(row); }'],
    ['java', 'java.query-in-loop',
      'for (var id : ids) { use(statement.executeQuery(sql)); }',
      'for (var row : repository.findAllById(ids)) { use(row); }'],
  ];
  for (const [lang, rule, repeated, once] of cases) {
    assert.ok(scanSource(repeated, lang, 'fixture').findings.some(hit => hit.rule === rule), lang);
    assert.deepEqual(scanSource(once, lang, 'fixture').findings, [], lang);
  }
});

for (const [lang, extension, line] of [
  ['typescript', 'ts.fixture', 3], ['python', 'py', 3], ['java', 'java', 3], ['csharp', 'cs', 3],
]) {
  test(`embedded SQL in ${lang} preserves locations and excludes bounded statements`, () => {
    const file = `embedded-sql.${extension}`;
    const fixture = kind => readFileSync(join(here, 'fixtures', lang, kind, file), 'utf8');
    const source = fixture('positive');
    const { findings } = scanSource(source, lang, file, 'high');
    assert.equal(findings.length, 1);
    const [hit] = findings;
    assert.equal(hit.rule, 'sql.unbounded-select');
    assert.equal(hit.lang, lang);
    assert.equal(hit.line, line);
    assert.equal(hit.column, source.split('\n')[line - 1].indexOf('SELECT') + 1);
    assert.equal(hit.confidence, 'high');
    assert.equal(hit.context.embeddedSql, true);
    assert.deepEqual(scanSource(fixture('negative'), lang, file).findings, []);
  });
}

test('SQL tagged templates reuse SQL rules without evaluating interpolation', () => {
  const sources = [
    'const note = `SELECT * FROM items`;',
    'const dynamic = sql`SELECT id FROM items ${clause}`;',
    'const query = sql`SELECT * FROM items ORDER BY id`;',
    'const bounded = sql`SELECT id FROM items WHERE id = ?`;',
  ].join('\n');
  const hits = scanSource(sources, 'javascript', 'file.mjs').findings;
  assert.deepEqual(hits.map(hit => [hit.rule, hit.line]), [
    ['sql.select-star', 3], ['sql.unbounded-select', 3],
  ]);
});

test('embedded findings retain host loop context and honor host suppression', () => {
  const source = [
    'for (const db of connections) {',
    '  await db.exec("SELECT id FROM items");',
    '  // greenskill-ignore: sql.unbounded-select',
    '  await db.raw("SELECT id FROM items ORDER BY id");',
    '}',
  ].join('\n');
  const { findings, suppressed } = scanSource(source, 'typescript', 'db.ts');
  assert.equal(suppressed, 1);
  assert.deepEqual(findings.map(hit => [hit.line, hit.confidence, hit.context]), [
    [2, 'medium', { inLoop: true, loopLine: 1, loopKind: 'for', embeddedSql: true }],
  ]);
});

test('unbounded SQL reads are checked separately in WITH bodies and outer statements', () => {
  const cases = [
    ['WITH x AS (SELECT id FROM small WHERE id = ?)\nSELECT * FROM big ORDER BY id;', [2]],
    ['WITH x AS (SELECT id FROM small ORDER BY id)\nSELECT id FROM big WHERE id = ?;', [1]],
    ['WITH x(id) AS (SELECT id FROM small LIMIT 1),\n y AS NOT MATERIALIZED (SELECT id FROM big)\nSELECT id FROM other LIMIT 2;', [2]],
    ['WITH x AS (SELECT id FROM small LIMIT 1)\nSELECT id FROM x;', []],
    ['WITH x AS (SELECT id FROM small WHERE id = ?)\nSELECT id FROM big ORDER BY id LIMIT 2;', []],
    ['WITH x AS (SELECT id FROM small WHERE id = ?)\nSELECT id FROM big WHERE id = ?;', []],
  ];
  for (const [source, lines] of cases) {
    const { findings } = scanSource(source, 'sql', 'fixture.sql');
    assert.deepEqual(findings.filter(hit => hit.rule === 'sql.unbounded-select').map(hit => hit.line), lines, source);
  }
  const embedded = "db.prepare('WITH x AS (SELECT id FROM t WHERE id = ?) SELECT id FROM big ORDER BY id').all()";
  const { findings } = scanSource(embedded, 'typescript', 'file.ts');
  assert.equal(findings[0]?.context.embeddedSql, true);
  assert.equal(findings[0]?.column, embedded.indexOf('SELECT id FROM big') + 1);
});

test('await-in-loop suppresses loop-carried arguments, including assignments after the call', () => {
  const source = `
async function fetchNext(cursor) { return fetch(cursor); }
for (let cursor of startingPoints) {
  await fetchNext(cursor);
  cursor = nextCursor(cursor);
}
for (const id of ids) {
  await fetchNext(id, cursor);
  cursor ||= defaultCursor;
}
for (const id of ids) {
  await fetchNext(id, cursor);
  ({ cursor } = nextPage());
}
for (const initial of startingPoints) {
  await fetchNext(cursor);
  cursor = initial;
}`;
  assert.deepEqual(scanSource(source, 'javascript', 'file.js').findings, []);
});

test('await-in-loop reports write-like local helpers at low confidence', () => {
  const source = `
const save = async item => { await storage.put(item); };
async function update(item) { await fetch(item); }
for (const item of items) {
  await save(item);
  await update(item);
}`;
  const hits = scanSource(source, 'javascript', 'file.js').findings;
  assert.deepEqual(hits.map(hit => [hit.rule, hit.confidence]), [
    ['js.await-in-loop', 'low'], ['js.await-in-loop', 'low'],
  ]);
  assert.match(hits[0].message, /vérifier l'ordre/i);
  assert.deepEqual(scanSource(source, 'javascript', 'file.js', 'medium').findings, []);
});

test('awaited local helpers distinguish local writes from closure and instance side effects', () => {
  const fixture = name => readFileSync(join(here, 'fixtures', 'javascript', 'positive', name + '.mjs.fixture'), 'utf8');
  const hits = (source, confidence = 'low') =>
    scanSource(source, 'javascript', 'file.mjs', confidence).findings.filter(hit => hit.rule === 'js.await-in-loop');
  assert.deepEqual(hits(fixture('pure-await-helper')).map(hit => hit.confidence), ['medium']);
  const source = fixture('mutating-await-helper');
  assert.deepEqual(hits(source).map(hit => hit.confidence), ['low', 'low', 'low']);
  assert.deepEqual(hits(source, 'medium'), []);
  for (const hit of hits(source)) {
    assert.match(hit.message, /effets de bord : vérifier l'ordre avant de paralléliser/i);
    assert.match(hit.fix, /effets de bord : vérifier l'ordre avant de paralléliser/i);
  }
});
