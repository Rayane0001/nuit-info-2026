import { HALL_X } from './plan.ts';

type V = [x: number, y: number, z: number];
/**
 * The trailer, shot inside the museum: one camera move per line of the trailer, in its order.
 * Where the camera stands and what it looks at, at the start and at the end of the move; `s` seconds;
 * `white`: the shot looks into 2046's blank paper, which starts that many metres away; `erase`: the second a memory is un-drawn in front of it.
 */
export const SHOTS: { from: [V, V]; to: [V, V]; s: number; white?: number; erase?: number }[] = [
	// The whole hall from below the chandeliers so portrait screens see the gallery, never a lamp in the foreground.
	{ from: [[-1.6, 4.4, 13.5], [1.2, 1.5, -3]], to: [[-0.8, 3.8, 10.5], [0.8, 1.6, -3]], s: 2.6 },
	// Round the visitor and the object that lost its date, the wall of years behind.
	{ from: [[-6.2, 2.5, 6.4], [-2.6, 2.2, 2.6]], to: [[0.6, 2.9, 7], [-2.4, 2, 1]], s: 4.2 },
	// The line of 3 December 2026, at the mouth of the corridor.
	{ from: [[4.5, 2.6, 0.5], [HALL_X, 1.7, 0]], to: [[7, 2.2, 0.2], [HALL_X + 3, 1.7, 0]], s: 1.8, white: 26 },
	// Down the corridor of 2046, into the white.
	{ from: [[HALL_X + 0.6, 2.05, 0], [HALL_X + 7, 1.8, 0]], to: [[HALL_X + 9.5, 1.95, 0], [HALL_X + 17, 1.8, 0]], s: 3.4, white: 17, erase: 1 },
	// The title card: the hall square on, the wall of years at the back, drifting in.
	{ from: [[0, 3.1, 14], [0, 2.5, -5]], to: [[0, 3.1, 11], [0, 2.5, -5]], s: 16 }
];
