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
});
