import { describe, expect, it } from 'vitest';
import { DOORS, GAP_Z, HALL_X, SPAWN, frameX, gapX, memoryX, move, reach, route, standFor, zoneOf, type Layout } from './plan.ts';

const layout = (over: Partial<Layout> = {}): Layout => ({
	count: 4,
	open: [1, 3],
	lineOpen: false,
	read: false,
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
		for (const d of DOORS) expect(reach(-HALL_X + 0.6, d.z, l)).toEqual({ kind: 'door', id: d.id });
		expect(reach(memoryX(0), -1.2, l)).toEqual({ kind: 'memory', id: 'a' });
		expect(reach(memoryX(1), 1.2, l)).toBeNull();
	});

	it('lets the visitor read a frame on the wall once the inventory is over, never while a gap is open there', () => {
		expect(reach(frameX(2, 4), GAP_Z + 0.3, layout())).toBeNull();
		expect(reach(frameX(2, 4), GAP_Z + 0.3, layout({ read: true, open: [] }))).toEqual({ kind: 'frame', index: 2 });
		expect(reach(gapX(1, 4), GAP_Z + 0.3, layout({ read: true }))).toEqual({ kind: 'gap', gap: 1 });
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

	it('turns the camera to the doors near the west wall, and puts the casino door first, nearest the entrance', () => {
		expect([zoneOf(-HALL_X + 2), zoneOf(SPAWN[0]), zoneOf(HALL_X + 2)]).toEqual(['portes', 'hall', 'couloir']);
		expect(DOORS[0].id).toBe('hasards');
		expect(Math.abs(DOORS[0].z - SPAWN[1])).toBe(Math.min(...DOORS.map((d) => Math.abs(d.z - SPAWN[1]))));
	});
});
