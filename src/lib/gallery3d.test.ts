import { describe, expect, it } from 'vitest';
import { STEP_RAD, WALL_R, fitCameraZ, frameAngle, gapAngle, lookAngle, yawBounds } from '#lib/gallery3d.ts';

describe('gallery3d layout math', () => {
	it('centres frames symmetrically at 11° steps and places each gap halfway between neighbours', () => {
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

	it('keeps camera near the centre on portrait phones and pulls back as the arc grows on wide screens', () => {
		expect(fitCameraZ(2, 0.78)).toBe(0.2);
		expect(fitCameraZ(10, 0.78)).toBe(0.2);

		const zStart = fitCameraZ(2, 1.85);
		const zFull = fitCameraZ(10, 1.85);
		expect(zFull).toBeGreaterThan(zStart);
		expect(WALL_R).toBe(9);
	});

	it('clamps yaw from the first frame to past the 2026 corridor opening', () => {
		const [minY, maxY] = yawBounds(6, 0);
		expect(minY).toBeLessThan(frameAngle(0, 6));
		expect(maxY).toBeGreaterThan(frameAngle(5, 6));
		expect(lookAngle(0, 3)).toBe(0);
	});
});
