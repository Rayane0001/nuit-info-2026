import { describe, expect, it } from 'vitest';
import { rng } from '#lib/roulette.ts';
import { banqueTire, conseil, gardienTire, naturel, rend as rendMain, sabot, valeur, type Carte } from './blackjack.ts';
import { ANIMAUX, courir, rend as rendCourse } from './course.ts';
import { ORDER, couleur, rend as rendPari, retour, tirer, total } from './roue.ts';
import { BANDE, GAINS, ligne, rend as rendLigne, suspense, tirer as tirerRouleaux } from './rouleaux.ts';

const main = (...rangs: number[]): Carte[] => rangs.map((rang, i) => ({ rang, enseigne: i % 4 }));

describe('roulette 0 — 36', () => {
	it('is a real wheel: 37 pockets, 18 red, 18 black, one green zero', () => {
		expect([...ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => i));
		const count = (c: string) => ORDER.filter((n) => couleur(n) === c).length;
		expect([count('rouge'), count('noir'), count('vert')]).toEqual([18, 18, 1]);
		expect([couleur(1), couleur(2), couleur(32), couleur(26)]).toEqual(['rouge', 'noir', 'rouge', 'noir']);
	});

	it('pays 2 on an even chance, 36 on the number, and the zero takes the even chances', () => {
		expect([rendPari('rouge', 14), rendPari('noir', 14), rendPari('pair', 14), rendPari('manque', 14), rendPari('passe', 14)]).toEqual([2, 0, 2, 2, 0]);
		expect([rendPari('n14', 14), rendPari('n15', 14), rendPari('n0', 0)]).toEqual([36, 0, 36]);
		expect([rendPari('rouge', 0), rendPari('pair', 0), rendPari('manque', 0)]).toEqual([0, 0, 0]);
		const mises = { rouge: 10, n14: 5, noir: 10 } as const;
		expect([total(mises), retour(mises, 14)]).toEqual([25, 200]);
	});

	it('draws every pocket, and the same deal draws the same numbers', () => {
		const random = rng(3);
		const seen = new Set(Array.from({ length: 2000 }, () => tirer(random)));
		expect(seen.size).toBe(37);
		expect(tirer(rng(3))).toBe(tirer(rng(3)));
	});
});

describe('slot machine', () => {
	it('pays three of a kind and two cherries, and never less than the stake', () => {
		expect(rendLigne(['sept', 'sept', 'sept'])).toBe(100);
		expect(rendLigne(['cerise', 'cerise', 'cerise'])).toBe(5);
		expect(rendLigne(['cerise', 'bar', 'cerise'])).toBe(2);
		expect(rendLigne(['cerise', 'bar', 'cloche'])).toBe(0);
		expect(rendLigne(['bar', 'bar', 'sept'])).toBe(0);
		expect(suspense(['bar', 'bar', 'sept'])).toBe(true);
		expect(Object.values(GAINS).every((g) => g > 1)).toBe(true);
	});

	it('gives back between 90 % and 100 % over every possible line', () => {
		let back = 0;
		for (const a of BANDE) for (const b of BANDE) for (const c of BANDE) back += rendLigne([a, b, c]);
		const rtp = back / BANDE.length ** 3;
		expect(rtp).toBeGreaterThan(0.9);
		expect(rtp).toBeLessThan(1);
		expect(ligne(tirerRouleaux(rng(1)))).toHaveLength(3);
	});
});

describe('animal race', () => {
	it('ranks the four animals, favours the favourite, and never pays more than a fair bet', () => {
		const random = rng(7);
		const wins = [0, 0, 0, 0];
		for (let i = 0; i < 4000; i++) {
			const ordre = courir(random);
			expect([...ordre].sort()).toEqual([0, 1, 2, 3]);
			wins[ordre[0]]++;
		}
		expect(wins[0]).toBeGreaterThan(wins[1]);
		expect(wins[2]).toBeGreaterThan(wins[3]);
		expect(wins[3]).toBeGreaterThan(0);
		for (const a of ANIMAUX) expect(a.chance * a.cote).toBeLessThanOrEqual(1);
		expect([rendCourse(3, [3, 0, 1, 2]), rendCourse(0, [3, 0, 1, 2])]).toEqual([8, 0]);
	});
});

describe('blackjack', () => {
	it('counts aces as 11 until that would bust', () => {
		expect(valeur(main(1, 6))).toEqual({ total: 17, souple: true });
		expect(valeur(main(1, 6, 9))).toEqual({ total: 16, souple: false });
		expect(valeur(main(1, 1, 9))).toEqual({ total: 21, souple: true });
		expect(naturel(main(1, 13))).toBe(true);
		expect(naturel(main(7, 7, 7))).toBe(false);
		expect(sabot(rng(1))).toHaveLength(208);
	});

	it('makes the bank draw to 16 and on a soft 17, and the Gardien until it is ahead', () => {
		expect([banqueTire(main(10, 6)), banqueTire(main(10, 7)), banqueTire(main(1, 6)), banqueTire(main(1, 7))]).toEqual([true, false, true, false]);
		expect([gardienTire(main(10, 7), main(10, 8)), gardienTire(main(10, 9), main(10, 8)), gardienTire(main(10, 2), main(10, 8, 9))]).toEqual([true, false, false]);
	});

	it('advises the chart: stand on a stiff hand against a weak card, draw against a strong one, double 11', () => {
		const advice = (hand: Carte[], up: number, canDouble = true) => conseil(hand, { rang: up, enseigne: 0 }, canDouble).coup;
		expect([advice(main(10, 6), 6), advice(main(10, 6), 10), advice(main(10, 2), 3), advice(main(10, 2), 4)]).toEqual(['rester', 'tirer', 'tirer', 'rester']);
		expect([advice(main(6, 5), 1), advice(main(6, 4), 10), advice(main(5, 4), 3), advice(main(5, 4), 2)]).toEqual(['doubler', 'tirer', 'doubler', 'tirer']);
		expect([advice(main(1, 7), 6), advice(main(1, 7), 6, false), advice(main(1, 7), 8), advice(main(1, 7), 10), advice(main(1, 6), 2), advice(main(1, 8), 6)]).toEqual(['doubler', 'rester', 'rester', 'tirer', 'tirer', 'doubler']);
		expect([advice(main(10, 7), 1), advice(main(6, 5, 2), 6, false), advice(main(3, 4), 6)]).toEqual(['rester', 'rester', 'tirer']);
	});

	it('pays 2,5 on a natural, 2 on a win, gives the stake back on a tie', () => {
		expect(rendMain(main(1, 13), main(10, 9))).toBe(2.5);
		expect(rendMain(main(1, 13), main(1, 12))).toBe(1);
		expect(rendMain(main(10, 9), main(10, 8))).toBe(2);
		expect(rendMain(main(10, 8), main(10, 8))).toBe(1);
		expect(rendMain(main(10, 8), main(10, 6, 9))).toBe(2);
		expect(rendMain(main(10, 8, 9), main(10, 6, 9))).toBe(0);
		expect(rendMain(main(10, 9, 2), main(1, 13))).toBe(0);
	});
});
