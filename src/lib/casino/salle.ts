import * as THREE from 'three';
import type { Carte } from './blackjack.ts';
import { createCartes } from './cartes.ts';
import type { Ordre } from './commande.ts';
import { BRASS, NEON, PAPER, decor, glow, inked, matte } from './decor.ts';
import { HALF, SPOTS, collide, near, route, step, type Hit, type Lieu, type Part, type Spot, type Vue } from './plan.ts';
import { ORDER } from './roue.ts';
import { createAmbiance } from './ambiance.ts';
import { pion } from './pion.ts';
import type { Cartel } from './tableaux.ts';
import { createTables } from './tables.ts';
import { createVues } from './vues.ts';

export type { Spot } from './plan.ts';

const CHIPS = 120;
/** Jetons one chip of the pile stands for. */
const UNIT = 5;
const FLYING = 24;
const CONFETTI = 70;
const WALK = 4.4;
const { clamp } = THREE.MathUtils;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const turnTo = (from: number, to: number, k: number) => from + wrap(to - from) * k;

export type SalleOptions<L = Lieu> = {
	reduced: boolean;
	/** A phone or a tablet: smaller textures, the same room. */
	light: boolean;
	/** Something in the room makes a noise: a jeton lands, a reel locks. */
	onson: (kind: 'jeton' | 'arret') => void; onnear: (lieu: L | null) => void;
};

/** The room and everyone in it: the visitor's pawn, the AI and its tray of jetons, the three tables, the cameras. */
export function createSalle({ reduced, light, onson, onnear }: SalleOptions) {
	const set = decor();
	const root = set.root;
	const tables = createTables(set, reduced, () => onson('arret'));
	const cartes = createCartes(reduced);
	const ambiance = createAmbiance(set, reduced, light);
	const vues = createVues(reduced);
	let time = 0;

	const blob = () => {
		const m = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
		m.rotation.x = -Math.PI / 2;
		m.position.y = 0.02;
		root.add(m);
		return m;
	};

	// The visitor: the museum's paper pawn, dressed for the evening.
	const visiteur = pion(reduced);
	const avatar = visiteur.g;
	const avatarShadow = blob();
	/** The pawn on the floor plan: two steps in from the door, facing the roulette. */
	const who = { x: -3.9, z: 3.6, yaw: 2.1, pitch: 0 };
	/** Where the body faces. Over the shoulder it turns to where it walks, while `who.yaw` stays where the visitor looks. */
	let face = who.yaw;
	let pace = 0;
	const stick = { x: 0, y: 0 };
	/** The push actually applied: it follows the keys with a short ease, so a step starts and stops without a jerk. */
	const drive = { forward: 0, strafe: 0 };

	// The AI: an ink sphere with one vermilion eye, floating over the jetons it shares with the visitor.
	const orb = new THREE.Group();
	const shell = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 16), new THREE.MeshBasicMaterial({ color: PAPER, side: THREE.BackSide }));
	const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), glow(NEON, 2.4));
	eye.position.z = 0.26;
	orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), matte(0x0b0b0b)), shell, eye);
	orb.position.set(-4.2, 1.6, 4.2);
	const gaze = new THREE.Vector3(0, 1, 0);
	const aim = new THREE.Vector3();
	let talking = false;

	// The common pile, on a tray under the orb.
	const bank = new THREE.Group();
	const tray = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.05, 32), matte(0x1b1a18)));
	tray.position.y = 0.03;
	const chipGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.052, 18);
	const chips = new THREE.InstancedMesh(chipGeometry, matte(0xffffff), CHIPS);
	const columns = [0, 1, 2].map((i) => [0.22, (i * Math.PI * 2) / 3]).concat(Array.from({ length: 9 }, (_, i) => [0.6, (i * Math.PI * 2) / 9]));
	const place = new THREE.Object3D();
	for (let i = 0; i < CHIPS; i++) {
		const [r, a] = columns[Math.floor(i / 10)];
		place.position.set(Math.cos(a) * r, 0.085 + (i % 10) * 0.056, Math.sin(a) * r);
		place.updateMatrix();
		chips.setMatrixAt(i, place.matrix);
		chips.setColorAt(i, new THREE.Color(i % 5 === 4 ? NEON : BRASS));
	}
	chips.count = 0;
	bank.add(tray, chips);
	bank.position.set(-4.2, 0, 4.2);
	let held = 0;
	let pop = 0;
	/** The pile shrinks to stand on a table. */
	let small = 1;
	const spotOfPile = new THREE.Vector3();
	const showBank = () => (chips.count = Math.max(0, Math.min(CHIPS, Math.round(held / UNIT))));

	const flying = Array.from({ length: FLYING }, () => {
		const mesh = new THREE.Mesh(chipGeometry, glow(BRASS, 1.25));
		mesh.visible = false;
		root.add(mesh);
		return { mesh, from: new THREE.Vector3(), to: () => new THREE.Vector3(), start: 0, land: () => {} };
	});

	const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONFETTI);
	const bits = Array.from({ length: CONFETTI }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, life: 0 }));
	bits.forEach((_, i) => confetti.setColorAt(i, new THREE.Color([NEON, PAPER, BRASS][i % 3]).multiplyScalar(1.3)));
	confetti.count = 0;
	confetti.frustumCulled = false;

	// A ring of light that runs across the floor on a big win.
	const wave = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), glow(BRASS, 2));
	(wave.material as THREE.MeshBasicMaterial).transparent = true;
	wave.rotation.x = -Math.PI / 2;
	wave.visible = false;
	let ripple = 1;

	root.add(avatar, orb, bank, confetti, wave);

	let spot: Spot = 'entree';
	/** Legs still to walk when a button, not the visitor's own keys, sends the pawn somewhere. */
	let path: [number, number][] = [];
	let legSince = 0;
	let arrived = () => {};
	let hop = 0;
	let jumps = 0;
	let shake = 0;
	let reach: Lieu | null = null;
	/** The table in play asked for its close shot. */
	let close = false;
	/** How much of the picture's height the table's buttons cover, from the bottom. */
	let cover = 0;

	function setVue(vue: Vue) {
		vues.set(vue);
		// The overview looks down through the ceiling and the two near walls.
		set.shell.visible = vue !== 'ensemble';
		ambiance.view(vue);
	}
	setVue('ensemble');

	/** The pawn walks there by itself; a table, once reached, holds the visitor until they leave it. */
	function goTo(next: Spot): Promise<void> {
		const [x, z] = SPOTS[next].stand;
		spot = next;
		arrived();
		if (reduced) {
			[who.x, who.z] = [x, z];
			path = [];
			return Promise.resolve();
		}
		path = route(who.x, who.z, x, z);
		legSince = time;
		return new Promise((done) => (arrived = done));
	}

	/** Back on their feet, where they stand. */
	function leave() {
		spot = 'entree';
		path = [];
		arrived();
	}

	function fly(count: number, from: () => THREE.Vector3, to: () => THREE.Vector3, land: (last: boolean) => void): Promise<void> {
		if (reduced || count === 0) {
			for (let i = 0; i < count; i++) land(i === count - 1);
			return Promise.resolve();
		}
		return new Promise((done) => {
			for (let i = 0; i < count; i++) {
				const f = flying[i];
				f.from.copy(from());
				f.to = to;
				f.start = time + i * 0.07;
				f.land = () => {
					land(i === count - 1);
					if (i === count - 1) done();
				};
				f.mesh.visible = false;
			}
		});
	}

	const tableTop = () => new THREE.Vector3(...SPOTS[spot].top);
	const bankTop = () => bank.position.clone().setY(0.2 + Math.min(10, held / UNIT / 12) * 0.056);

	/** Jetons fly from the table to the pile, which grows as each one lands. */
	function pay(amount: number): Promise<void> {
		const count = Math.min(FLYING, Math.ceil(amount / UNIT));
		const value = amount / Math.max(1, count);
		return fly(count, tableTop, bankTop, () => {
			held += value;
			pop = 1;
			showBank();
			onson('jeton');
		});
	}

	function stake(amount: number): Promise<void> {
		held -= amount;
		showBank();
		return fly(Math.min(6, Math.ceil(amount / UNIT)), bankTop, tableTop, () => {});
	}

	function setBank(amount: number) {
		held = amount;
		showBank();
	}

	/** Reserved for real net gains: a loss never gets confetti. */
	function celebrate(big: boolean) {
		if (reduced) return;
		jumps = big ? 3 : 1;
		shake = big ? 0.16 : 0.05;
		const origin = tableTop();
		wave.position.copy(origin).setY(0.04);
		ripple = 0;
		bits.forEach((b, i) => {
			if (!big && i > 22) return;
			b.p.copy(origin);
			b.v.set((Math.random() - 0.5) * 5, 3.5 + Math.random() * 4, (Math.random() - 0.5) * 5);
			b.spin = Math.random() * 12;
			b.life = 1.6 + Math.random() * 0.8;
		});
	}

	const ray = new THREE.Raycaster();
	/** What is under the pointer: which table, and which of its parts (a pocket, the lever, a reel, a runner). */
	function pick(x: number, y: number): Hit | null {
		ray.setFromCamera(new THREE.Vector2(x, y), vues.camera);
		const zones: [Lieu, THREE.Object3D][] = [['roulette', set.roulette.g], ['machine', set.machine.g], ['course', set.course.g], ['blackjack', set.blackjack.g], ['coffre', ambiance.desk], ['porte', set.door]];
		const first = zones.map(([lieu, g]) => ({ lieu, hit: ray.intersectObject(g, true)[0] })).filter((zone) => zone.hit).sort((a, b) => a.hit.distance - b.hit.distance)[0];
		if (!first) return null;
		let o: THREE.Object3D | null = first.hit.object;
		while (o && !o.userData.part) o = o.parent;
		const data = o?.userData as { part: Part['kind']; n?: number } | undefined;
		const part = !data ? null : data.part === 'case' ? { kind: data.part, n: ORDER[first.hit.instanceId!] } : ({ kind: data.part, n: data.n } as Part);
		return { lieu: first.lieu, part };
	}

	const dummy = new THREE.Object3D();
	function update(dt: number, ordre?: Ordre) {
		dt = Math.min(dt, 0.05);
		time += dt;
		const calm = reduced ? 0 : 1;
		const vue = vues.vue;
		const atTable = spot !== 'entree';
		const seated = atTable && !path.length;

		// The visitor walks: by their own keys, stick or drag when free; by itself when a button sent the pawn to a table.
		let moving = false;
		const [fromX, fromZ] = [who.x, who.z];
		if (ordre && !atTable && vue !== 'ensemble') {
			who.yaw -= ordre.lookX;
			who.pitch = clamp(who.pitch - ordre.lookY, -1.1, 1.1);
		}
		const ease = reduced ? 1 : 1 - Math.exp(-dt * 14);
		drive.forward += ((ordre && !atTable ? clamp(ordre.forward + stick.y, -1, 1) : 0) - drive.forward) * ease;
		drive.strafe += ((ordre && !atTable ? clamp(ordre.strafe + stick.x, -1, 1) : 0) - drive.strafe) * ease;
		const walked = ordre && !atTable ? step(who, { ...drive, turn: ordre.turn, run: ordre.run }, dt, vue) : null;
		if (walked && (walked.moved || walked.yaw !== who.yaw)) {
			// Their own step takes over from a walk the page had started.
			if (walked.moved && path.length) leave();
			Object.assign(who, { x: walked.x, z: walked.z, yaw: walked.yaw });
			moving = walked.moved;
		} else if (path[0]) {
			const [tx, tz] = path[0];
			const [dx, dz] = [tx - who.x, tz - who.z];
			const left = Math.hypot(dx, dz);
			who.yaw = turnTo(who.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
			// A leg that takes too long is cut short: the pawn must never be left walking into a table.
			if (left <= WALK * dt || time - legSince > 6) {
				[who.x, who.z] = [tx, tz];
				path.shift();
				legSince = time;
				if (!path.length) arrived();
			} else [who.x, who.z] = collide(who.x + (dx / left) * WALK * dt, who.z + (dz / left) * WALK * dt);
			moving = true;
		} else if (seated) {
			const [tx, , tz] = SPOTS[spot].top;
			who.yaw = turnTo(who.yaw, Math.atan2(tx - who.x, tz - who.z), 1 - Math.exp(-dt * 6));
		}

		// It steps when it walks, jumps on a win, breathes when idle.
		const running = moving && !!ordre?.run;
		const cheering = jumps > 0 && !moving;
		if (moving) hop += dt * (running ? 15 : 10.5);
		else if (cheering) {
			hop += dt * 9;
			if (hop > Math.PI) {
				hop = 0;
				jumps--;
			}
		} else hop = 0;
		pace += ((moving ? (running ? 1.6 : 1) : 0) - pace) * (reduced ? 1 : 1 - Math.exp(-dt * 10));
		const lift = cheering ? Math.abs(Math.sin(hop)) * 0.5 * calm : 0;
		const squash = 1 + (cheering ? (lift - 0.1) * 0.4 : moving ? Math.abs(Math.sin(hop)) * 0.035 : Math.sin(time * 2.2) * 0.02) * calm;
		// Over the shoulder the camera is the visitor's eyes and the pawn a body of its own: it turns to where it walks,
		// sideways and backwards too, and only its head follows the look. Standing, it comes round once the look has gone past its shoulder.
		const own = vue === 'troisieme' && !atTable;
		const [stepX, stepZ] = [who.x - fromX, who.z - fromZ];
		if (own && moving && Math.hypot(stepX, stepZ) > 1e-4) face = turnTo(face, Math.atan2(stepX, stepZ), reduced ? 1 : 1 - Math.exp(-dt * 12));
		else if (!own || Math.abs(wrap(who.yaw - face)) > 1.2) face = turnTo(face, who.yaw, reduced || !own ? 1 : 1 - Math.exp(-dt * 5));
		avatar.position.set(who.x, 0, who.z);
		avatar.rotation.y = face;
		visiteur.pose(dt, { time, pace: pace * calm, stride: hop, lift, squash, look: wrap(who.yaw - face), pitch: who.pitch, seated, cheer: cheering });
		avatarShadow.position.set(who.x, 0.02, who.z);
		// Through the pawn's own eyes there is no pawn to see.
		avatar.visible = avatarShadow.visible = vue !== 'premiere';

		// The croupier and the Gardien follow the visitor with their eyes.
		for (const staff of [set.blackjack.croupier, ambiance.gardien]) staff.watch(who.x, who.z, reduced ? 1 : 1 - Math.exp(-dt * 4));

		const within = !atTable && !path.length ? near(who.x, who.z) : null;
		if (within !== reach) onnear((reach = within));

		// The orb trails the visitor and looks at the table; the pile slides along under it.
		const follow = 1 - Math.exp(-dt * 3.5);
		const [fx, fz] = [Math.sin(who.yaw), Math.cos(who.yaw)];
		const side = spot === 'course' || spot === 'blackjack' ? 0.85 : -0.85;
		// Seen from above it stays beside the pawn. In first or third person it floats ahead on the right while walking, and waits beside the table once there.
		const seat = vue !== 'ensemble' && SPOTS[spot].seat;
		// On an upright phone the field of view is narrow: the orb keeps closer to the middle, and further off.
		const [ahead, right] = (vues.camera as THREE.PerspectiveCamera).aspect < 1 ? [3.6, 0.8] : [2.7, 1.4];
		const [ax, az] = collide(who.x + fx * ahead - fz * right, who.z + fz * ahead + fx * right);
		const [ox, oy, oz] = seat ? seat.orb : vue === 'ensemble' ? [who.x + side, 1.7, who.z - side] : [ax, 1.45, az];
		// Walking, the orb keeps off the walls; at a table its place was chosen by hand.
		const wall = seat ? HALF : 5;
		orb.position.x += (clamp(ox, -wall, wall) - orb.position.x) * follow;
		orb.position.z += (clamp(oz, -wall, wall) - orb.position.z) * follow;
		orb.position.y = oy + Math.sin(time * 1.8) * 0.08 * calm;
		gaze.lerp(atTable ? aim.set(...SPOTS[spot].top) : aim.set(who.x, 1, who.z), follow);
		orb.lookAt(gaze);
		orb.scale.setScalar(1 + (talking ? Math.sin(time * 9) * 0.05 * calm : 0));
		const pile = seat ? seat.pile : undefined;
		small += ((pile && pile[1] > 0.5 ? 0.4 : 1) - small) * follow;
		bank.position.lerp(spotOfPile.set(...(pile ?? [orb.position.x, 0, orb.position.z])), pile || small < 0.98 ? follow : 1);
		pop = Math.max(0, pop - dt * 5);
		bank.scale.setScalar(small * (1 + pop * 0.08));

		tables.update(dt, spot, shake);
		ambiance.update(dt, atTable);
		cartes.update(dt);

		// Jetons in flight.
		for (const f of flying) {
			const k = f.start ? (time - f.start) / 0.5 : -1;
			if (k < 0) continue;
			if (k >= 1) {
				f.mesh.visible = false;
				f.start = 0;
				f.land();
				continue;
			}
			f.mesh.visible = true;
			f.mesh.position.lerpVectors(f.from, f.to(), k).setY(THREE.MathUtils.lerp(f.from.y, f.to().y, k) + Math.sin(k * Math.PI) * 1.6);
			f.mesh.rotation.set(k * 9, 0, k * 6);
		}

		let alive = 0;
		for (const b of bits) {
			if (b.life <= 0) continue;
			b.life -= dt;
			b.v.y -= 9 * dt;
			b.p.addScaledVector(b.v, dt);
			dummy.position.copy(b.p);
			dummy.rotation.set(b.spin * time, b.spin * time * 0.7, 0);
			dummy.updateMatrix();
			confetti.setMatrixAt(alive++, dummy.matrix);
		}
		confetti.count = alive;
		confetti.instanceMatrix.needsUpdate = true;

		ripple = Math.min(1, ripple + dt * 1.3);
		wave.visible = ripple < 1;
		wave.scale.setScalar(1 + (1 - Math.pow(1 - ripple, 4)) * 5);
		(wave.material as THREE.MeshBasicMaterial).opacity = 1 - ripple;

		shake = Math.max(0, shake - dt * 0.35);
		vues.update(dt, { ...who, bob: moving ? Math.abs(Math.sin(hop)) * 0.04 * calm : 0 }, spot, seated, shake, close, cover);
	}

	function dispose() {
		root.traverse((o) => {
			const m = o as THREE.Mesh;
			m.geometry?.dispose();
			for (const material of [m.material].flat()) {
				(material as THREE.MeshBasicMaterial | undefined)?.map?.dispose();
				material?.dispose();
			}
		});
	}

	update(0);
	return {
		root,
		get camera() {
			return vues.camera;
		},
		resize: vues.resize,
		update,
		setVue,
		economy: ambiance.economy,
		/** The labels of the room's frames: the memories the Gardien keeps, the first `gagnes` of them bought back, then those still in the museum. */
		souvenirs: (cartels: Cartel[], gagnes: number) => ambiance.souvenirs(cartels, gagnes),
		goTo,
		leave,
		/** The touch stick: right and forward, each from −1 to 1. */
		steer: (strafe: number, forward: number) => void Object.assign(stick, { x: strafe, y: forward }),
		spinTo: tables.spinTo,
		pull: tables.pull,
		race: tables.race,
		lineUp: tables.lineUp,
		/** The race points at an animal: the one looked at, the one bet on, and frames the starting line while the visitor chooses. */
		montrer: tables.hint,
		choisir: tables.choose,
		zoom(on: boolean) {
			close = on;
			tables.parade(on);
		},
		covered: (part: number) => void (cover = part),
		/** The pointer moves over the room: is there something to click, and which animal does it light. */
		hover(x: number, y: number) {
			const hit = pick(x, y);
			const part = hit && hit.lieu === spot ? hit.part : null;
			if (spot === 'course') tables.hint(part?.kind === 'coureur' ? part.n : null);
			return part !== null || (hit !== null && hit.lieu !== spot);
		},
		/** The hands on the table the visitor sits at: the blackjack table, or the Gardien's desk. */
		cards(joueur: Carte[], banque: Carte[], cachee: boolean) {
			if (spot === 'coffre') cartes.place(ambiance.counter, 0.85);
			else cartes.place(set.blackjack.mat, 1.25);
			cartes.show(joueur, banque, cachee);
		},
		/** The grille lifts once the visitor can pay; the front of the desk says the price. */
		guichet: ambiance.guichet,
		pay,
		stake,
		setBank,
		celebrate,
		pick,
		dispose,
		talk: (on: boolean) => (talking = on)
	};
}

export type Salle = ReturnType<typeof createSalle>;
