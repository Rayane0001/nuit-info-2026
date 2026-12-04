import { error } from '@sveltejs/kit';
import { layout } from '#lib/boutique.ts';
import { catalogue } from '#lib/server/catalogue.ts';

export const prerender = true;
export const entries = () => catalogue.map((p) => ({ produit: p.slug }));

export const load = ({ params }) => {
	const product = catalogue.find((p) => p.slug === params.produit);
	if (!product) error(404, 'Cet article n’est pas en boutique.');
	return {
		product,
		shape: layout(product),
		siblings: catalogue.map((p) => ({ slug: p.slug, label: p.label, shape: layout(p).name }))
	};
};
