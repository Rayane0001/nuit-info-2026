/** The museum's floor plan, without any 3D: where the walls, frames and doors are, where the pawn may walk, what is within reach. Metres; the timeline wall faces +z. */
import { STAMPS, type StampId } from '#lib/passport.svelte.ts';

/** The hall: x ∈ [−HALL_X, HALL_X], z ∈ [−HALL_Z, HALL_Z]; the timeline hangs on its north wall (z = −HALL_Z). */
export const HALL_X = 10;
export const HALL_Z = 5;
/** The 2046 corridor opens in the east wall: x ∈ [HALL_X, CORRIDOR_END], z ∈ [−CORRIDOR_Z, CORRIDOR_Z]. */
export const CORRIDOR_END = 28;
export const CORRIDOR_Z = 2.6;
export const BODY = 0.35;
/** Frames on the timeline wall, centre to centre. */
export const SPACING = 1.9;
// Off the hall's axis, so the arrows to the first gap are not hidden behind the visitor's own back.
export const SPAWN: [number, number] = [-2.6, 3.2];

/** The casino comes first: nearest the entrance, and on the left once the camera faces the doors. `what` says in plain words what is behind each. */
/** The Cabinet du Conservateur has a door but no passport stamp: it is where a visitor hands the museum to their AI, not a room to complete. */
export const DOORS: { id: Exclude<StampId, 'couloir'> | 'cabinet'; title: string; href: string; z: number; what: string }[] = [
	{ id: 'hasards', title: STAMPS.hasards, href: '/casino', z: 3, what: 'Casino · 4 jeux en 3D' },
	{ id: 'recolement', title: STAMPS.recolement, href: '/recolement', z: 1, what: "Enquête · trouvez l'erreur" },
	{ id: 'boutique', title: STAMPS.boutique, href: '/boutique', z: -1, what: "Boutique · s'équiper pour 2046" },
	{ id: 'cabinet', title: 'Cabinet du Conservateur', href: '/cabinet', z: -3, what: 'Votre IA visite le musée' }
];

/** Where a timeline item hangs, and where the pawn stands to use gap g (between items g − 1 and g). */
export const frameX = (i: number, count: number) => (i - (count - 1) / 2) * SPACING;
export const gapX = (g: number, count: number) => (g - count / 2) * SPACING;
export const GAP_Z = -HALL_Z + 1.1;

/** The seven memories along the corridor: premières on the north wall (left when walking to 2046), dernières on the south. */
export const memoryX = (i: number) => 12.5 + i * 2.1;
export const memoryZ = (wall: 'premiere' | 'derniere') => (wall === 'premiere' ? -CORRIDOR_Z : CORRIDOR_Z);

export type Reach = { kind: 'gap'; gap: number } | { kind: 'frame'; index: number } | { kind: 'door'; id: (typeof DOORS)[number]['id'] } | { kind: 'memory'; id: string } | null;
/** `read`: the inventory is over, so the frames on the wall can be read one by one. */
export type Layout = { count: number; open: number[]; lineOpen: boolean; read: boolean; memories: { id: string; wall: 'premiere' | 'derniere'; alive: boolean }[] };

/** Furniture the pawn walks round: two benches mid-hall, a palm in each corner. Centre x, z and half-sizes. */
export const OBSTACLES = [
	{ x: -5, z: 0.9, hx: 1.1, hz: 0.3 },
	{ x: 5, z: 0.9, hx: 1.1, hz: 0.3 },
	...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * (HALL_X - 0.7), z: sz * (HALL_Z - 0.7), hx: 0.35, hz: 0.35 })))
];
const blocked = (x: number, z: number) => OBSTACLES.some((o) => Math.abs(x - o.x) < o.hx + BODY && Math.abs(z - o.z) < o.hz + BODY);
const inHall = (x: number, z: number) => Math.abs(x) <= HALL_X - BODY && Math.abs(z) <= HALL_Z - BODY && !blocked(x, z);
const inCorridor = (x: number, z: number) => x >= HALL_X - BODY - 0.01 && x <= CORRIDOR_END - BODY && Math.abs(z) <= CORRIDOR_Z - BODY;
export const free = (x: number, z: number, lineOpen: boolean) => inHall(x, z) || (lineOpen && inCorridor(x, z));
export const inCorridorZone = (x: number) => x > HALL_X + 0.3;
export type Zone = 'portes' | 'hall' | 'couloir';
/** Near the west wall the camera turns to face the three doors, as it turns east in the corridor. */
export const zoneOf = (x: number): Zone => (inCorridorZone(x) ? 'couloir' : x < -HALL_X + 4.5 ? 'portes' : 'hall');

/** One step from (x, z) towards (x + dx, z + dz), sliding along a wall rather than stopping dead on it. */
export function move(x: number, z: number, dx: number, dz: number, lineOpen: boolean): [number, number] {
	if (free(x + dx, z + dz, lineOpen)) return [x + dx, z + dz];
	if (free(x + dx, z, lineOpen)) return [x + dx, z];
	if (free(x, z + dz, lineOpen)) return [x, z + dz];
	return [x, z];
}

/** What the pawn can use from where it stands: the nearest open gap, a frame to read, a door or a living memory. */
export function reach(x: number, z: number, l: Layout): Reach {
	if (z < GAP_Z + 0.8 && x < HALL_X) {
		const g = l.open.map((g) => ({ g, d: Math.abs(gapX(g, l.count) - x) })).sort((a, b) => a.d - b.d)[0];
		if (g && g.d < 0.75) return { kind: 'gap', gap: g.g };
		const i = Math.round(x / SPACING + (l.count - 1) / 2);
		if (l.read && i >= 0 && i < l.count && Math.abs(frameX(i, l.count) - x) < 0.6) return { kind: 'frame', index: i };
	}
	if (x < -HALL_X + 1.4) {
		const door = DOORS.find((d) => Math.abs(d.z - z) < 0.9);
		if (door) return { kind: 'door', id: door.id };
	}
	if (inCorridorZone(x)) {
		const m = l.memories.find((m, i) => m.alive && Math.abs(memoryX(i) - x) < 1 && Math.sign(memoryZ(m.wall)) === Math.sign(z) && Math.abs(z) > 0.4);
		if (m) return { kind: 'memory', id: m.id };
	}
	return null;
}

/** Where the pawn stands to use something, for a tap or the guided visit to walk it there. */
export function standFor(r: NonNullable<Reach>, l: Layout): [number, number] {
	if (r.kind === 'gap') return [gapX(r.gap, l.count), GAP_Z + 0.3];
	if (r.kind === 'frame') return [frameX(r.index, l.count), GAP_Z + 0.3];
	if (r.kind === 'door') return [-HALL_X + 0.9, DOORS.find((d) => d.id === r.id)!.z];
	const i = l.memories.findIndex((m) => m.id === r.id);
	return [memoryX(i), Math.sign(memoryZ(l.memories[i].wall)) * 0.9];
}

/** The legs of a walk to (tx, tz): through the doorway when it crosses the east wall. */
export function route(x: number, z: number, tx: number, tz: number): [number, number][] {
	const door: [number, number] = [HALL_X, Math.max(-1.2, Math.min(1.2, (z + tz) / 2))];
	return inCorridorZone(x) !== inCorridorZone(tx) ? [door, [tx, tz]] : [[tx, tz]];
}
