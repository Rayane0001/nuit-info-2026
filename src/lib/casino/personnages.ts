import * as THREE from 'three';
import { souder } from './fusion.ts';
import { BRASS, NEON, PAPER, glow, matte } from './matiere.ts';

const INK = 0x141413;
const COAT = 0x1b1a18;
const { clamp } = THREE.MathUtils;

/**
 * The people who work in the room, cut from the same paper as the visitor's pawn: a rounded body, a round head, two dots for eyes.
 * What they wear says who they are: the croupier a white shirt front, a vermilion bow tie and a brass eyeshade;
 * the Gardien of the museum a peaked cap with its badge, brass buttons, epaulettes and a moustache.
 * Built facing +z. `watch` turns the head toward a point of the room, never further than a neck allows.
 */
export function personne(role: 'croupier' | 'gardien') {
	const g = new THREE.Group();
	const head = new THREE.Group();
	head.position.y = 1.1;
	g.add(head);
	const put = (on: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
		const m = new THREE.Mesh(geometry, material);
		m.position.set(x, y, z);
		on.add(m);
		return m;
	};
	const [coat, paper, ink, brass] = [matte(COAT), matte(PAPER), matte(INK), matte(BRASS)];
	put(g, new THREE.CapsuleGeometry(0.26, 0.42, 6, 16), coat, 0, 0.5, 0);
	put(head, new THREE.SphereGeometry(0.24, 20, 14), paper, 0, 0, 0);
	const dot = new THREE.SphereGeometry(0.035, 8, 6);
	for (const x of [-0.09, 0.09]) put(head, dot, ink, x, 0.04, 0.215);
	// Arms held forward over the table or the counter, a paper hand at the end of each.
	const arm = new THREE.CapsuleGeometry(0.06, 0.24, 4, 10);
	const hand = new THREE.SphereGeometry(0.07, 10, 8);
	for (const x of [-0.3, 0.3]) {
		put(g, arm, coat, x, 0.8, 0.1).rotation.x = -0.75;
		put(g, hand, paper, x, 0.66, 0.25);
	}
	// A half disc, round side forward: an eyeshade for one, the peak of a cap for the other.
	const peak = new THREE.CylinderGeometry(0.31, 0.31, 0.022, 20, 1, false, -Math.PI / 2, Math.PI);

	if (role === 'croupier') {
		put(g, new THREE.SphereGeometry(0.15, 14, 10), paper, 0, 0.6, 0.19).scale.set(0.6, 1.1, 0.4);
		const wing = new THREE.ConeGeometry(0.05, 0.1, 4);
		for (const side of [-1, 1]) put(g, wing, matte(NEON), side * 0.05, 0.86, 0.24).rotation.z = (side * Math.PI) / 2;
		put(head, peak, brass, 0, 0.1, 0.02);
	} else {
		put(head, new THREE.CylinderGeometry(0.26, 0.24, 0.13, 20), coat, 0, 0.22, 0);
		put(head, peak, coat, 0, 0.16, 0.04);
		put(head, new THREE.CircleGeometry(0.045, 12), glow(BRASS, 1.3), 0, 0.225, 0.262);
		const whisker = new THREE.CapsuleGeometry(0.022, 0.07, 3, 6);
		for (const side of [-1, 1]) put(head, whisker, ink, side * 0.055, -0.07, 0.225).rotation.z = Math.PI / 2 + side * 0.35;
		const button = new THREE.SphereGeometry(0.028, 8, 6);
		const shine = glow(BRASS, 1.1);
		for (const y of [0.8, 0.64, 0.48]) put(g, button, shine, 0, y, 0.255);
		for (const x of [-0.24, 0.24]) put(g, new THREE.BoxGeometry(0.14, 0.035, 0.12), brass, x, 0.9, 0);
	}

	// A dozen small volumes each, drawn as a handful: the head turns in one piece, the body never moves in itself.
	souder(head);
	souder(g, [head]);

	const here = new THREE.Vector3();
	function watch(x: number, z: number, k: number) {
		g.getWorldPosition(here);
		const turn = Math.atan2(x - here.x, z - here.z) - g.rotation.y;
		head.rotation.y += (clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1, 1) - head.rotation.y) * k;
	}
	return { g, head, watch };
}
