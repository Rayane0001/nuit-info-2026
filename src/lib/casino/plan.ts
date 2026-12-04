/** The floor plan of the room, without any 3D: where things are, where a visitor can walk, what is within reach. */
export type Spot = 'entree' | 'roulette' | 'machine' | 'course' | 'blackjack' | 'coffre';
/** What a visitor can walk up to and use. */
export type Lieu = Exclude<Spot, 'entree'> | 'porte';
export type Vue = 'premiere' | 'troisieme' | 'ensemble';
export type Vec3 = [number, number, number];
/** A piece of a table that can be clicked in the room once the visitor is at that table. */
export type Part = { kind: 'lancer' | 'levier' | 'depart' | 'sabot' } | { kind: 'case' | 'coureur'; n: number };
export type Hit = { lieu: Lieu; part: Part | null };

export type Place = {
	/** Where the visitor stands. */
	stand: [number, number];
	/** Overview camera: what it frames, and how close. */
	focus: Vec3;
	zoom: number;
	/** Where the table's jetons come from. */
	top: Vec3;
	/** First and third person, once at the table: where the camera sits, what it looks at, the half-width it must keep in frame, and where the AI waits, in frame and out of the way. `pile`: the jetons leave the AI and stand there, where the camera sees them; small when it is on a table. `proche`: a closer shot the table can ask for, as the race does while the visitor picks an animal. */
	seat?: { eye: Vec3; look: Vec3; span: number; orb: Vec3; pile?: Vec3; proche?: { eye: Vec3; look: Vec3; span: number } };
};
export const SPOTS: Record<Spot, Place> = {
	entree: { stand: [-2.6, 3.4], focus: [0, 1.2, 0], zoom: 1, top: [-2.6, 1, 3.4] },
	roulette: { stand: [-1, 2.9], focus: [0.5, 0.9, 1.6], zoom: 1.7, top: [1.3, 1.15, 1.3], seat: { eye: [-1.5, 3.1, 3.85], look: [1, 0.5, 1.6], span: 2.3, orb: [3.1, 1.8, 0.1], pile: [-0.5, 0, -0.7] } },
	machine: { stand: [1.5, -3.3], focus: [2.3, 1.3, -4.3], zoom: 2.2, top: [2.4, 1.7, -4.5], seat: { eye: [2.4, 1.75, -2.75], look: [2.4, 1.45, -4.6], span: 1.5, orb: [1.2, 1.85, -5.1] } },
	course: { stand: [-3.1, -1.2], focus: [-3.9, 0.8, -1.4], zoom: 1.6, top: [-5, 0.95, -1.5], seat: { eye: [-0.6, 3.2, -1.5], look: [-5, 0.5, -1.5], span: 3.2, orb: [-3, 1, -3.5], proche: { eye: [-0.6, 2.2, -1.5], look: [-5, 1.15, -1.5], span: 2 } } },
	// At the blackjack table the croupier holds the bank behind the straight edge; the AI floats beside it and only advises.
	blackjack: { stand: [-1.5, -3.5], focus: [-1.5, 1, -4.6], zoom: 2, top: [-1.5, 1, -5.1], seat: { eye: [-1.5, 2.3, -2.8], look: [-1.5, 1.05, -5.05], span: 1.75, orb: [-0.1, 1.4, -5.45], pile: [-2.5, 0.93, -5.4] } },
	// The cashier's desk, where the Gardien keeps the memory at stake. The pawn stands to one side of it: in the middle, its head would hide the cards from the camera behind it.
	coffre: { stand: [4.6, 0.2], focus: [5, 1.3, 1.1], zoom: 2.2, top: [5.6, 1.15, 1.1], seat: { eye: [2.7, 2, 1.1], look: [5.5, 1.4, 1.1], span: 1.45, orb: [4.9, 1.1, 2.9], pile: [5.5, 1.12, 2] } }
};
export const DOOR: [number, number] = [-5.4, 3.6];

/** Half the room, wall to wall, and the room a visitor's body takes. */
export const HALF = 6;
const BODY = 0.35;
const LIMIT = HALF - 0.1 - BODY;
const WHEEL = { x: 1.3, z: 1.3, r: 1.75 };
/** The slot machine, the race track, the cashier's desk and the blackjack table, each against a wall. */
const BOXES = [
	{ x: -1.5, z: -5.05, w: 3, d: 1.6 },
	{ x: 2.4, z: -5.1, w: 1.7, d: 1.2 },
	{ x: -5, z: -1.5, w: 1.8, d: 6.2 },
	{ x: 5.6, z: 1.1, w: 0.7, d: 2.5 }
];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const inside = (v: number) => Math.abs(v) <= LIMIT + 1e-9;

/** The nearest free spot: inside the walls, outside the wheel and the two cabinets. */
export function collide(x: number, z: number): [number, number] {
	x = clamp(x, -LIMIT, LIMIT);
	z = clamp(z, -LIMIT, LIMIT);
	const dx = x - WHEEL.x;
	const dz = z - WHEEL.z;
	const away = Math.hypot(dx, dz);
	const keep = WHEEL.r + BODY;
	if (away < keep) {
		const k = away < 1e-6 ? 0 : keep / away;
		x = k ? WHEEL.x + dx * k : WHEEL.x - keep;
		z = k ? WHEEL.z + dz * k : WHEEL.z;
	}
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

/** What the visitor can use from where they stand. */
export function near(x: number, z: number): Lieu | null {
	if (Math.hypot(x - DOOR[0], z - DOOR[1]) < 1.1) return 'porte';
	if (x > 4.2 && Math.abs(z - 1.1) < 1.5) return 'coffre';
	if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < 3.3) return 'roulette';
	if (Math.hypot(x + 1.5, z + 4.4) < 1.7) return 'blackjack';
	if (Math.hypot(x - 2.4, z + 4.3) < 2) return 'machine';
	// The race is reached from anywhere around its track: either side, and behind the starting line.
	if (Math.hypot(Math.max(Math.abs(x + 5) - 0.9, 0), Math.max(Math.abs(z + 1.5) - 3.1, 0)) < 1.45) return 'course';
	return null;
}

export type Intent = { forward: number; strafe: number; turn: number; run?: boolean };
export type Walker = { x: number; z: number; yaw: number };
const SPEED = 3.4;
const RUN = 1.65;
const TURN = 2.4;
/** In the overview the camera never turns: « forward » is up the screen, toward −x −z. */
const UP_SCREEN = (-3 * Math.PI) / 4;

/** One frame of walking. Yaw 0 faces +z; forward is (sin yaw, cos yaw), right is (−cos yaw, sin yaw). `wall`: the room walked in, this one unless told. */
export function step(w: Walker, intent: Intent, dt: number, vue: Vue, wall = collide): Walker & { moved: boolean } {
	const overview = vue === 'ensemble';
	const yaw = overview ? w.yaw : w.yaw - intent.turn * TURN * dt;
	const side = intent.strafe + (overview ? intent.turn : 0);
	const push = Math.hypot(intent.forward, side);
	if (push < 0.05) return { x: w.x, z: w.z, yaw, moved: false };
	const basis = overview ? UP_SCREEN : yaw;
	const k = (SPEED * (intent.run ? RUN : 1) * dt) / Math.max(1, push);
	const vx = (Math.sin(basis) * intent.forward - Math.cos(basis) * side) * k;
	const vz = (Math.cos(basis) * intent.forward + Math.sin(basis) * side) * k;
	const [x, z] = wall(w.x + vx, w.z + vz);
	return { x, z, yaw: overview ? Math.atan2(vx, vz) : yaw, moved: true };
}

function crossesWheel(ax: number, az: number, bx: number, bz: number) {
	const [dx, dz] = [bx - ax, bz - az];
	const t = clamp(((WHEEL.x - ax) * dx + (WHEEL.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
	return Math.hypot(ax + dx * t - WHEEL.x, az + dz * t - WHEEL.z) < WHEEL.r + BODY - 1e-6;
}
/** Four ways round the wheel, far enough that two neighbours see each other. */
const AROUND = [0, 1, 2, 3].map((i): [number, number] => [WHEEL.x + Math.cos((i * Math.PI) / 2) * 3.1, WHEEL.z + Math.sin((i * Math.PI) / 2) * 3.1]);

/** Where the pawn walks when a button sends it to a table: straight if the wheel is not in the way, else round it. */
export function route(x: number, z: number, tx: number, tz: number): [number, number][] {
	const target: [number, number] = [tx, tz];
	// Shortest way over at most four turns: six points in all, so every path is simply tried.
	let best: { legs: [number, number][]; length: number } | null = null;
	const walk = (from: [number, number], legs: [number, number][], length: number) => {
		if (best && length >= best.length) return;
		if (!crossesWheel(...from, ...target)) best = { legs: [...legs, target], length: length + Math.hypot(tx - from[0], tz - from[1]) };
		for (const via of AROUND) if (!legs.includes(via) && !crossesWheel(...from, ...via)) walk(via, [...legs, via], length + Math.hypot(via[0] - from[0], via[1] - from[1]));
	};
	walk([x, z], [], 0);
	if (!best) throw new Error(`No way from ${x}, ${z} to ${tx}, ${tz}`);
	return (best as { legs: [number, number][] }).legs;
}
