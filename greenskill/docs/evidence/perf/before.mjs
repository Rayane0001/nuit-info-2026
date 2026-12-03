import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export default async function scanBaseline({ baseline, root, paths }) {
  const file = join(baseline, 'greenskill/skill/scripts/lib/scan.mjs');
  const { scan } = await import(pathToFileURL(file));
  return scan(paths, { root, maxBytes: 5 * 1024 * 1024 }).findings;
}
