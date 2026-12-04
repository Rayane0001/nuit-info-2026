import { describe, expect, it } from 'vitest';
import { HALF } from '#lib/casino/plan.ts';
import { CAS } from '#lib/recoleur.ts';
import { DOOR, LUTRIN, SPOTS, START, TABLES, TABLE_Z, collide, near, type Poste } from './plan.ts';

const free = (x: number, z: number) => {
	const [cx, cz] = collide(x, z);
	return Math.hypot(cx - x, cz - z) < 1e-6;
};

describe('the floor plan of the Récolement room', () => {
	it('collide always lands on a free spot, inside the walls', () => {
		for (let x = -7; x <= 7; x += 0.25)
			for (let z = -7; z <= 7; z += 0.25) {
				const [cx, cz] = collide(x, z);
				expect(Math.abs(cx)).toBeLessThan(HALF);
				expect(Math.abs(cz)).toBeLessThan(HALF);
				expect(free(cx, cz)).toBe(true);
			}
	});

	it('nobody walks through a table, behind it or through the lectern', () => {
		for (const cas of CAS) {
			expect(free(TABLES[cas], TABLE_Z), cas).toBe(false);
			expect(free(TABLES[cas], TABLE_Z - 0.95), cas).toBe(false);
		}
		expect(free(...LUTRIN)).toBe(false);
	});

	it('every place can be stood at, and is within reach from there', () => {
		for (const poste of [...CAS, 'journal', 'registre'] as Poste[]) {
			const [x, z] = SPOTS[poste].stand;
			expect(free(x, z), poste).toBe(true);
			expect(near(x, z), poste).toBe(poste);
		}
		expect(near(...DOOR)).toBe('porte');
	});

	it('the visitor comes in on free floor, with nothing to use yet', () => {
		expect(free(START.x, START.z)).toBe(true);
		expect(near(START.x, START.z)).toBeNull();
	});
});
