import * as THREE from 'three';
import { souder } from './fusion.ts';
import { BRASS, NEON, PAPER, glow, matte } from './matiere.ts';

const INK = 0x141413;
const { clamp } = THREE.MathUtils;

/** How the pawn holds itself this frame. */
export type Allure = {
	time: number;
	/** 0 standing, 1 walking, more when running. */
	pace: number;
	/** Where it is in its stride, in radians: one full turn is two steps. */
	stride: number;
	/** Height off the floor: a jump of joy. */
	lift: number;
	squash: number;
	/** Where the visitor looks, relative to where the body faces (radians), and how far up. */
	look: number;
	pitch: number;
	seated: boolean;
	/** Arms in the air: a win is being celebrated. */
	cheer: boolean;
};

/**
 * The visitor: still the museum's paper pawn with its red pastille, now dressed for a night out at the museum.
 * An ink beret, round brass glasses, a vermilion scarf whose end trails behind, a satchel on a brass strap,
 * two arms that swing and two ink shoes that step. Seen from behind most of the time, so its back says as much as its face.
 * Built facing +z; `pose` moves what moves.
 */
export function pion(reduced: boolean) {
	const g = new THREE.Group();
	const corps = new THREE.Group();
	const head = new THREE.Group();
	head.position.y = 1.1;
	const put = <T extends THREE.Object3D>(on: THREE.Object3D, o: T, x: number, y: number, z: number) => {
		o.position.set(x, y, z);
		on.add(o);
		return o;
	};
	const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => new THREE.Mesh(geometry, material);
	const [paper, ink, brass, scarf] = [matte(PAPER), matte(INK), matte(BRASS), matte(NEON)];

	// The body, and what it wears.
	put(corps, mesh(new THREE.CapsuleGeometry(0.25, 0.4, 6, 18), paper), 0, 0.54, 0);
	const pastille = put(corps, mesh(new THREE.CircleGeometry(0.07, 16), glow(NEON, 1.4)), -0.09, 0.66, 0.236);
	pastille.rotation.y = -0.37;
	put(corps, mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 22), scarf), 0, 0.88, 0).rotation.x = Math.PI / 2;
	put(corps, mesh(new THREE.SphereGeometry(0.07, 10, 8), scarf), -0.13, 0.86, 0.17);
	// The strap runs from the left shoulder to the right hip: a ring laid flat, tipped, and stretched so it still hugs the body.
	const tilt = 0.72;
	const sling = put(corps, new THREE.Group(), 0, 0.56, 0);
	sling.rotation.z = tilt;
	const strap = put(sling, mesh(new THREE.TorusGeometry(0.262, 0.016, 6, 28), brass), 0, 0, 0);
	strap.rotation.x = Math.PI / 2;
	strap.scale.x = 1 / Math.cos(tilt);
	put(corps, mesh(new THREE.BoxGeometry(0.1, 0.17, 0.19), ink), 0.29, 0.36, -0.02);
	put(corps, mesh(new THREE.BoxGeometry(0.012, 0.05, 0.06), brass), 0.345, 0.38, -0.02);

	// The scarf's end hangs down the back and streams when the pawn walks.
	const tail = put(corps, new THREE.Group(), -0.1, 0.86, -0.2);
	put(tail, mesh(new THREE.BoxGeometry(0.11, 0.24, 0.03), scarf), 0, -0.12, 0);
	const tip = put(tail, new THREE.Group(), 0, -0.24, 0);
	put(tip, mesh(new THREE.BoxGeometry(0.1, 0.16, 0.028), scarf), 0, -0.08, 0);

	// The head: eyes behind round glasses, a beret tipped to one side.
	put(head, mesh(new THREE.SphereGeometry(0.24, 22, 16), paper), 0, 0, 0);
	const eyes = put(head, new THREE.Group(), 0, 0.04, 0.215);
	const dot = new THREE.SphereGeometry(0.036, 10, 8);
	const rim = new THREE.TorusGeometry(0.062, 0.009, 6, 20);
	for (const x of [-0.09, 0.09]) {
		put(eyes, mesh(dot, ink), x, 0, 0);
		put(head, mesh(rim, brass), x * 1.02, 0.04, 0.226).rotation.y = x * 4;
	}
	put(head, mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), brass), 0, 0.045, 0.238);
	const beret = put(head, mesh(new THREE.SphereGeometry(0.26, 20, 12), ink), 0.025, 0.19, -0.02);
	beret.scale.set(1.06, 0.34, 1.06);
	beret.rotation.z = -0.2;
	put(head, mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), ink), 0.045, 0.3, -0.02);

	// Arms hang from the shoulders, shoes stand under the body.
	const arms = [-1, 1].map((side) => {
		const arm = put(corps, new THREE.Group(), side * 0.275, 0.8, 0);
		put(arm, mesh(new THREE.CapsuleGeometry(0.05, 0.2, 4, 10), paper), 0, -0.15, 0);
		put(arm, mesh(new THREE.SphereGeometry(0.062, 10, 8), paper), 0, -0.31, 0);
		souder(arm);
		return arm;
	});
	const shoe = new THREE.SphereGeometry(0.09, 12, 8);
	const feet = [-1, 1].map((side) => {
		const foot = put(g, mesh(shoe, ink), side * 0.11, 0.05, 0.03);
		foot.scale.set(0.95, 0.6, 1.5);
		return foot;
	});
	put(corps, head, 0, 1.1, 0);
	g.add(corps);
	souder(eyes);
	souder(head, [eyes]);
	souder(tail, [tip]);
	souder(corps, [head, tail, ...arms]);

	let blink = 2;
	function pose(dt: number, a: Allure) {
		const walk = Math.min(1, a.pace);
		const ease = reduced ? 1 : 1 - Math.exp(-dt * 12);
		corps.position.y = a.lift;
		corps.scale.set(1 / Math.sqrt(a.squash), a.squash, 1 / Math.sqrt(a.squash));
		// It leans into its walk, a little more into a run.
		corps.rotation.x += (clamp(a.pace, 0, 1.6) * 0.11 - corps.rotation.x) * ease;
		feet.forEach((foot, i) => {
			const phase = a.stride + i * Math.PI;
			foot.position.set((i ? 0.11 : -0.11), 0.05 + a.lift + Math.max(0, Math.cos(phase)) * 0.1 * walk, 0.03 + Math.sin(phase) * 0.15 * walk);
			foot.rotation.x = -Math.cos(phase) * 0.5 * walk;
		});
		arms.forEach((arm, i) => {
			// Up in the air for a win, forward on the table when seated, swinging against the legs when walking.
			const swing = a.cheer ? -2.7 : a.seated ? -1 : -Math.sin(a.stride + i * Math.PI) * 0.85 * walk;
			arm.rotation.x += (swing - arm.rotation.x) * ease;
			arm.rotation.z += ((i ? 1 : -1) * (a.cheer ? 0.5 : 0.13) - arm.rotation.z) * ease;
		});
		// The end lifts with the walk and its tip falls back: cloth, not a board.
		tail.rotation.x += (0.12 + walk * 0.55 + Math.sin(a.time * 7) * 0.1 * walk - tail.rotation.x) * ease;
		tip.rotation.x = -tail.rotation.x * 0.45 + Math.sin(a.time * 7 + 1) * 0.14 * walk;
		// The head turns to where the visitor looks, as far as a neck goes.
		head.rotation.y += (clamp(a.look, -1.15, 1.15) - head.rotation.y) * ease;
		head.rotation.x += (clamp(-a.pitch * 0.6, -0.5, 0.5) - head.rotation.x) * ease;
		blink -= dt;
		if (blink < -0.12) blink = 2.5 + Math.random() * 3;
		eyes.scale.y = !reduced && blink < 0 ? 0.12 : 1;
	}
	return { g, pose };
}
