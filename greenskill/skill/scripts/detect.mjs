#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { main } from './gs.mjs';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const format = args.some(arg => arg === '--format' || arg.startsWith('--format=') || arg === '--json');
  process.exitCode = await main(['scan', ...(args.length ? args : ['src']), ...(format ? [] : ['--json'])]);
}
