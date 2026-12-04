import * as THREE from 'three';
import { ANIMAUX } from './course.ts';
import { BLOCK, BRASS, FELT, NEON, PAPER, block, glow, inked, matte, sign } from './matiere.ts';
import { ORDER, couleur } from './roue.ts';
import { BANDE } from './rouleaux.ts';
import { dessiner } from './symboles.ts';

const POCKET_RADIUS = 1.22;
export const pocketAngle = (n: number) => (ORDER.indexOf(n) / ORDER.length) * Math.PI * 2;
/** Red, black and the one green zero, as on any wheel. Black is lifted off the ink of the disc it sits on. */
const TINTS = { rouge: 0xd63a30, noir: 0x33302d, vert: 0x2e9e5b };
const pocketColour = (n: number) => new THREE.Color(TINTS[couleur(n)]);

export function roulette() {
	const g = new THREE.Group();
	g.position.set(1.3, 0, 1.3);
	const base = inked(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.45, 0.9, 40), matte(BLOCK)));
	base.position.y = 0.45;
	const rim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.035, 8, 72), glow(NEON));
	rim.rotation.x = Math.PI / 2;
	rim.position.y = 0.92;
	const baize = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.7, 64), matte(FELT));
	baize.rotation.x = -Math.PI / 2;
	baize.position.y = 0.905;

	const wheel = new THREE.Group();
	wheel.position.y = 0.93;
	const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 48), matte(0x141413));
	const pockets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.185, 0.1, 0.4), new THREE.MeshBasicMaterial({ toneMapped: false }), ORDER.length);
	const at = new THREE.Object3D();
	ORDER.forEach((n, i) => {
		const a = pocketAngle(n);
		at.position.set(Math.cos(a) * POCKET_RADIUS, 0.08, Math.sin(a) * POCKET_RADIUS);
		at.rotation.y = Math.PI / 2 - a;
		at.updateMatrix();
		pockets.setMatrixAt(i, at.matrix);
		pockets.setColorAt(i, pocketColour(n));
	});
	const hub = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 24), matte(BRASS));
	hub.position.y = 0.26;
	pockets.userData.part = 'case';
	hub.userData.part = 'lancer';

	// Each number is written on its pocket, feet toward the hub, as on a real wheel.
	const SIZE = 1024;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = SIZE;
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;
	const write = () => {
		const c = canvas.getContext('2d')!;
		c.clearRect(0, 0, SIZE, SIZE);
		c.font = '500 46px "IBM Plex Mono", ui-monospace, monospace';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillStyle = '#f5f0e6';
		for (const n of ORDER) {
			c.save();
			c.translate(SIZE / 2, SIZE / 2);
			c.rotate(pocketAngle(n));
			c.translate((POCKET_RADIUS / 1.45) * (SIZE / 2), 0);
			c.rotate(Math.PI / 2);
			c.fillText(String(n), 0, 0);
			c.restore();
		}
		texture.needsUpdate = true;
	};
	write();
	document.fonts.load('500 46px "IBM Plex Mono"').then(write);
	const numbers = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
	numbers.rotation.x = -Math.PI / 2;
	numbers.position.y = 0.135;
	numbers.raycast = () => {};
	wheel.add(disc, pockets, hub, numbers);
	const brass = matte(BRASS);
	const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 8, 72), brass);
	band.rotation.x = Math.PI / 2;
	band.position.y = 0.05;
	wheel.add(band);
	for (let i = 0; i < 4; i++) {
		const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), brass);
		arm.rotation.set(0, (i * Math.PI) / 2, Math.PI / 2, 'YXZ');
		arm.position.set(Math.cos((i * Math.PI) / 2) * 0.3, 0.3, -Math.sin((i * Math.PI) / 2) * 0.3);
		const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), brass);
		tip.position.set(Math.cos((i * Math.PI) / 2) * 0.55, 0.3, -Math.sin((i * Math.PI) / 2) * 0.55);
		arm.userData.part = tip.userData.part = 'lancer';
		wheel.add(arm, tip);
	}

	const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), glow(PAPER, 1.5));
	ball.position.set(1.45, 1.1, 0);
	const halo = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.31, 72), glow(NEON, 1.5));
	halo.rotation.x = -Math.PI / 2;
	halo.position.y = 0.03;
	// Marquee bulbs around the table: one in four is lit, and the lit ones travel.
	const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), 28);
	at.rotation.y = 0;
	for (let i = 0; i < bulbs.count; i++) {
		const a = (i / bulbs.count) * Math.PI * 2;
		at.position.set(Math.cos(a) * 1.67, 0.62, Math.sin(a) * 1.67);
		at.updateMatrix();
		bulbs.setMatrixAt(i, at.matrix);
	}
	const chase = (step: number) => {
		for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, new THREE.Color(BRASS).multiplyScalar((i + step) % 4 === 0 ? 2.6 : 0.45));
		bulbs.instanceColor!.needsUpdate = true;
	};
	chase(0);
	g.add(base, rim, baize, wheel, ball, halo, bulbs);

	/** The winning pocket lights up enough to bloom; every other pocket goes back to its plain colour. */
	const light = (n: number | null) => {
		ORDER.forEach((m, i) => pockets.setColorAt(i, pocketColour(m).multiplyScalar(m === n ? 2.4 : 1)));
		pockets.instanceColor!.needsUpdate = true;
	};
	return { g, wheel, ball, rim, light, chase, radius: POCKET_RADIUS };
}

const CELL = 128;
/** One strip for the three reels: every stop of the reel, top to bottom. */
function strip() {
	const canvas = Object.assign(document.createElement('canvas'), { width: CELL, height: CELL * BANDE.length });
	const c = canvas.getContext('2d')!;
	c.fillStyle = '#efe9dc';
	c.fillRect(0, 0, CELL, canvas.height);
	const texture = new THREE.CanvasTexture(canvas);
	const draw = () => {
		BANDE.forEach((symbole, i) => {
			c.save();
			c.translate(0, i * CELL);
			c.fillStyle = '#efe9dc';
			c.fillRect(0, 0, CELL, CELL);
			dessiner(c, symbole, CELL);
			c.restore();
		});
		texture.needsUpdate = true;
	};
	draw();
	document.fonts.load('700 34px "IBM Plex Mono"').then(draw);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapT = THREE.RepeatWrapping;
	return texture;
}

export function machine() {
	const g = new THREE.Group();
	g.position.set(2.4, 0, -5.1);
	g.add(inked(block(1.5, 2.6, 1, 0, 1.3, 0)), block(1.24, 0.9, 0.02, 0, 1.6, 0.51, matte(0x0b0b0b)));
	// The head is kept low: the room's sign hangs on the wall right above it.
	const head = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1, 28, 1, false, Math.PI / 2, Math.PI), matte(BLOCK)));
	head.rotation.x = Math.PI / 2;
	head.scale.z = 0.4;
	head.position.y = 2.6;
	const plate = sign('7 7 7  ×100', 0.9);
	plate.position.set(0, 0.99, 0.515);
	plate.raycast = () => {};
	g.add(head, plate, inked(block(1.7, 0.12, 1.2, 0, 0.06, 0)), inked(block(0.95, 0.07, 0.2, 0, 0.8, 0.58, matte(0x8a7440))));
	for (const x of [-0.72, 0.72]) g.add(block(0.022, 2.3, 0.022, x, 1.35, 0.51, matte(BRASS)));

	// Three rows show through the window, as on a real machine; only the middle one pays.
	const band = strip();
	const reels = [-0.4, 0, 0.4].map((x) => {
		const map = band.clone();
		map.repeat.y = 3 / BANDE.length;
		const reel = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.87), new THREE.MeshBasicMaterial({ map }));
		reel.position.set(x, 1.6, 0.525);
		reel.raycast = () => {};
		g.add(reel);
		/** `stop` may fall between two stops while the reel turns. */
		return (stop: number) => (map.offset.y = 1 - (stop + 2) / BANDE.length);
	});
	const dim = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
	for (const y of [1.89, 1.31]) g.add(Object.assign(block(1.16, 0.29, 0.002, 0, y, 0.53, dim), { raycast: () => {} }));
	for (const x of [-0.61, 0.61]) {
		const mark = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 3), glow(BRASS, 1.6));
		mark.rotation.z = x < 0 ? -Math.PI / 2 : Math.PI / 2;
		mark.position.set(x, 1.6, 0.535);
		g.add(mark);
	}
	for (const [w, h, x, y] of [[1.34, 0.04, 0, 2.07], [1.34, 0.04, 0, 1.13], [0.04, 0.94, -0.67, 1.6], [0.04, 0.94, 0.67, 1.6]]) g.add(block(w, h, 0.04, x, y, 0.52, glow(NEON)));
	// The lever pivots at its foot.
	const arm = new THREE.Group();
	arm.position.set(0.86, 1.2, 0.2);
	const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), matte(BRASS));
	lever.position.y = 0.4;
	const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), glow(NEON, 1.6));
	knob.position.y = 0.85;
	arm.add(lever, knob);
	arm.userData.part = 'levier';
	g.add(arm);
	return { g, reels, arm };
}

/** A figurine built from a few blocks, facing +z, in the coat its animal really wears. `legs` swing when it runs. */
function animal(id: (typeof ANIMAUX)[number]['id']) {
	const g = new THREE.Group();
	const legs: THREE.Mesh[] = [];
	const add = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, tilt = 0) => {
		const m = block(w, h, d, x, y, z, matte(hex));
		m.rotation.x = tilt;
		g.add(m);
		return m;
	};
	const four = (w: number, h: number, x: number, front: number, back: number, hex: number) => {
		for (const [sx, z] of [[-1, front], [1, front], [-1, back], [1, back]]) legs.push(add(w, h, w, sx * x, h / 2, z, hex));
	};
	if (id === 'cheval') {
		const [bay, mane] = [0x8a4f26, 0x241408];
		add(0.13, 0.14, 0.36, 0, 0.31, 0, bay);
		four(0.04, 0.25, 0.045, 0.14, -0.14, bay);
		add(0.07, 0.2, 0.08, 0, 0.44, 0.18, bay, 0.55);
		add(0.07, 0.08, 0.16, 0, 0.53, 0.27, bay, 0.25);
		add(0.025, 0.18, 0.04, 0, 0.47, 0.13, mane, 0.55);
		add(0.03, 0.18, 0.03, 0, 0.28, -0.2, mane, -0.35);
	} else if (id === 'levrier') {
		const [grey, muzzle] = [0xa3a19c, 0x6a6864];
		add(0.09, 0.1, 0.34, 0, 0.25, 0, grey);
		four(0.028, 0.2, 0.03, 0.14, -0.14, grey);
		add(0.05, 0.12, 0.06, 0, 0.33, 0.17, grey, 0.7);
		add(0.055, 0.055, 0.15, 0, 0.38, 0.26, muzzle, 0.1);
		add(0.018, 0.16, 0.018, 0, 0.24, -0.21, muzzle, -0.9);
	} else if (id === 'lievre') {
		const [tawny, tail] = [0xc49a5e, 0xf5f0e6];
		add(0.1, 0.11, 0.2, 0, 0.14, 0, tawny);
		for (const x of [-0.045, 0.045]) legs.push(add(0.035, 0.1, 0.035, x, 0.05, 0.07, tawny), add(0.045, 0.09, 0.12, x, 0.045, -0.08, tawny));
		add(0.085, 0.085, 0.1, 0, 0.24, 0.12, tawny);
		for (const x of [-0.025, 0.025]) add(0.022, 0.15, 0.03, x, 0.35, 0.1, tawny, -0.2);
		add(0.05, 0.05, 0.05, 0, 0.17, -0.12, tail);
	} else {
		const [shell, skin] = [0x4f8a4a, 0x8fae5d];
		const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), matte(shell));
		dome.scale.set(1, 0.8, 1.25);
		dome.position.y = 0.06;
		g.add(inked(dome));
		four(0.05, 0.07, 0.11, 0.12, -0.12, skin);
		add(0.06, 0.06, 0.1, 0, 0.1, 0.22, skin);
	}
	g.scale.setScalar(1.3);
	// The track runs toward −z.
	g.rotation.y = Math.PI;
	return { g, legs };
}

export const LANE = 0.36;
export function course() {
	const g = new THREE.Group();
	g.position.set(-5, 0, -1.5);
	const line = block(1.5, 0.03, 0.06, 0, 0.72, -2.9, glow(NEON));
	line.userData.part = 'depart';
	g.add(inked(block(1.5, 0.7, 6.2, 0, 0.35, 0)), block(1.44, 0.008, 6.14, 0, 0.704, 0, matte(FELT)), line);
	for (const x of [-LANE, 0, LANE]) g.add(block(0.02, 0.01, 6.2, x, 0.712, 0, glow(PAPER, 0.6)));
	const brass = matte(BRASS);
	for (const x of [-0.73, 0.73]) {
		g.add(block(0.03, 0.03, 6.2, x, 0.82, 0, brass), block(0.07, 1.95, 0.07, x * 1.12, 0.975, -2.9, brass));
		for (let z = -3; z <= 3; z += 1.5) g.add(block(0.03, 0.12, 0.03, x, 0.76, z, brass));
	}
	const arch = block(1.72, 0.09, 0.07, 0, 1.95, -2.9, glow(NEON, 1.6));
	arch.userData.part = 'depart';
	// Black and white squares under the arch: the finish reads as one without colour.
	const flagMap = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 8 }));
	const c = (flagMap.image as HTMLCanvasElement).getContext('2d')!;
	for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
		c.fillStyle = (i + j) % 2 ? '#f5f0e6' : '#141413';
		c.fillRect(i * 4, j * 4, 4, 4);
	}
	flagMap.magFilter = THREE.NearestFilter;
	flagMap.colorSpace = THREE.SRGBColorSpace;
	const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.2), new THREE.MeshBasicMaterial({ map: flagMap, side: THREE.DoubleSide }));
	flag.position.set(0, 1.8, -2.9);
	flag.raycast = () => {};
	g.add(arch, flag);
	const runners = ANIMAUX.map((a, i) => {
		const r = animal(a.id);
		r.g.position.set((i - 1.5) * LANE, 0.71, 2.6);
		r.g.userData = { part: 'coureur', n: i };
		g.add(r.g);
		return r;
	});
	return { g, runners };
}

/** A half-moon table against the wall: the bank behind its straight edge, the visitor in front of the curve. */
export function blackjack() {
	const g = new THREE.Group();
	g.position.set(-1.5, 0, -5.75);
	const half = (radius: number, height: number, hex: number) => new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40, 1, false, -Math.PI / 2, Math.PI), matte(hex));
	const foot = inked(half(1.1, 0.84, BLOCK));
	foot.position.y = 0.42;
	const top = inked(half(1.5, 0.08, 0x8a7440));
	top.position.y = 0.88;
	const felt = new THREE.Mesh(new THREE.CircleGeometry(1.42, 40, 0, Math.PI), matte(FELT));
	felt.rotation.x = -Math.PI / 2;
	felt.rotation.z = Math.PI;
	felt.position.y = 0.922;
	const arc = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 40, 1, 0, Math.PI), glow(PAPER, 0.6));
	arc.rotation.copy(felt.rotation);
	arc.position.y = 0.925;
	arc.raycast = () => {};
	// The shoe the cards come from: a click on it deals.
	const shoe = inked(block(0.3, 0.16, 0.42, 1, 1, 0.3, matte(0x141413)));
	shoe.userData.part = 'sabot';
	const mat = new THREE.Group();
	mat.position.set(0, 0.93, 0.62);
	g.add(foot, top, felt, arc, shoe, mat);
	return { g, mat };
}
