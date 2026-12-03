import { catalogue } from '#lib/server/catalogue.ts';

export const prerender = true;

export const load = () => ({
	products: catalogue.map((p) => ({ slug: p.slug, label: p.label, nature: p.nature, image: p.models[0].image, price: Math.min(...p.models.map((m) => m.price)), pack: p.pack }))
});
