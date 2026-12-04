import { HALF, type Place } from '#lib/casino/plan.ts';
import { CAS, type Cas } from '#lib/recoleur.ts';

/** The floor plan of the Récolement room, without any 3D. It is the casino's square room, furnished for one inquiry. */
export type Poste = 'entree' | Cas | 'journal' | 'registre';
/** What a visitor can walk up to and use. */
export type Endroit = Exclude<Poste, 'entree'> | 'porte';
export type Touche = { lieu: Endroit };

/** Three tables in a row under the figure, one for each way a datum can spoil it. */
export const TABLES: Record<Cas, number> = { doublon: -3.4, conflit: 0, manquant: 3.4 };
export const TABLE_Z = -2.4;
/** West wall: the journal. East wall: the ledger on its lectern. */
export const JOURNAL_Z = 0.4;
export const LUTRIN: [number, number] = [5.2, 0.5];

// The pawn stands to one side of its table: in the middle, its head would hide the Récoleur and the piles from the camera behind it.
// The camera sits far back and only leans toward the table: the figure on the wall stays whole in the picture.
const table = (x: number): Place => ({ stand: [x + 1.05, -1.2], focus: [x, 1.5, -3.6], zoom: 1.5, top: [x, 1, -3.35], seat: { eye: [x * 0.5, 3, 3.4], look: [x * 0.35, 1.7, -5], span: 3.5, orb: [0, 0, 0] } });
export const SPOTS: Record<Poste, Place> = {
	entree: { stand: [0, 3.2], focus: [0, 1.2, -1], zoom: 1, top: [0, 1, 3.2] },
	doublon: table(TABLES.doublon),
	conflit: table(TABLES.conflit),
	manquant: table(TABLES.manquant),
	journal: { stand: [-3.7, JOURNAL_Z], focus: [-5, 1.8, JOURNAL_Z], zoom: 1.7, top: [-5.9, 1.5, JOURNAL_Z], seat: { eye: [-2.1, 2.1, JOURNAL_Z], look: [-5.9, 2.1, JOURNAL_Z], span: 2.5, orb: [0, 0, 0] } },
	registre: { stand: [3.7, LUTRIN[1]], focus: [5, 1.5, LUTRIN[1]], zoom: 2, top: [LUTRIN[0], 1.2, LUTRIN[1]], seat: { eye: [2.2, 2.1, LUTRIN[1]], look: [5.9, 1.9, LUTRIN[1]], span: 2.3, orb: [0, 0, 0] } }
};
/** The door of the casino's room, kept where it is: on the west wall, lit from the museum. */
export const DOOR: [number, number] = [-5.4, 3.6];
/** The visitor comes in facing the figure. */
export const START = { x: 0, z: 3.2, yaw: Math.PI };

const BODY = 0.35;
const LIMIT = HALF - 0.1 - BODY;
/** The north of the room, from the front of the tables to the shelf of piles: the Récoleur's side. And the lectern. */
const BOXES = [
	{ x: 0, z: -3.8, w: 2 * HALF, d: 4.2 },
	{ x: LUTRIN[0], z: LUTRIN[1], w: 1.1, d: 1.3 }
];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const inside = (v: number) => Math.abs(v) <= LIMIT + 1e-9;

/** The nearest free spot: inside the walls, outside the furniture. */
export function collide(x: number, z: number): [number, number] {
	x = clamp(x, -LIMIT, LIMIT);
	z = clamp(z, -LIMIT, LIMIT);
	for (const b of BOXES) {
		const hx = b.w / 2 + BODY;
		const hz = b.d / 2 + BODY;
		if (Math.abs(x - b.x) >= hx || Math.abs(z - b.z) >= hz) continue;
		// Out by the shortest way that does not go through a wall.
		const exits: [number, number][] = [[b.x - hx, z], [b.x + hx, z], [x, b.z - hz], [x, b.z + hz]];
		[x, z] = exits.filter(([ex, ez]) => inside(ex) && inside(ez)).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0];
	}
	return [x, z];
}

/** What the visitor can use from where they stand: the table they face, or the wall they are next to. */
export function near(x: number, z: number): Endroit | null {
	if (Math.hypot(x - DOOR[0], z - DOOR[1]) < 1.1) return 'porte';
	if (z < 0) return CAS.find((cas) => Math.abs(x - TABLES[cas]) < 1.7) ?? null;
	if (z > 2.2) return null;
	return x < -3.4 ? 'journal' : x > 3.6 ? 'registre' : null;
}
