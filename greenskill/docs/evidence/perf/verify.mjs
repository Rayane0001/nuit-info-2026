import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [baseline, root, ...paths] = process.argv.slice(2);
if (!baseline || !root || !paths.length) throw Error('Usage: node verify.mjs BASELINE CORPUS PATH [PATH ...]');

function read(cli) {
  const output = execFileSync(process.execPath, [
    cli, 'scan', ...paths, '--root', root, '--max-file-kb', '5120', '--json',
  ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const result = JSON.parse(output);

  // Normalize elapsed time and the two counters derived from the serialized output length.
  result.durationMs = 0;
  result.selfCost.outputBytes = 0;
  result.selfCost.estTokensIfPrinted = 0;
  let json = JSON.stringify(result, null, 2) + '\n';
  while (Buffer.byteLength(json) !== result.selfCost.outputBytes) {
    result.selfCost.outputBytes = Buffer.byteLength(json);
    result.selfCost.estTokensIfPrinted = Math.ceil(result.selfCost.outputBytes / 4);
    json = JSON.stringify(result, null, 2) + '\n';
  }
  return json;
}

const old = read(join(baseline, 'greenskill/skill/scripts/gs.mjs'));
const current = read(fileURLToPath(new URL('../../../skill/scripts/gs.mjs', import.meta.url)));
assert.equal(current, old);
console.log(createHash('sha256').update(current).digest('hex'));
