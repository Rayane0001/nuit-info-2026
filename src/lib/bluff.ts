import type { BluffCard } from '#lib/collection.ts';

/** Set when a visitor leaves the table richer; the ticket in the corridor wears it. */
export const PASTILLE_KEY = 'pastille-hasards';

export type Call = 'crois' | 'bluff';
export type Round = { card: BluffCard; call: Call; stake: number; won: boolean };

/** The croupier models its opponent: the more you believe it, the more it bluffs (Laplace-smoothed). */
export const bluffRate = (rounds: Round[]) => (rounds.filter((r) => r.call === 'crois').length + 1) / (rounds.length + 2);

/** A bluff is a card that is NOT an accident, dealt with the claim that it is. */
export function deal(deck: BluffCard[], rounds: Round[], random = Math.random): BluffCard {
	const unused = deck.filter((c) => !rounds.some((r) => r.card.id === c.id));
	const bluffing = random() < bluffRate(rounds);
	const pool = unused.filter((c) => c.accident !== bluffing);
	const from = pool.length ? pool : unused;
	if (!from.length) throw new Error('Deck exhausted');
	return from[Math.floor(random() * from.length)];
}

export const wins = (card: BluffCard, call: Call) => (call === 'crois') === card.accident;
