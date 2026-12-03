import { scan } from '../../../skill/scripts/lib/scan.mjs';

export default function scanOptimized({ root, paths }) {
  return scan(paths, { root, maxBytes: 5 * 1024 * 1024 }).findings;
}
