import { describe, expect, it } from 'vitest';
import type { Carte } from './blackjack.ts';
import { atteindre, conseilDuel, conseiller, garde, martingale, meilleur, mesurer, paris } from './ia.ts';

const main = (...rangs: number[]): Carte[] => rangs.map((rang) => ({ rang, enseigne: 0 }));

describe('what the AI of the room says is worked out from the rules', () => {
	it('knows what the house keeps at each table', () => {
		for (const pari of paris('roulette')) expect(garde(pari)).toBeCloseTo(1 / 37, 6);
		expect(garde(paris('machine')[0])).toBeGreaterThan(0.02);
		expect(garde(paris('machine')[0])).toBeLessThan(0.08);
		// The tortoise is the long shot and yet the bet the house keeps least of.
		const course = paris('course').map(garde);
		expect(course.indexOf(Math.min(...course))).toBe(3);
		// Played with the advice, blackjack is the cheapest table of the room: about one jeton in a hundred.
		expect(garde(paris('blackjack')[0])).toBeGreaterThan(0.008);
		expect(garde(paris('blackjack')[0])).toBeLessThan(0.016);
		// The figures kept for blackjack are those of the table's rules, played again here.
		const again = new Map(mesurer(300_000).issues.map(([chance, net]) => [net, chance]));
		for (const [chance, net] of paris('blackjack')[0].issues) expect(Math.abs(again.get(net)! - chance)).toBeLessThan(0.004);
		for (const table of ['roulette', 'machine', 'course', 'blackjack'] as const) for (const pari of paris(table)) expect(pari.issues.reduce((sum, [chance]) => sum + chance, 0)).toBeCloseTo(1, 6);
	});

	it('finds the chance to reach the price that the gambler’s ruin formula gives', () => {
		const [chance] = paris('roulette');
		const r = 19 / 18;
		expect(atteindre(100, 500, 50, chance).atteint).toBeCloseTo((r ** 2 - 1) / (r ** 10 - 1), 1);
		expect(atteindre(100, 500, 100, chance).atteint).toBeCloseTo((r - 1) / (r ** 5 - 1), 1);
		expect(atteindre(500, 500, 10, chance)).toEqual({ atteint: 1, indecis: 0 });
		// On a single number, staking it all: one coup, one chance in 37.
		expect(atteindre(100, 500, 100, paris('roulette')[1]).atteint).toBeCloseTo(1 / 37, 3);
	});

	it('advises the stake that reaches the price most often without ever risking the evening on one coup', () => {
		const [chance] = paris('roulette');
		expect(atteindre(100, 500, 100, chance).atteint).toBeGreaterThan(atteindre(100, 500, 5, chance).atteint + 0.05);
		const avis = meilleur(100, 500, paris('roulette'));
		// Under the cap, a bet that pays big gets there more often than an even chance: the advice is the best of what is allowed.
		expect(avis.chance).toBeGreaterThanOrEqual(atteindre(100, 500, 25, chance).atteint);
		// Never the whole pile, never more than a quarter of it: a loss leaves the visitor at the table.
		expect(avis.mise).toBeLessThanOrEqual(25);
		expect(avis.chance).toBeGreaterThan(0.1);
		expect(avis.chance).toBeLessThan(0.2);
		for (const pile of [3, 20, 100, 480, 1990, 4999])
			for (const table of ['roulette', 'machine', 'course', 'blackjack'] as const) expect(meilleur(pile, 5000, paris(table)).mise).toBeLessThanOrEqual(Math.max(1, pile / 4));
		expect(conseiller('roulette', { pile: 100, mise: 100, cible: 500 })).toContain('À 100 la mise, une seule perte et la pile est vide.');
		expect(() => meilleur(0, 500, paris('roulette'))).toThrow('Aucune mise possible');
	});

	it('says it in one sentence, with the figures', () => {
		const dit = conseiller('roulette', { pile: 110, mise: 10, cible: 500 });
		expect(dit).toMatch(/^L'IA conseille : .+ sur une?/);
		expect(dit).toContain('Il vous manque 390 jetons');
		expect(dit).toMatch(/environ \d+ chances sur 100 d'y arriver avant zéro, contre .+ à 10 la mise/);
		expect(dit).toContain('la maison garde 2,7 jetons sur 100 misés');
		expect(conseiller('course', { pile: 1850, mise: 50, cible: 500 })).toContain("Le mieux est d'aller le défier.");
		expect(conseiller('machine', { pile: 300, mise: 5, cible: null })).toContain("il n'y a plus rien à racheter");
		expect(conseiller('blackjack', { pile: 0, mise: 5, cible: 500 })).toBe("L'IA : plus un jeton à miser.");
	});

	it('weighs every card to come against the Gardien, who draws until it is ahead', () => {
		// Standing low hands the manche over: the Gardien only has to pass 12.
		expect(conseilDuel(main(10, 2), main(10)[0]).coup).toBe('tirer');
		expect(conseilDuel(main(10, 10), main(6)[0]).coup).toBe('rester');
		expect(conseilDuel(main(10, 9, 2), main(9)[0]).coup).toBe('rester');
		expect(conseilDuel(main(10, 2), main(10)[0]).pourquoi).toMatch(/Rester à 12 ne gagne que \d+ manches sur 100/);
	});

	it('names the martingale when three stakes in a row are raised after a loss', () => {
		expect(martingale([{ mise: 5, rendu: 0 }, { mise: 10, rendu: 0 }, { mise: 25, rendu: 50 }])).toBe(true);
		expect(martingale([{ mise: 5, rendu: 10 }, { mise: 10, rendu: 0 }, { mise: 25, rendu: 0 }])).toBe(false);
		expect(martingale([{ mise: 10, rendu: 0 }, { mise: 10, rendu: 0 }, { mise: 10, rendu: 0 }])).toBe(false);
		expect(martingale([{ mise: 5, rendu: 0 }, { mise: 10, rendu: 0 }])).toBe(false);
	});
});
