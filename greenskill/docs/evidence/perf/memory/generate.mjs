import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [root, units = '3000'] = process.argv.slice(2);
const count = Number(units);
if (!root || !Number.isSafeInteger(count) || count < 1) {
  throw Error('Usage: node generate.mjs OUTPUT_DIRECTORY POSITIVE_INTEGER');
}
const padding = ('// Documentation artificielle. ' + 'x'.repeat(96) + '\n').repeat(255);
for (let index = 0; index < count; index++) {
  const directory = join(root, String(Math.floor(index / 100)).padStart(3, '0'));
  if (index % 100 === 0) mkdirSync(directory, { recursive: true });
  const body = index % 100 === 0
    ? 'export const copy = value => JSON.parse(JSON.stringify(value));\n'
    : 'export const read = value => value;\n';
  writeFileSync(join(directory, `module-${String(index).padStart(5, '0')}.mjs`), body + padding);
}
