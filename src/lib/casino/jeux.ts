import { bluff, type BluffCard } from '#lib/collection.ts';
import { deck, rng, shuffle, type Card, type Guess } from '#lib/roulette.ts';

/** Most jetons a visitor puts on one coup, as at the roulette. */
export const MAX_STAKE = 3;

// — Machine à sous des hasards heureux —
export const REELS = 3;
/** Stake included. Pulled blind, the line pays ×5 ten times out of 56: the house keeps an edge only over those who do not know. */
export const JACKPOT = 5;

/** The whole bluff deck in the order this pull deals it: three cards on the reels, the others waiting behind them. */
export const tirage = (seed: number): BluffCard[] => shuffle(bluff, rng(seed));

/** Held reels keep their card; every other reel takes the next card waiting, left to right. */
export function respin(order: BluffCard[], held: boolean[]): BluffCard[] {
	let next = REELS;
	return order.slice(0, REELS).map((card, i) => (held[i] ? card : order[next++]));
}

/** Three true accidents pay; anything less is lost. No consolation prize dressed up as a win. */
export const paysLine = (line: BluffCard[]) => (line.every((c) => c.accident) ? JACKPOT : 0);

// — Course des paris —
export const GAGNANT = 3;
export const TIERCE = 6;
/** Only real, sourced dates run: the memories of 2046 are not history yet. */
const dated = deck.filter((c) => c.kind !== 'souvenir');

/** Three runners whose years all differ, so the race has no dead heat. */
export function runners(seed: number): Card[] {
	const out: Card[] = [];
	for (const c of shuffle(dated, rng(seed))) if (out.length < 3 && !out.some((o) => o.year === c.year)) out.push(c);
	return out;
}

/** The finishing order is not drawn: the earliest year crosses the line first. */
export const arrival = (cards: Card[]) => [...cards].sort((a, b) => a.year - b.year).map((c) => c.id);

/** One pick is a bet on the winner; three picks are a tiercé, paid only in the exact order. Stake included. */
export function paysRace(picks: string[], cards: Card[]): number {
	const order = arrival(cards);
	if (picks.length === 1) return picks[0] === order[0] ? GAGNANT : 0;
	return picks.length === order.length && picks.every((id, i) => id === order[i]) ? TIERCE : 0;
}

/** The AI backs the runner it dated earliest, as sure as its weakest date. It passes when it cannot date one or cannot split the first two. */
export function aiPick(cards: Card[], guesses: Guess[]): { id: string; confiance: number } | null {
	const years = guesses.map((g) => g.annee);
	if (years.some((y) => y === null)) return null;
	const first = Math.min(...(years as number[]));
	if (years.filter((y) => y === first).length > 1) return null;
	return { id: cards[years.indexOf(first)].id, confiance: Math.min(...guesses.map((g) => g.confiance)) };
}
