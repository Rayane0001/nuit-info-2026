import { describe, expect, it, vi } from 'vitest';
import { DEFIS, MISES, Partie } from './partie.svelte.ts';

describe('the stake', () => {
	it('is any whole number of jetons from 1 to what is left, and nothing else', () => {
		const p = new Partie();
		for (const n of [0, -5, 2.5, NaN, Infinity, 101]) expect(p.miser(n)).toBe(false);
		expect(p.mise).toBe(MISES[1]);
		expect([p.miser(1), p.miser(37), p.miser(100)]).toEqual([true, true, true]);
		// Part of the pile already lies on the table: only the rest can be staked.
		expect(p.miser(60, 50)).toBe(false);
		expect(p.mise).toBe(100);
	});

	it('never opens a coup on nothing, on less than nothing or on more than the pile', () => {
		const p = new Partie();
		for (const n of [0, -10, 1.5, 101]) expect(() => p.open(n)).toThrow();
		expect([p.pile, p.busy]).toEqual([100, false]);
	});

	it('steps to the next jeton from a typed stake, and comes down to what the pile can pay', () => {
		vi.stubGlobal('cancelAnimationFrame', () => {});
		const p = new Partie();
		p.miser(37);
		p.changer(1);
		expect(p.mise).toBe(50);
		p.changer(-1);
		expect(p.mise).toBe(25);
		p.miser(3);
		p.changer(-1);
		expect(p.mise).toBe(3);
		p.miser(80);
		p.open(80);
		p.close(80, 0);
		expect([p.pile, p.mise, p.ruine]).toEqual([20, 20, false]);
		p.open(20);
		p.close(20, 0);
		expect(p.ruine).toBe(true);
		vi.unstubAllGlobals();
	});
});

describe('the coups', () => {
	it('refuses half a jeton coming back: what a table pays is a whole number', () => {
		vi.stubGlobal('cancelAnimationFrame', () => {});
		const p = new Partie();
		p.open(25);
		expect(() => p.close(25, 37.5)).toThrow(/demi-jeton/);
		expect(() => p.close(25, -1)).toThrow();
		vi.unstubAllGlobals();
	});

	it('shows what a lost coup cost, stake or toll, until the next coup starts', () => {
		vi.stubGlobal('cancelAnimationFrame', () => {});
		const p = new Partie();
		p.calme = true;
		p.open(40);
		p.close(40, 15);
		expect(p.perte).toMatchObject({ montant: 25, pari: true });
		p.open(10);
		expect(p.perte).toBe(null);
		p.close(10, 20);
		expect(p.perte).toBe(null);
		p.open(30);
		p.close(30, 0, false);
		expect(p.perte).toMatchObject({ montant: 30, pari: false });
		vi.unstubAllGlobals();
	});

	it('clears the advice once the coup it was for is played', () => {
		vi.stubGlobal('cancelAnimationFrame', () => {});
		const p = new Partie();
		p.demander('roulette');
		expect(p.avis).toMatch(/^L'IA conseille : .+ Il vous manque 400 jetons/);
		p.open(10);
		expect(p.avis).toBe('');
		vi.unstubAllGlobals();
	});

	it('names the martingale once, when three stakes in a row were each raised after a loss; a toll is not a stake', () => {
		vi.stubGlobal('cancelAnimationFrame', () => {});
		const p = new Partie();
		const coup = (stake: number, pari = true) => {
			p.open(stake);
			p.close(stake, 0, pari);
		};
		coup(5);
		coup(10);
		// A toll paid in between is no bet: it neither counts nor breaks the run.
		coup(1, false);
		expect(p.avis).toBe('');
		coup(20);
		expect(p.avis).toMatch(/martingale/);
		coup(40);
		expect(p.avis).toBe('');
		vi.unstubAllGlobals();
	});
});

describe('the duels of the Gardien', () => {
	it('open one after the other, each dearer, until every memory is bought back', () => {
		const p = new Partie();
		expect(DEFIS.map((d) => d.prix)).toEqual([500, 2000, 5000]);
		expect(p.pret).toBe(false);
		p.pile = 500;
		expect([p.pret, p.defi.prix, p.defi.manches, p.peage]).toEqual([true, 500, 2, 200]);
		p.gagnes = 1;
		expect([p.pret, p.defi.prix, p.defi.manches, p.peage]).toEqual([false, 2000, 3, 800]);
		p.pile = 9000;
		p.gagnes = DEFIS.length;
		expect([p.fini, p.pret]).toEqual([true, false]);
	});
});
