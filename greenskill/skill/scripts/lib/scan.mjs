import { firstIndex } from '../rules/shared.mjs';
import { createHash } from 'node:crypto';
import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { bracketPairs, lex, loopRanges } from './lexer.mjs';
import { walk } from './walk.mjs';
import js from '../rules/js.mjs';
import svelte from '../rules/svelte.mjs';
import python from '../rules/python.mjs';
import csharp from '../rules/csharp.mjs';
import java from '../rules/java.mjs';
import c from '../rules/c.mjs';
import sql from '../rules/sql.mjs';
import go from '../rules/go.mjs';
import php from '../rules/php.mjs';
import rust from '../rules/rust.mjs';
import cpp from '../rules/cpp.mjs';

export const tool = { name: 'greenskill', version: '2.0.0' };
export const rules = [...js, ...svelte, ...python, ...csharp, ...java, ...c, ...sql, ...go, ...php, ...rust, ...cpp];
export const levels = ['low', 'medium', 'high'];

function lineAt(starts, offset) {
  let left = 0;
  let right = starts.length;
  while (left + 1 < right) {
    const middle = Math.floor((left + right) / 2);
    if (starts[middle] <= offset) left = middle;
    else right = middle;
  }
  return left + 1;
}

function frameRanges(code, pairs) {
  const ranges = [];
  for (const match of code.matchAll(/\brequestAnimationFrame\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    const end = pairs.get(open);
    if (end === undefined) continue;
    const callback = /^\s*(\w+)\s*\)/.exec(code.slice(open + 1, end + 1));
    if (/=>|\bfunction\b/.test(code.slice(open + 1, end))) ranges.push([open, end]);
    if (callback) {
      const declaration = new RegExp(`\\bfunction\\s+${callback[1]}\\s*\\(`, 'g');
      for (const declared of code.matchAll(declaration)) {
        const params = pairs.get(declared.index + declared[0].length - 1);
        if (params === undefined) continue;
        const body = /^\s*\{/.exec(code.slice(params + 1));
        if (!body) continue;
        const start = params + body[0].length;
        if (pairs.has(start)) ranges.push([start, pairs.get(start)]);
      }
    }
  }
  return ranges;
}

const sqlCall = /(?:\.(?:prepare|query|execute|executeQuery|raw|exec|FromSqlRaw|createQuery|createNativeQuery|Query(?:Async|Single|First)?|Execute(?:Async|Reader)?)|\b(?:raw|sql))\s*(?:<[^<>;]*>\s*)?\(\s*$/;
const sqlHost = new Set(['javascript', 'typescript', 'svelte', 'python', 'java', 'csharp']);

function* embeddedQueries(context) {
  if (!sqlHost.has(context.lang)) return;
  for (const token of context.tokens) {
    if (token.type !== 'literal') continue;
    const quote = /^(?:"{3,}|'{3,}|["'`])/.exec(token.raw)?.[0];
    if (!quote || token.raw.length < 2 * quote.length || !token.raw.endsWith(quote)) continue;

    const before = context.code.slice(Math.max(0, token.start - 512), token.start);
    const prefix = context.lang === 'python' ? /\b(?:r|u|f|fr|rf)$/i.exec(before)?.[0]
      : context.lang === 'csharp' ? /(?:\$@?|@\$?)$/.exec(before)?.[0] : undefined;
    const site = prefix ? before.slice(0, -prefix.length) : before;
    const tagged = quote === '`' && /\bsql\s*$/.test(site);
    if (!tagged && !sqlCall.test(site)) continue;
    if (!tagged && !/^\s*[,)]/.test(context.source.slice(token.end))) continue;

    let source = token.raw.slice(quote.length, -quote.length);
    // Keep SQL offsets aligned with the host. Dynamic SQL fragments cannot be classified safely.
    if (/\$\{/.test(source) || (/[f$]/i.test(prefix ?? '') && /[{}]/.test(source))) continue;
    if (prefix?.includes('@')) source = source.replace(/""/g, '" ');
    else if (!/^r/i.test(prefix ?? '') && quote.length < 3) {
      source = source.replace(/\\(["'`])/g, ' $1').replace(/\\[nrt]/g, '  ');
    }
    const { code, tokens } = lex(source, 'sql');
    if (!/^\s*(?:SELECT|WITH|UPDATE|DELETE)\b/i.test(code)) continue;
    yield { source, code, tokens, pairs: bracketPairs(code), offset: token.start + quote.length };
  }
}

function* detectorHits(context) {
  for (const rule of rules) {
    if (rule.langs.includes(context.lang)) {
      for (const hit of rule.detect(context)) yield { rule, hit };
    }
  }
  for (const query of embeddedQueries(context)) {
    for (const rule of sql) {
      for (const hit of rule.detect(query)) {
        yield { rule, hit: {
          ...hit, index: hit.index + query.offset, end: hit.end + query.offset, embeddedSql: true,
        } };
      }
    }
  }
}

export function loopLookup(ranges) {
  if (!ranges.length) return () => undefined;
  const points = [...new Set(ranges.flatMap(({ start, end }) => [start, end]))].sort((a, b) => a - b);
  const position = new Map(points.map((point, index) => [point, index]));
  // Store the latest matching range on the segment tree nodes it fully covers.
  const base = 2 ** Math.ceil(Math.log2(points.length));
  const order = new Uint32Array(2 * base);
  for (const [index, range] of ranges.entries()) {
    let left = position.get(range.start) + base;
    let right = position.get(range.end) + base;
    while (left < right) {
      if (left % 2) order[left++] = index + 1;
      if (right % 2) order[--right] = index + 1;
      left >>= 1;
      right >>= 1;
    }
  }
  return offset => {
    const point = firstIndex(points, value => value > offset) - 1;
    if (point < 0) return undefined;
    let latest = 0;
    for (let node = base + point; node; node >>= 1) latest = Math.max(latest, order[node]);
    return ranges[latest - 1];
  };
}

export function scanSource(source, lang, file, minConfidence = 'low') {
  const { code, tokens } = lex(source, lang);
  const pairs = bracketPairs(code);
  const ranges = loopRanges(code, lang, pairs);
  const starts = [0, ...Array.from(source.matchAll(/\n/g), match => match.index + 1)];
  const line = offset => lineAt(starts, offset);
  const loopAt = loopLookup(ranges);
  const context = { source, code, tokens, pairs, loopAt, lang, frames: frameRanges(code, pairs) };
  const ignored = new Map();
  for (const token of tokens) {
    if (token.type !== 'comment') continue;
    for (const match of token.raw.matchAll(/\bgreenskill-ignore\b(?:[ \t]*:[ \t]*([\w.-]+))?/g)) {
      const number = line(token.start + match.index);
      const ids = ignored.get(number) ?? new Set();
      ids.add(match[1] ?? '*');
      ignored.set(number, ids);
    }
  }

  let suppressed = 0;
  const findings = [];
  for (const { rule, hit } of detectorHits(context)) {
    const confidence = hit.confidence ?? rule.confidence;
    if (levels.indexOf(confidence) < levels.indexOf(minConfidence)) continue;
    const row = line(hit.index);
    if ([ignored.get(row - 1), ignored.get(row)].some(ids => ids?.has('*') || ids?.has(rule.id))) {
      suppressed++;
      continue;
    }
    const range = loopAt(hit.index);
    const text = source.slice(starts[row - 1], starts[row]).trim().replace(/\s+/g, ' ');
    const id = createHash('sha1').update(JSON.stringify([rule.id, file, text])).digest('hex').slice(0, 12);
    findings.push({
      id, rule: rule.id, lang, file, line: row, endLine: line(Math.max(hit.index, hit.end - 1)),
      column: hit.index - starts[row - 1] + 1, resources: rule.resources,
      severity: rule.severity, confidence,
      message: hit.message ?? rule.title, snippet: text.slice(0, 160), fix: hit.fix ?? rule.fix,
      context: { inLoop: Boolean(range), loopLine: range ? line(range.head) : null, loopKind: range?.kind ?? null,
        ...(hit.embeddedSql && { embeddedSql: true }),
      },
    });
  }
  findings.sort((left, right) => left.line - right.line || left.column - right.column || left.rule.localeCompare(right.rule));
  return { findings, suppressed };
}

const increment = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };

export function scan(paths, { root = '.', maxBytes, langs, minConfidence } = {}) {
  const started = performance.now();
  const requestedRoot = resolve(root);
  root = realpathSync(requestedRoot);
  if (!statSync(root).isDirectory()) throw new Error('Scan root must be a directory.');
  const inputs = paths.map(input => {
    if (!isAbsolute(input)) return input;
    const name = relative(requestedRoot, input);
    return name === '..' || name.startsWith('..' + sep) ? input : name;
  });
  const report = {
    schema: 'greenskill.scan/1', tool, root, durationMs: 0,
    files: null, languages: {},
    findings: [], suppressed: 0, summary: { byRule: {}, byResource: {}, bySeverity: {} },
    selfCost: { bytesRead: 0, outputBytes: 0, estTokensIfPrinted: 0 },
  };
  const { bytesRead, ...files } = walk(root, inputs, { maxBytes, langs }, ({ source, lang, file }) => {
    increment(report.languages, lang);
    const { findings, suppressed } = scanSource(source, lang, file, minConfidence);
    report.suppressed += suppressed;
    for (const finding of findings) {
      report.findings.push(finding);
      increment(report.summary.byRule, finding.rule);
      increment(report.summary.bySeverity, finding.severity);
      for (const resource of finding.resources) increment(report.summary.byResource, resource);
    }
  });
  report.files = { scanned: files.scanned, unsupported: files.unsupported, skipped: files.skipped, excluded: files.excluded };
  report.selfCost.bytesRead = bytesRead;
  report.durationMs = Math.round((performance.now() - started) * 100) / 100;
  return report;
}
