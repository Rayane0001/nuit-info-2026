import { describe, expect, it } from 'vitest';
import { DOOR, HALF, SPOTS, collide, near, route, step, type Spot, type Walker } from './plan.ts';

const GRID: [number, number][] = [];
for (let x = -7; x <= 7; x += 0.25) for (let z = -7; z <= 7; z += 0.25) GRID.push([x, z]);
const free = (x: number, z: number) => {
	const [cx, cz] = collide(x, z);
	return Math.hypot(cx - x, cz - z) < 1e-6;
};
const still = { forward: 0, strafe: 0, turn: 0 };

describe('walking in the room', () => {
	it('collide always lands on a free spot, inside the walls', () => {
		for (const [x, z] of GRID) {
			const [cx, cz] = collide(x, z);
			expect(Math.abs(cx)).toBeLessThan(HALF);
			expect(Math.abs(cz)).toBeLessThan(HALF);
			expect(free(cx, cz)).toBe(true);
			// Outside the wheel, the slot machine and the track.
			expect(Math.hypot(cx - 1.3, cz - 1.3)).toBeGreaterThanOrEqual(2.1 - 1e-6);
			expect(Math.abs(cx - 2.4) < 0.75 && Math.abs(cz + 5.1) < 0.5).toBe(false);
			expect(Math.abs(cx + 5) < 0.75 && Math.abs(cz + 1.5) < 3.1).toBe(false);
		}
	});

	it('every place a visitor is sent to is free', () => {
		for (const spot of Object.keys(SPOTS) as Spot[]) expect(free(...SPOTS[spot].stand)).toBe(true);
	});

	it('walks where it faces, strafes to its right, and turns right with a positive turn', () => {
		const from: Walker = { x: -3, z: 4, yaw: 0 };
		const ahead = step(from, { ...still, forward: 1 }, 0.1, 'premiere');
		expect(ahead.z).toBeGreaterThan(from.z);
		expect(ahead.x).toBeCloseTo(from.x);
		// Facing +z, the right hand is toward −x.
		expect(step(from, { ...still, strafe: 1 }, 0.1, 'troisieme').x).toBeLessThan(from.x);
		expect(step(from, { ...still, turn: 1 }, 0.1, 'premiere')).toMatchObject({ moved: false, x: from.x, z: from.z });
		expect(step(from, { ...still, turn: 1 }, 0.1, 'premiere').yaw).toBeLessThan(0);
		expect(step(from, still, 0.1, 'premiere').moved).toBe(false);
	});

	it('a diagonal is no faster than a straight line', () => {
		const from: Walker = { x: -3, z: 4, yaw: 0 };
		const straight = step(from, { ...still, forward: 1 }, 0.1, 'premiere');
		const diagonal = step(from, { forward: 1, strafe: 1, turn: 0 }, 0.1, 'premiere');
		expect(Math.hypot(diagonal.x - from.x, diagonal.z - from.z)).toBeCloseTo(Math.hypot(straight.x - from.x, straight.z - from.z));
	});

	it('runs faster than it walks, and the shut cashier desk is as solid as the tables', () => {
		const from: Walker = { x: -3, z: 4, yaw: 0 };
		const walk = step(from, { ...still, forward: 1 }, 0.1, 'premiere');
		const run = step(from, { ...still, forward: 1, run: true }, 0.1, 'premiere');
		expect(run.z - from.z).toBeGreaterThan((walk.z - from.z) * 1.4);
		expect(free(5.4, 1.1)).toBe(false);
	});

	it('in the overview, forward is up the screen and the pawn faces where it goes', () => {
		const moved = step({ x: 0, z: 4, yaw: 1 }, { ...still, forward: 1 }, 0.1, 'ensemble');
		expect(moved.x).toBeLessThan(0);
		expect(moved.z).toBeLessThan(4);
		expect(moved.yaw).toBeCloseTo((-3 * Math.PI) / 4);
	});

	it('never walks through the wheel, whatever the direction', () => {
		for (let a = 0; a < Math.PI * 2; a += 0.2) {
			let w: Walker = { x: 1.3 + Math.cos(a) * 4, z: 1.3 + Math.sin(a) * 4, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) };
			[w.x, w.z] = collide(w.x, w.z);
			for (let i = 0; i < 120; i++) w = step(w, { ...still, forward: 1 }, 0.05, 'premiere');
			expect(Math.hypot(w.x - 1.3, w.z - 1.3)).toBeGreaterThanOrEqual(2.1 - 1e-6);
		}
	});
});

describe('what is within reach', () => {
	it('each table is within reach from where its visitor stands, and the entrance is in reach of nothing', () => {
		expect(near(...SPOTS.entree.stand)).toBeNull();
		for (const spot of ['roulette', 'machine', 'course'] as const) expect(near(...SPOTS[spot].stand)).toBe(spot);
		expect(near(DOOR[0] + 0.3, DOOR[1])).toBe('porte');
		// The race is reached from behind its starting line and all along its track, not only from the middle.
		for (const [x, z] of [[-5, 2.2], [-4.2, 2.3], [-3.4, 1], [-3.4, -4]] as const) expect(near(...collide(x, z))).toBe('course');
		expect(near(4.5, 4.8)).toBeNull();
	});
});

describe('the way to a table', () => {
	const crosses = (a: [number, number], b: [number, number]) => {
		for (let t = 0; t <= 1; t += 0.01) if (Math.hypot(a[0] + (b[0] - a[0]) * t - 1.3, a[1] + (b[1] - a[1]) * t - 1.3) < 2.1 - 1e-3) return true;
		return false;
	};

	it('ends at the table and goes round the wheel from anywhere in the room', () => {
		for (const [x, z] of GRID.filter(([gx, gz]) => free(gx, gz))) {
			for (const spot of Object.keys(SPOTS) as Spot[]) {
				const legs = route(x, z, ...SPOTS[spot].stand);
				expect(legs.at(-1)).toEqual(SPOTS[spot].stand);
				let from: [number, number] = [x, z];
				for (const to of legs) {
					expect(crosses(from, to)).toBe(false);
					from = to;
				}
			}
		}
	});
});
