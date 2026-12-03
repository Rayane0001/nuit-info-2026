import { normalize, type Raw } from '#lib/boutique.ts';

/** Every file in src/data/decathlon is a product: adding a JSON adds a page, no code change. */
const files = import.meta.glob<Raw>('/src/data/decathlon/*.json', { eager: true, import: 'default' });

export const catalogue = Object.entries(files).map(([path, raw]) => normalize(raw, path.match(/([\w-]+)\.json$/)![1]));
