#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { main } from './gs.mjs';

// Real paths: import.meta.url is symlink-resolved, argv[1] is not (symlinked skill installs).
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const format = args.some(arg => arg === '--format' || arg.startsWith('--format=') || arg === '--json');
  process.exitCode = await main(['scan', ...(args.length ? args : ['src']), ...(format ? [] : ['--json'])]);
}
