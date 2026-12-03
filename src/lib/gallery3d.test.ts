import { describe, expect, it } from 'vitest';
import { STEP_RAD, WALL_R, fitCameraZ, frameAngle, gapAngle, lookAngle, wallDistance, yawBounds } from '#lib/gallery3d.ts';

describe('gallery3d layout math', () => {
	it('centres frames symmetrically and places each gap halfway between neighbours', () => {
		expect(frameAngle(0, 2)).toBeCloseTo(-STEP_RAD / 2, 6);
		expect(frameAngle(1, 2)).toBeCloseTo(STEP_RAD / 2, 6);
		expect(gapAngle(1, 2)).toBeCloseTo(0, 6);

		for (let count = 2; count <= 10; count++) {
			expect(frameAngle(0, count) + frameAngle(count - 1, count)).toBeCloseTo(0, 6);
			for (let g = 1; g < count; g++) {
				const mid = (frameAngle(g - 1, count) + frameAngle(g, count)) / 2;
				expect(gapAngle(g, count)).toBeCloseTo(mid, 6);
			}
		}
	});

	it('frames phone close to the wall and pulls back on wide screens as the arc grows', () => {
		const dPhone = wallDistance(0.82);
		expect(dPhone).toBeGreaterThan(5);
		expect(dPhone).toBeLessThan(WALL_R);
		expect(fitCameraZ(2, 0.82)).toBeCloseTo(-(WALL_R - dPhone), 6);

		const zStart = fitCameraZ(2, 1.85);
		const zFull = fitCameraZ(10, 1.85);
		expect(zFull).toBeGreaterThan(zStart);
	});

	it('clamps yaw from the first frame to past the 2026 corridor opening', () => {
		const [minY, maxY] = yawBounds(6, 0, true);
		expect(minY).toBeLessThan(frameAngle(0, 6));
		expect(maxY).toBeGreaterThan(frameAngle(5, 6));
		expect(lookAngle(0, 3)).toBe(0);
	});
});
