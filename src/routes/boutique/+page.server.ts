import { layout } from '#lib/boutique.ts';
import { catalogue } from '#lib/server/catalogue.ts';

export const prerender = true;

export const load = () => ({
	products: catalogue.map((p) => {
		const shape = layout(p);
		return {
			slug: p.slug,
			label: p.label,
			nature: p.nature,
			image: p.models[0].image,
			price: Math.min(...p.models.map((m) => m.price)),
			pack: p.pack,
			shapeName: shape.name,
			moduleCount: shape.modules.length,
			moduleIds: shape.modules.map((m) => m.id)
		};
	})
});
