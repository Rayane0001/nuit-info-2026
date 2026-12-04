import * as THREE from 'three';
import type { Ordre } from '#lib/casino/commande.ts';
import { room } from '#lib/casino/decor.ts';
import { pion } from '#lib/casino/pion.ts';
import { HALF, step, type Vue } from '#lib/casino/plan.ts';
import type { SalleOptions } from '#lib/casino/salle.ts';
import { createVues } from '#lib/casino/vues.ts';
import { CAS, type Cas } from '#lib/recoleur.ts';
import { createMobilier } from './mobilier.ts';
import { SPOTS, START, collide, near, type Endroit, type Poste, type Touche } from './plan.ts';

const WALK = 4.4;
const { clamp } = THREE.MathUtils;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const turnTo = (from: number, to: number, k: number) => from + wrap(to - from) * k;

/**
 * The Récolement room: the casino's square room and its paper pawn, walked the same way, furnished for one inquiry.
 * The visitor walks up to one of the Récoleur's three tables, to the journal on the wall or to the ledger, and is held there until they leave.
 */
export function createChambre({ reduced, light, onson, onnear }: SalleOptions<Endroit>) {
	const hall = room();
	const root = new THREE.Group();
	const meubles = createMobilier(reduced, light, hall.shell, onson);
	root.add(hall.g, meubles.g);
	const vues = createVues<Poste>(reduced, SPOTS);
	let time = 0;

	const visiteur = pion(reduced);
	const avatar = visiteur.g;
	const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
	shadow.rotation.x = -Math.PI / 2;
	root.add(avatar, shadow);
	const who = { ...START, pitch: 0 };
	/** Where the body faces. Over the shoulder it turns to where it walks, while `who.yaw` stays where the visitor looks. */
	let face = who.yaw;
	let [pace, hop, shake, cover] = [0, 0, 0, 0];
	const stick = { x: 0, y: 0 };
	/** The push actually applied: it follows the keys with a short ease, so a step starts and stops without a jerk. */
	const drive = { forward: 0, strafe: 0 };
	let spot: Poste = 'entree';
	/** Still to walk when a button, not the visitor's own keys, sends the pawn somewhere. */
	let target: [number, number] | null = null;
	let since = 0;
	let reach: Endroit | null = null;

	function setVue(vue: Vue) {
		vues.set(vue);
		// The overview looks down through the ceiling and the two near walls.
		hall.shell.visible = vue !== 'ensemble';
	}
	setVue('ensemble');

	const ray = new THREE.Raycaster();
	function pick(x: number, y: number): Touche | null {
		ray.setFromCamera(new THREE.Vector2(x, y), vues.camera);
		const zones: [Endroit, THREE.Object3D[]][] = [...(Object.entries(meubles.zones) as [Endroit, THREE.Object3D[]][]), ['porte', [hall.door]]];
		const first = zones.map(([lieu, things]) => ({ lieu, hit: ray.intersectObjects(things, true)[0] })).filter((zone) => zone.hit).sort((a, b) => a.hit.distance - b.hit.distance)[0];
		return first ? { lieu: first.lieu } : null;
	}

	function update(dt: number, ordre?: Ordre) {
		dt = Math.min(dt, 0.05);
		time += dt;
		const calm = reduced ? 0 : 1;
		const vue = vues.vue;
		const held = spot !== 'entree';
		const seated = held && !target;

		let moving = false;
		const [fromX, fromZ] = [who.x, who.z];
		if (ordre && !held && vue !== 'ensemble') {
			who.yaw -= ordre.lookX;
			who.pitch = clamp(who.pitch - ordre.lookY, -1.1, 1.1);
		}
		const ease = reduced ? 1 : 1 - Math.exp(-dt * 14);
		drive.forward += ((ordre && !held ? clamp(ordre.forward + stick.y, -1, 1) : 0) - drive.forward) * ease;
		drive.strafe += ((ordre && !held ? clamp(ordre.strafe + stick.x, -1, 1) : 0) - drive.strafe) * ease;
		const walked = ordre && !held ? step(who, { ...drive, turn: ordre.turn, run: ordre.run }, dt, vue, collide) : null;
		if (walked && (walked.moved || walked.yaw !== who.yaw)) {
			Object.assign(who, { x: walked.x, z: walked.z, yaw: walked.yaw });
			moving = walked.moved;
		} else if (target) {
			const [dx, dz] = [target[0] - who.x, target[1] - who.z];
			const left = Math.hypot(dx, dz);
			who.yaw = turnTo(who.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
			// A walk that takes too long is cut short: the pawn must never be left walking into the furniture.
			if (left <= WALK * dt || time - since > 4) {
				[who.x, who.z] = target;
				target = null;
			} else [who.x, who.z] = collide(who.x + (dx / left) * WALK * dt, who.z + (dz / left) * WALK * dt);
			moving = true;
		} else if (seated) {
			const [tx, , tz] = SPOTS[spot].top;
			who.yaw = turnTo(who.yaw, Math.atan2(tx - who.x, tz - who.z), 1 - Math.exp(-dt * 6));
		}

		const running = moving && !!ordre?.run;
		hop = moving ? hop + dt * (running ? 15 : 10.5) : 0;
		pace += ((moving ? (running ? 1.6 : 1) : 0) - pace) * (reduced ? 1 : 1 - Math.exp(-dt * 10));
		const squash = 1 + (moving ? Math.abs(Math.sin(hop)) * 0.035 : Math.sin(time * 2.2) * 0.02) * calm;
		// Over the shoulder the camera is the visitor's eyes and the pawn a body of its own: it turns to where it walks, and only its head follows the look.
		const own = vue === 'troisieme' && !held;
		const [stepX, stepZ] = [who.x - fromX, who.z - fromZ];
		if (own && moving && Math.hypot(stepX, stepZ) > 1e-4) face = turnTo(face, Math.atan2(stepX, stepZ), reduced ? 1 : 1 - Math.exp(-dt * 12));
		else if (!own || Math.abs(wrap(who.yaw - face)) > 1.2) face = turnTo(face, who.yaw, reduced || !own ? 1 : 1 - Math.exp(-dt * 5));
		avatar.position.set(who.x, 0, who.z);
		avatar.rotation.y = face;
		visiteur.pose(dt, { time, pace: pace * calm, stride: hop, lift: 0, squash, look: wrap(who.yaw - face), pitch: who.pitch, seated, cheer: false });
		shadow.position.set(who.x, 0.02, who.z);
		// Through the pawn's own eyes there is no pawn to see.
		avatar.visible = shadow.visible = vue !== 'premiere';

		const within = !held ? near(who.x, who.z) : null;
		if (within !== reach) onnear((reach = within));

		shake = Math.max(meubles.update(dt, who), shake - dt * 0.35, 0);
		vues.update(dt, { ...who, bob: moving ? Math.abs(Math.sin(hop)) * 0.04 * calm : 0 }, spot, seated, shake, false, cover);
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
		/** Nothing here is costly enough to give up: the picture itself sheds its glow and its sharpness if it must. */
		economy() {},
		pick,
		hover(x: number, y: number) {
			const hit = pick(x, y);
			return hit !== null && hit.lieu !== spot;
		},
		/** The pawn walks there by itself; the place, once reached, holds the visitor until they leave it. */
		goTo(next: Exclude<Poste, 'entree'>) {
			spot = next;
			if ((CAS as readonly string[]).includes(next)) meubles.asseoir(next as Cas);
			since = time;
			target = SPOTS[next].stand;
			if (reduced) [[who.x, who.z], target] = [target, null];
		},
		/** Back on their feet, where they stand. */
		leave() {
			spot = 'entree';
			target = null;
		},
		/** The touch stick: right and forward, each from −1 to 1. */
		steer: (strafe: number, forward: number) => void Object.assign(stick, { x: strafe, y: forward }),
		covered: (part: number) => void (cover = part),
		afficher: meubles.afficher,
		piles: meubles.piles,
		journal: meubles.journal,
		donner: meubles.donner,
		tamponner: meubles.tamponner,
		dispose() {
			meubles.dispose();
			root.traverse((o) => {
				const m = o as THREE.Mesh;
				m.geometry?.dispose();
				for (const material of [m.material].flat()) {
					(material as THREE.MeshBasicMaterial | undefined)?.map?.dispose();
					material?.dispose();
				}
			});
		}
	};
}

export type Chambre = ReturnType<typeof createChambre>;
