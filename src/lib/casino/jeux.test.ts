import { describe, expect, it } from 'vitest';
import { bluff } from '#lib/collection.ts';
import { recorded } from '#lib/roulette.ts';
import { GAGNANT, JACKPOT, REELS, TIERCE, aiPick, arrival, paysLine, paysRace, respin, runners, tirage } from './jeux.ts';

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe('machine à sous', () => {
	it('deals the whole bluff deck, each card once, the same way for the same seed', () => {
		for (const seed of SEEDS) {
			const order = tirage(seed);
			expect(new Set(order.map((c) => c.id)).size).toBe(bluff.length);
			expect(tirage(seed)).toEqual(order);
		}
	});

	it('a respin keeps held reels and never shows a card twice', () => {
		for (const seed of SEEDS) {
			const order = tirage(seed);
			for (const held of [[false, false, false], [true, false, true], [true, true, true], [false, true, false]]) {
				const line = respin(order, held);
				expect(line).toHaveLength(REELS);
				held.forEach((h, i) => h && expect(line[i]).toBe(order[i]));
				expect(new Set(line.map((c) => c.id)).size).toBe(REELS);
				if (!held.some(Boolean)) expect(line).toEqual(order.slice(REELS, REELS * 2));
			}
		}
	});

	it('pays only three true accidents', () => {
		const [yes, no] = [bluff.filter((c) => c.accident), bluff.filter((c) => !c.accident)];
		expect(paysLine(yes.slice(0, 3))).toBe(JACKPOT);
		expect(paysLine([yes[0], yes[1], no[0]])).toBe(0);
		expect(paysLine(no.slice(0, 3))).toBe(0);
	});

	it('keeps a house edge on a blind pull, and rewards knowing the collection', () => {
		const mean = (hold: (accident: boolean) => boolean) =>
			SEEDS.reduce((sum, seed) => {
				const order = tirage(seed);
				return sum + paysLine(respin(order, order.slice(0, REELS).map((c) => hold(c.accident))));
			}, 0) / SEEDS.length;
		expect(mean(() => false)).toBeLessThan(1);
		expect(mean((accident) => accident)).toBeGreaterThan(2);
	});
});

describe('course des paris', () => {
	it('lines up three sourced past cards with three different years', () => {
		for (const seed of SEEDS) {
			const cards = runners(seed);
			expect(cards).toHaveLength(3);
			expect(new Set(cards.map((c) => c.year)).size).toBe(3);
			expect(cards.every((c) => c.kind !== 'souvenir' && c.year <= 2026 && c.source.startsWith('https://'))).toBe(true);
		}
	});

	it('finishes in the order of the dates and pays winner ×3, exact tiercé ×6', () => {
		for (const seed of SEEDS) {
			const cards = runners(seed);
			const order = arrival(cards);
			const years = order.map((id) => cards.find((c) => c.id === id)!.year);
			expect(years).toEqual([...years].sort((a, b) => a - b));
			expect(paysRace([order[0]], cards)).toBe(GAGNANT);
			expect(paysRace([order[1]], cards)).toBe(0);
			expect(paysRace(order, cards)).toBe(TIERCE);
			expect(paysRace([order[0], order[2], order[1]], cards)).toBe(0);
			expect(paysRace([], cards)).toBe(0);
		}
	});

	it('the AI backs the runner it dated earliest, and passes on an undated card or a tie', () => {
		const cards = runners(1);
		const g = (annee: number | null, confiance: number) => ({ annee, confiance, phrase: '' });
		expect(aiPick(cards, [g(2015, 90), g(2009, 60), g(2020, 85)])).toEqual({ id: cards[1].id, confiance: 60 });
		expect(aiPick(cards, [g(2015, 90), g(null, 10), g(2020, 85)])).toBeNull();
		expect(aiPick(cards, [g(2015, 90), g(2015, 60), g(2020, 85)])).toBeNull();
		for (const seed of SEEDS) {
			const pick = aiPick(runners(seed), runners(seed).map((c) => recorded(c.id)));
			if (pick) expect(runners(seed).map((c) => c.id)).toContain(pick.id);
		}
	});
});
