import * as THREE from 'three';
import { INK, VERMILION, inked, matte } from './decor.ts';

const COAT = 0x23201d, TROUSERS = 0x3b3632, SKIN = 0xe3bf9c, HAIR = 0x3a2a20;

const limb = (top: number, bottom: number, length: number, hex: number) => {
	const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, length, 10).translate(0, -length / 2, 0), matte(hex));
	m.castShadow = true;
	return m;
};

/** The visitor: a person in a long ink coat, vermilion scarf and beret, 1.78 m tall, who really walks (hips, knees, arms) and lifts the object over their head. */
export function createVisiteur() {
	const group = new THREE.Group();
	const body = new THREE.Group();
	group.add(body);

	const legs = [-1, 1].map((side) => {
		const hip = new THREE.Group(), knee = new THREE.Group();
		hip.position.set(side * 0.1, 0.9, 0);
		knee.position.y = -0.44;
		const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), matte(INK));
		shoe.position.set(0, -0.44, 0.06);
		knee.add(limb(0.065, 0.055, 0.42, TROUSERS), shoe);
		hip.add(limb(0.085, 0.07, 0.46, TROUSERS), knee);
		body.add(hip);
		return { hip, knee };
	});

	// The coat: narrow at the shoulders, falling to the knees, flattened front to back like a real torso.
	const coat = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.86, 14).scale(1, 1, 0.68), matte(COAT)));
	coat.position.y = 1.01;
	const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 0.5, 0.72), matte(COAT));
	shoulders.position.y = 1.43;
	const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.04, 8, 16).rotateX(Math.PI / 2), matte(VERMILION));
	scarf.position.y = 1.5;
	const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.03), matte(VERMILION));
	tail.position.set(0.07, 1.36, 0.15);
	body.add(coat, shoulders, scarf, tail);

	const arms = [-1, 1].map((side) => {
		const shoulder = new THREE.Group(), elbow = new THREE.Group();
		shoulder.position.set(side * 0.25, 1.42, 0);
		elbow.position.y = -0.3;
		const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), matte(SKIN));
		hand.position.y = -0.3;
		elbow.add(limb(0.05, 0.042, 0.28, COAT), hand);
		shoulder.add(limb(0.06, 0.05, 0.31, COAT), elbow);
		body.add(shoulder);
		return { shoulder, elbow, side };
	});

	const head = new THREE.Group();
	head.position.y = 1.62;
	const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14).scale(0.92, 1.12, 1), matte(SKIN));
	const hair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(0.95, 1.1, 1.02), matte(HAIR));
	hair.rotation.x = -0.5;
	const beret = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), matte(VERMILION));
	beret.position.set(0.02, 0.1, -0.01);
	beret.rotation.z = -0.22;
	head.add(face, hair, beret);
	for (const x of [-0.045, 0.045]) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), matte(INK));
		eye.position.set(x, 0.015, 0.115);
		head.add(eye);
	}
	const neck = limb(0.045, 0.05, 0.1, SKIN);
	neck.position.y = 1.55;
	body.add(neck, head);
	for (const m of [coat, shoulders, face, beret]) m.castShadow = true;

	let phase = 0, stride = 0, lift = 0;
	return {
		group,
		/** One frame of life: `moved` metres walked this frame, `carrying` whether the object is held overhead. */
		pose(moved: number, carrying: boolean, dt: number, now: number) {
			phase += moved * 3.6;
			stride += ((moved > 0 ? 1 : 0) - stride) * Math.min(1, dt * 10);
			lift += ((carrying ? 1 : 0) - lift) * Math.min(1, dt * 8);
			const swing = Math.sin(phase) * 0.62 * stride;
			legs.forEach(({ hip, knee }, i) => {
				const s = i ? -swing : swing;
				hip.rotation.x = -s;
				// The knee folds only on the leg coming forward.
				knee.rotation.x = Math.max(0, Math.sin(phase + (i ? Math.PI : 0) + 0.9)) * 0.9 * stride;
			});
			arms.forEach(({ shoulder, elbow, side }, i) => {
				const s = (i ? swing : -swing) * 0.7;
				shoulder.rotation.x = -s * (1 - lift) - lift * 2.75;
				shoulder.rotation.z = side * (0.07 + lift * 0.12);
				elbow.rotation.x = -(0.15 + stride * 0.35) * (1 - lift) - lift * 0.25;
			});
			body.position.y = Math.abs(Math.sin(phase)) * 0.035 * stride + Math.sin(now / 900) * 0.006;
			body.rotation.x = 0.07 * stride;
			head.rotation.y = Math.sin(now / 2300) * 0.12 * (1 - stride);
		}
	};
}
