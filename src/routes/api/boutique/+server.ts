import { error, json } from '@sveltejs/kit';
import { LEVELS, brief, inventedNumbers, type Level } from '#lib/boutique.ts';
import { catalogue } from '#lib/server/catalogue.ts';
import { limit, platformEnv } from '#lib/server/db.ts';

const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const AUDIENCE: Record<Level, string> = {
	debutant: "quelqu'un qui débute ce sport : mots simples, aucun jargon, dis à quoi sert le produit",
	pratiquant: "quelqu'un qui pratique régulièrement : les bénéfices concrets pendant l'effort",
	expert: 'un pratiquant expert : les caractéristiques techniques précises'
};
/** Per-isolate cache: a few products × three levels, so the free AI quota is spent once per pair. */
const cache = new Map<string, string>();

/** The vendor adapts the product's own words to the visitor's level; it adds no fact. */
export async function GET(event) {
	const p = catalogue.find((x) => x.slug === event.url.searchParams.get('produit'));
	const level = event.url.searchParams.get('niveau') as Level;
	if (!p || !(level in LEVELS)) error(400, 'Produit ou niveau inconnu.');
	const key = `${p.slug}:${level}`;
	const hit = cache.get(key);
	if (hit) return json({ text: hit, by: 'ia' });
	const source = [p.label, p.catchline, p.designedFor, ...p.benefits.map((b) => `${b.label} : ${b.value}`), ...p.features.map((f) => `${f.title} : ${f.text}`)].join('\n');
	const env = platformEnv();
	await limit(env.RL_BILLETS, event);
	try {
		const out = (await env.AI.run(MODEL, {
			max_tokens: 160,
			messages: [
				{ role: 'system', content: `Tu es vendeur dans la boutique d'un musée. Réécris en français, en trois phrases au plus, la fiche produit fournie pour ${AUDIENCE[level]}. Utilise uniquement les faits de la fiche : n'ajoute aucun chiffre, aucune promesse, aucun avis client.` },
				{ role: 'user', content: source }
			]
		})) as { response?: string };
		const text = out.response?.trim();
		if (!text || text.length > 600) throw new Error('réponse vide ou trop longue');
		// A number the sheet does not contain is an invented fact: refuse the whole answer.
		const invented = inventedNumbers(text, source);
		if (invented.length) throw new Error(`chiffre absent de la fiche : ${invented.join(', ')}`);
		cache.set(key, text);
		return json({ text, by: 'ia' });
	} catch (e) {
		console.warn(`Boutique ${key}: résumé de secours —`, (e as Error).message);
		return json({ text: brief(p, level), by: 'secours', reason: (e as Error).message });
	}
}
