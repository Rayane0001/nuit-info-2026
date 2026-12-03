#!/usr/bin/env node
import { existsSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catalogue, formatScan, json, markdown } from './lib/format.mjs';
import { languages, support } from './lib/langs.mjs';
import { levels, scan } from './lib/scan.mjs';

const usage = 'gs scan <paths...> | rules | langs [paths...] | bench | tx | report';
const string = { type: 'string' };
const bool = { type: 'boolean' };
const common = { json: bool };

function options(args, flags, allowPositionals = false) {
  return parseArgs({ args, options: { ...common, ...flags }, allowPositionals });
}

function runScan(args) {
  const { values, positionals } = options(args, {
    root: string, format: string, out: string, lang: string, 'min-confidence': string, 'max-file-kb': string,
  }, true);
  if (!positionals.length) throw new Error('Provide at least one path to scan.');
  const format = values.format ?? (values.json ? 'json' : 'text');
  if (!['text', 'json', 'sarif'].includes(format) || (values.json && format !== 'json')) {
    throw new Error('Format must be text, json or sarif.');
  }
  const minConfidence = values['min-confidence'] ?? 'low';
  if (!levels.includes(minConfidence)) throw new Error('Minimum confidence must be low, medium or high.');
  const maxBytes = Number(values['max-file-kb'] ?? 512) * 1024;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes >= 2 ** 31) {
    throw new Error('Invalid maximum file size.');
  }
  const langs = values.lang && new Set(values.lang.split(','));
  if (langs && [...langs].some(lang => !Object.hasOwn(languages, lang))) throw new Error('Unknown language filter.');
  const report = scan(positionals, { root: values.root, maxBytes, langs, minConfidence });
  const output = formatScan(report, format);
  if (values.out) writeFileSync(values.out, output, { flag: 'wx' });
  else process.stdout.write(output);
}

export async function main([command, ...args]) {
  try {
    if (command === 'scan') runScan(args);
    else if (command === 'rules') {
      const { values } = options(args, { md: bool });
      if (values.json && values.md) throw new Error('Choose one of --json and --md.');
      const text = catalogue.map(rule => `${rule.id} — ${rule.title}`).join('\n') + '\n';
      process.stdout.write(values.md ? markdown() : values.json ? json(catalogue) : text);
    } else if (command === 'langs') {
      const { values, positionals } = options(args, {}, true);
      const counts = positionals.length ? scan(positionals).languages : {};
      const rows = Object.entries(languages)
        .filter(([lang]) => !positionals.length || counts[lang])
        .map(([lang, extensions]) => ({ lang, support: support[lang] ?? 'none', extensions, files: counts[lang] ?? 0 }));
      process.stdout.write(values.json ? json(rows) : rows.map(row =>
        `${row.lang}\t${row.support}${positionals.length ? '\t' + row.files : ''}\n`).join(''));
    } else if (['bench', 'tx', 'report'].includes(command)) {
      const extension = new URL('./lib/cli-measure.mjs', import.meta.url);
      if (!existsSync(extension)) throw new Error(`Measurement command ${command} is not installed.`);
      const { commands } = await import(extension);
      return await commands[command](args);
    } else if (command === '--help' || command === '-h') {
      process.stdout.write(usage + '\n');
    } else throw new Error(usage);
    return 0;
  } catch (error) {
    process.stderr.write(`GreenSkill: ${error.message}\n`);
    return 1;
  }
}

// Real paths: import.meta.url is symlink-resolved, argv[1] is not (symlinked skill installs).
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
