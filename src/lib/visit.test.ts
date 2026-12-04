import { describe, expect, it } from 'vitest';
import { Visit } from '#lib/visit.svelte.ts';
import { ROUND } from '#lib/inventory.ts';

describe('Visit inventory', () => {
	it('erases one future memory per wrong date, never below three, and counts the round', () => {
		const v = new Visit();
		v.inventoried(true);
		expect(v.alive).toHaveLength(7);
		for (let i = 1; i < ROUND; i++) v.inventoried(false);
		expect(v.alive).toHaveLength(3);
		expect(v.inventoryDone).toBe(true);
		v.restart();
		expect([v.results.length, v.alive.length]).toEqual([0, 7]);
	});

	it('comes back from a side room to its finished visit, and refuses a corrupted one', () => {
		const v = new Visit();
		for (let i = 0; i < ROUND; i++) v.inventoried(true);
		v.crossLine();
		for (let i = 0; i < 3; i++) v.place('toit');
		expect(v.phase).toBe('fin');

		const back = new Visit();
		expect(back.resume(v.snapshot())).toBe(true);
		expect([back.phase, back.tapis, back.alive, back.inventoryDone]).toEqual(['fin', 'toit', ['toit'], true]);

		const fresh = new Visit();
		expect(fresh.resume(null)).toBe(false);
		expect(fresh.resume('{pas du json')).toBe(false);
		expect(fresh.resume(v.snapshot().replace(/toit/g, 'faux'))).toBe(false);
		expect(fresh.phase).toBe('entree');
	});
});
