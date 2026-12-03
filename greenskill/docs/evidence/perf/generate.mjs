import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [root, units = '2000'] = process.argv.slice(2);
const count = Number(units);
if (!root || !Number.isSafeInteger(count) || count < 1) {
  throw Error('Usage: node generate.mjs OUTPUT_DIRECTORY POSITIVE_INTEGER');
}
mkdirSync(root, { recursive: true });

const helpers = Array.from({ length: count }, (_, n) =>
  `async function load${n}(id) { const result = await fetch(id); return result.json(); }\n`);
const calls = Array.from({ length: count }, (_, n) =>
  `for (const id of ids) { rows.push(await load${n}(id)); }\n`);
writeFileSync(join(root, 'awaits.mjs'), helpers.join('') + calls.join(''));

const searches = Array.from({ length: Math.floor(count * 2.5) }, (_, n) =>
  `const keys${n} = ['alpha', 'beta'];\nfor (const group of groups) {\n  for (const id of group) consume(keys${n}.includes(id));\n}\n`);
writeFileSync(join(root, 'searches.mjs'), searches.join(''));

const padding = '// Corpus artificiel, sans code exécutable. ' + 'x'.repeat(160) + '\n';
writeFileSync(join(root, 'large.mjs'), padding.repeat(count * 6) +
  'async function load(id) { return fetch(id); }\nfor (const id of ids) await load(id);\n');
