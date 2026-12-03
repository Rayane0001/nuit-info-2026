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

export function scanSource(source, lang, file, minConfidence = 'low') {
  const { code, tokens } = lex(source, lang);
  const pairs = bracketPairs(code);
  const ranges = loopRanges(code, lang, pairs);
  const starts = [0, ...Array.from(source.matchAll(/\n/g), match => match.index + 1)];
  const line = offset => lineAt(starts, offset);
  const loopsAt = offset => ranges.filter(range => range.start <= offset && range.end > offset);
  const context = { source, code, tokens, pairs, loopsAt, lang, frames: frameRanges(code, pairs) };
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
  for (const rule of rules) {
    if (!rule.langs.includes(lang) || levels.indexOf(rule.confidence) < levels.indexOf(minConfidence)) continue;
    for (const hit of rule.detect(context)) {
      const row = line(hit.index);
      if ([ignored.get(row - 1), ignored.get(row)].some(ids => ids?.has('*') || ids?.has(rule.id))) {
        suppressed++;
        continue;
      }
      const range = loopsAt(hit.index).at(-1);
      const text = source.slice(starts[row - 1], starts[row]).trim().replace(/\s+/g, ' ');
      const id = createHash('sha1').update(JSON.stringify([rule.id, file, text])).digest('hex').slice(0, 12);
      findings.push({
        id, rule: rule.id, lang, file, line: row, endLine: line(Math.max(hit.index, hit.end - 1)),
        column: hit.index - starts[row - 1] + 1, resources: rule.resources,
        severity: rule.severity, confidence: rule.confidence,
        message: rule.title, snippet: text.slice(0, 160), fix: rule.fix,
        context: { inLoop: Boolean(range), loopLine: range ? line(range.head) : null, loopKind: range?.kind ?? null },
      });
    }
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
  const result = walk(root, inputs, { maxBytes, langs });
  const report = {
    schema: 'greenskill.scan/1', tool, root, durationMs: 0,
    files: { scanned: result.files.length, unsupported: result.unsupported, skipped: result.skipped, excluded: result.excluded }, languages: {},
    findings: [], suppressed: 0, summary: { byRule: {}, byResource: {}, bySeverity: {} },
    selfCost: { bytesRead: result.bytesRead, outputBytes: 0, estTokensIfPrinted: 0 },
  };
  for (const { source, lang, file } of result.files) {
    increment(report.languages, lang);
    const { findings, suppressed } = scanSource(source, lang, file, minConfidence);
    report.suppressed += suppressed;
    for (const finding of findings) {
      report.findings.push(finding);
      increment(report.summary.byRule, finding.rule);
      increment(report.summary.bySeverity, finding.severity);
      for (const resource of finding.resources) increment(report.summary.byResource, resource);
    }
  }
  report.durationMs = Math.round((performance.now() - started) * 100) / 100;
  return report;
}
