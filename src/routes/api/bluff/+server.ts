import { error, json } from '@sveltejs/kit';
import { bluff } from '#lib/collection.ts';
import { limit, platformEnv } from '#lib/server/db.ts';

const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
/** Per-isolate cache: eight cards, so the free daily AI quota is spent once per card, not per visitor. */
const cache = new Map<string, string>();
const fallback = (title: string) => `${title} ? Un pur accident, je vous le jure sur mes jetons.`;

/** The croupier's patter: the model rewords a claim, it adds no fact. */
export async function GET(event) {
	const card = bluff.find((c) => c.id === event.url.searchParams.get('carte'));
	if (!card) error(400, 'Carte inconnue.');
	const hit = cache.get(card.id);
	if (hit) return json({ line: hit, by: 'ia' });
	const env = platformEnv();
	await limit(env.RL_BILLETS, event);
	try {
		const out = (await env.AI.run(MODEL, {
			max_tokens: 60,
			messages: [
				{ role: 'system', content: "Tu es le croupier d'un musée, une IA obscure, joueuse et sûre d'elle. Réponds en français par une seule phrase de 25 mots au plus. Affirme avec aplomb que la découverte citée est née d'un accident. N'ajoute aucun fait : ni date, ni chiffre, ni nom, ni lieu." },
				{ role: 'user', content: card.title }
			]
		})) as { response?: string };
		const line = out.response?.trim().replace(/^["«»\s]+|["«»\s]+$/g, '');
		// A digit means the model invented a fact: refuse it, say so.
		if (!line || line.length > 220 || /\d/.test(line)) throw new Error('réponse rejetée (fait ajouté ou trop longue)');
		cache.set(card.id, line);
		return json({ line, by: 'ia' });
	} catch (e) {
		return json({ line: fallback(card.title), by: 'secours', reason: (e as Error).message });
	}
}
