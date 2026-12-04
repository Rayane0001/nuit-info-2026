import { describe, expect, it } from 'vitest';
import { columnsFor, fitDistance, plaqueSlot } from './plaques3d.ts';

describe('plaque wall layout', () => {
	it('centres the grid and curves its edges towards the viewer', () => {
		const first = plaqueSlot(0, 10, 20), last = plaqueSlot(9, 10, 20), below = plaqueSlot(10, 10, 20);
		expect(first.x).toBeCloseTo(-last.x);
		expect(first.z).toBeCloseTo(last.z);
		expect(first.z).toBeGreaterThan(0);
		expect(below.y).toBeLessThan(first.y);
		expect(first.y).toBeCloseTo(-below.y);
	});
	it('stands further back for a narrow screen', () => {
		expect(fitDistance(4, 20, 0.5)).toBeGreaterThan(fitDistance(4, 20, 1));
	});
});

describe('plaque columns', () => {
	it('uses more columns on wide screens and centres a short last row', () => {
		expect(columnsFor(3.2, 20)).toBeGreaterThan(columnsFor(1, 20));
		expect(plaqueSlot(14, 7, 20).x).toBeCloseTo(-plaqueSlot(19, 7, 20).x);
	});
});
