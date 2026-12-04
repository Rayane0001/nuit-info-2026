import { describe, expect, it } from 'vitest';
import { GAP_Z, HALL_X, gapX, memoryX, move, reach, route, standFor, type Layout } from './plan.ts';

const layout = (over: Partial<Layout> = {}): Layout => ({
	count: 4,
	open: [1, 3],
	lineOpen: false,
	memories: [
		{ id: 'a', wall: 'premiere', alive: true },
		{ id: 'b', wall: 'derniere', alive: false }
	],
	...over
});

describe('the museum floor plan', () => {
	it('keeps the pawn out of the 2046 corridor until the line opens, sliding along the wall', () => {
		const [x, z] = move(HALL_X - 0.4, 0, 1, 0.2, false);
		expect(x).toBeLessThan(HALL_X);
		expect(z).toBeCloseTo(0.2);
		expect(move(HALL_X - 0.4, 0, 1, 0, true)[0]).toBeGreaterThan(HALL_X);
	});

	it('walks round the benches instead of through them', () => {
		const [x, z] = move(-5, 2, 0, -0.5, false);
		expect([x, z]).toEqual([-5, 2]);
		expect(move(-5, 0, 0, 0.5, false)[1]).toBe(0);
	});

	it('reaches only open gaps, doors on the west wall, and living memories', () => {
		const l = layout({ lineOpen: true });
		expect(reach(gapX(3, 4), GAP_Z + 0.3, l)).toEqual({ kind: 'gap', gap: 3 });
		expect(reach(gapX(2, 4), GAP_Z + 0.3, l)).toBeNull();
		expect(reach(-HALL_X + 0.6, 0, l)).toEqual({ kind: 'door', id: 'recolement' });
		expect(reach(memoryX(0), -1.2, l)).toEqual({ kind: 'memory', id: 'a' });
		expect(reach(memoryX(1), 1.2, l)).toBeNull();
	});

	it('stands the pawn where it can use what it walked to', () => {
		const l = layout({ lineOpen: true });
		for (const r of [{ kind: 'gap', gap: 1 }, { kind: 'door', id: 'boutique' }, { kind: 'memory', id: 'a' }] as const) expect(reach(...standFor(r, l), l)).toEqual(r);
	});

	it('walks through the doorway, never through the wall, to reach the corridor', () => {
		const legs = route(0, 4, 20, -1);
		expect(legs).toHaveLength(2);
		expect(legs[0][0]).toBe(HALL_X);
		expect(Math.abs(legs[0][1])).toBeLessThanOrEqual(1.2);
		expect(route(0, 4, 3, -3)).toEqual([[3, -3]]);
	});
});
