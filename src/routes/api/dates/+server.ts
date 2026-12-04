import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { consigne, deck, enregistrement, recorded, type Guess } from '#lib/roulette.ts';
import { limit, platformEnv } from '#lib/server/db.ts';

const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const Answer = z.object({ annee: z.number().int().nullable(), confiance: z.number().int().min(0).max(100), phrase: z.string().min(1).max(220) });
/** Per-isolate cache: 19 cards, so the free daily AI quota is spent once per card, not per visitor. */
const cache = new Map<string, Guess>();

/** The AI plays blind: it is sent the card's wording and nothing else, never the year, the source or the visitor's bet. */
export async function GET(event) {
	const card = deck.find((c) => c.id === event.url.searchParams.get('carte'));
	if (!card) error(400, 'Carte inconnue.');
	const hit = cache.get(card.id);
	if (hit) return json({ ...hit, by: 'ia', model: MODEL });
	const env = platformEnv();
	try {
		await limit(env.RL_MISES, event);
		const out = (await env.AI.run(MODEL, {
			max_tokens: 120,
			messages: [
				{ role: 'system', content: consigne },
				{ role: 'user', content: card.title }
			]
		})) as { response?: unknown };
		const raw = typeof out.response === 'string' ? JSON.parse(out.response.match(/\{[\s\S]*\}/)?.[0] ?? '') : out.response;
		const guess = Answer.parse(raw);
		cache.set(card.id, guess);
		return json({ ...guess, by: 'ia', model: MODEL });
	} catch (e) {
		// Model down, answer malformed or rate limit reached: the game goes on with a replay, and the table says so.
		const reason = e instanceof Error ? e.message : ((e as { body?: { message?: string } }).body?.message ?? 'erreur inconnue');
		return json({ ...recorded(card.id), by: 'enregistre', model: enregistrement.modele, reason });
	}
}
