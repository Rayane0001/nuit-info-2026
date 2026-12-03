import { describe, expect, it } from 'vitest';
import { LAMPS, lampSpot } from '#lib/entrance3d.ts';

describe('entrance lamps', () => {
	it('hang inside the corridor, alternating sides, each further than the last', () => {
		const spots = Array.from({ length: LAMPS }, (_, i) => lampSpot(i));
		for (const [i, [x, , z]] of spots.entries()) {
			expect(Math.abs(x)).toBeLessThan(0.6);
			if (i) expect(z).toBeLessThan(spots[i - 1][2]), expect(Math.sign(x)).not.toBe(Math.sign(spots[i - 1][0]));
		}
	});
});
