import * as THREE from 'three';
import type { ANIMAUX } from './course.ts';
import { souder } from './fusion.ts';
import { PAPER, matte } from './matiere.ts';

const BLACK = 0x0b0b0b;
/** The number each runner wears, as on a real track: on both flanks and on its back, for every camera. */
function dossard(n: number, w: number, h: number, d: number, y: number, z = 0) {
	const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	const draw = () => {
		const c = canvas.getContext('2d')!;
		c.fillStyle = '#f5f0e6';
		c.fillRect(0, 0, 64, 64);
		c.fillStyle = '#141413';
		c.font = '600 50px "IBM Plex Mono", ui-monospace, monospace';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText(String(n), 32, 36);
		texture.needsUpdate = true;
	};
	draw();
	document.fonts.load('600 50px "IBM Plex Mono"').then(draw);
	const face = new THREE.MeshBasicMaterial({ map: texture });
	const plain = matte(PAPER);
	// Box faces: +x, −x, +y, −y, +z, −z. The three numbered ones, then the three plain ones: two draws, not six.
	const box = new THREE.BoxGeometry(w, h, d);
	box.clearGroups();
	box.addGroup(0, 18, 0);
	box.addGroup(18, 18, 1);
	const cloth = new THREE.Mesh(box, [face, plain]);
	cloth.position.set(0, y, z);
	return cloth;
}

/**
 * A figurine facing +z, in the coat and the build its animal really has: a bay horse with black mane and stockings,
 * a lean grey greyhound, a tawny hare with black-tipped ears, a green tortoise under its domed shell.
 * `legs` swing from the hip when it runs; `height` is where a marker can float above it.
 */
export function animal(id: (typeof ANIMAUX)[number]['id'], n: number) {
	const g = new THREE.Group();
	const legs: THREE.Object3D[] = [];
	const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, tilt = 0) => {
		o.position.set(x, y, z);
		o.rotation.x = tilt;
		g.add(o);
		return o;
	};
	const ball = (r: number, hex: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
		const m = put(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), matte(hex)), x, y, z);
		m.scale.set(sx, sy, sz);
		return m;
	};
	/** A rounded limb; `tilt` leans its top toward the head, a quarter turn lays it along the body. */
	const pill = (r: number, length: number, hex: number, x: number, y: number, z: number, tilt = 0) => put(new THREE.Mesh(new THREE.CapsuleGeometry(r, length, 4, 12), matte(hex)), x, y, z, tilt);
	const eyes = (x: number, y: number, z: number, r = 0.011) => [-x, x].forEach((side) => ball(r, BLACK, side, y, z));
	/** A leg hangs from its hip, so it swings like one; the lower part can wear another colour (stocking, foot). */
	const leg = (r: number, length: number, hex: number, x: number, y: number, z: number, low = hex, foot?: THREE.Mesh) => {
		const hip = put(new THREE.Group(), x, y, z);
		const upper = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, length * 0.55, 8), matte(hex));
		upper.position.y = -length * 0.275;
		const lower = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.7, length * 0.45, 8), matte(low));
		lower.position.y = -length * 0.775;
		hip.add(upper, lower);
		if (foot) hip.add(foot);
		legs.push(hip);
	};
	let height = 0.5;

	if (id === 'cheval') {
		const [bay, dark] = [0x8a4f26, 0x1c1009];
		pill(0.085, 0.26, bay, 0, 0.42, 0, Math.PI / 2);
		ball(0.095, bay, 0, 0.43, 0.13);
		ball(0.095, bay, 0, 0.43, -0.14);
		pill(0.05, 0.17, bay, 0, 0.56, 0.21, 0.7);
		pill(0.042, 0.1, bay, 0, 0.67, 0.33, 2);
		ball(0.036, dark, 0, 0.63, 0.4);
		for (const x of [-0.028, 0.028]) put(new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 6), matte(bay)), x, 0.75, 0.28);
		put(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.05), matte(dark)), 0, 0.6, 0.165, 0.7);
		pill(0.022, 0.18, dark, 0, 0.36, -0.28, 0.45);
		eyes(0.04, 0.7, 0.33);
		for (const [x, z] of [[-0.055, 0.15], [0.055, 0.15], [-0.055, -0.16], [0.055, -0.16]]) leg(0.026, 0.38, bay, x, 0.39, z, dark);
		g.add(dossard(n, 0.18, 0.09, 0.13, 0.46));
		height = 0.8;
	} else if (id === 'levrier') {
		const [grey, pale] = [0x9b9995, 0xd8d5cd];
		ball(0.07, grey, 0, 0.36, 0.1, 0.85, 1.1, 1.35);
		pill(0.038, 0.17, grey, 0, 0.375, -0.07, Math.PI / 2 - 0.12);
		ball(0.052, grey, 0, 0.35, -0.18);
		ball(0.05, pale, 0, 0.31, 0.11, 0.8, 0.7, 1.2);
		pill(0.03, 0.12, grey, 0, 0.46, 0.21, 0.9);
		pill(0.027, 0.11, grey, 0, 0.52, 0.33, Math.PI / 2 + 0.18);
		ball(0.015, BLACK, 0, 0.505, 0.41);
		for (const x of [-0.022, 0.022]) put(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.05), matte(grey)), x, 0.55, 0.25, -0.4);
		pill(0.011, 0.22, grey, 0, 0.27, -0.29, 0.75);
		eyes(0.026, 0.54, 0.33, 0.009);
		for (const [x, z] of [[-0.036, 0.13], [0.036, 0.13], [-0.036, -0.18], [0.036, -0.18]]) leg(0.017, 0.31, grey, x, 0.32, z, pale);
		g.add(dossard(n, 0.122, 0.085, 0.12, 0.39, 0.08));
		height = 0.66;
	} else if (id === 'lievre') {
		const [tawny, belly] = [0xc49a5e, 0xe9dcc0];
		ball(0.078, tawny, 0, 0.16, -0.01, 0.9, 0.95, 1.5);
		ball(0.06, belly, 0, 0.12, 0.04, 0.8, 0.7, 1.2);
		for (const x of [-0.052, 0.052]) ball(0.058, tawny, x, 0.13, -0.08);
		ball(0.054, tawny, 0, 0.28, 0.13, 0.92, 0.95, 1.15);
		ball(0.012, BLACK, 0, 0.27, 0.19);
		for (const x of [-0.026, 0.026]) {
			pill(0.015, 0.14, tawny, x, 0.41, 0.09, -0.3);
			ball(0.016, BLACK, x, 0.49, 0.065);
		}
		ball(0.032, PAPER, 0, 0.17, -0.14);
		eyes(0.042, 0.3, 0.15);
		for (const x of [-0.036, 0.036]) leg(0.016, 0.13, tawny, x, 0.14, 0.09);
		for (const x of [-0.06, 0.06]) {
			const foot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.12), matte(tawny));
			foot.position.set(0, -0.1, 0.035);
			leg(0.024, 0.1, tawny, x, 0.115, -0.09, tawny, foot);
		}
		g.add(dossard(n, 0.15, 0.07, 0.1, 0.2, -0.01));
		height = 0.58;
	} else {
		const [shell, plate, skin] = [0x4f8a4a, 0x2f5c33, 0x9fb86a];
		const dome = put(new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), matte(shell)), 0, 0.08, 0);
		dome.scale.set(1, 0.78, 1.25);
		const rim = put(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 8, 28), matte(plate)), 0, 0.085, 0, Math.PI / 2);
		rim.scale.set(1, 1.25, 1);
		// The scutes of the shell: one on top, six around it.
		ball(0.05, plate, 0, 0.205, 0, 1, 0.25, 1.2);
		for (let i = 0; i < 6; i++) ball(0.042, plate, Math.cos((i * Math.PI) / 3) * 0.1, 0.165, Math.sin((i * Math.PI) / 3) * 0.125, 1, 0.3, 1.1);
		put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20), matte(skin)), 0, 0.07, 0).scale.set(1, 1, 1.2);
		pill(0.03, 0.07, skin, 0, 0.11, 0.21, Math.PI / 2 - 0.35);
		ball(0.048, skin, 0, 0.14, 0.28, 0.9, 0.85, 1.1);
		eyes(0.034, 0.16, 0.3);
		put(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 6), matte(skin)), 0, 0.07, -0.23, -Math.PI / 2);
		for (const [x, z] of [[-0.13, 0.13], [0.13, 0.13], [-0.13, -0.13], [0.13, -0.13]]) leg(0.034, 0.085, skin, x, 0.085, z);
		// On a tortoise the number stands on the shell, like a little flag.
		g.add(dossard(n, 0.02, 0.1, 0.1, 0.27));
		height = 0.42;
	}
	// Only the legs move inside an animal: the rest of it is drawn as one piece per colour.
	for (const hip of legs) souder(hip);
	souder(g, legs);
	g.scale.setScalar(1.5);
	// The track runs toward −z.
	g.rotation.y = Math.PI;
	return { g, legs, height: height * 1.5 };
}
