import * as THREE from 'three';
import { POCKETS, ZERO, colourOf } from '#lib/roulette.ts';

/** « Nuit d'encre » : the corridor's palette inverted. Neon is a lighter vermilion so it holds 4.5:1 on ink. */
export const PAPER = 0xf5f0e6;
export const NEON = 0xf0564a;
export const BRASS = 0xc9a85a;
const WALL = 0x242220;
const FLOOR = 0x2b2926;
const BLOCK = 0x1b1a18;

export const matte = (hex: number) => new THREE.MeshLambertMaterial({ color: hex });
/** Unlit and brighter than white: the only surfaces the bloom pass picks up. */
export const glow = (hex: number, gain = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(gain), toneMapped: false });

const edge = new THREE.LineBasicMaterial({ color: PAPER, transparent: true, opacity: 0.45 });
/** Every volume is drawn like the corridor: a paper line on each edge. */
export function inked<T extends THREE.Mesh>(mesh: T): T {
	const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), edge);
	// A click is aimed at the volume, never at its outline.
	lines.raycast = () => {};
	mesh.add(lines);
	return mesh;
}

export function block(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material = matte(BLOCK)) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
	m.position.set(x, y, z);
	return m;
}

/** A neon sign: text drawn once into a canvas with the page's own mono font, no font file fetched by the 3D engine. */
export function sign(text: string, width: number) {
	const canvas = document.createElement('canvas');
	canvas.width = 1024;
	canvas.height = 160;
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	const draw = () => {
		const c = canvas.getContext('2d')!;
		c.clearRect(0, 0, 1024, 160);
		c.font = '400 84px "IBM Plex Mono", ui-monospace, monospace';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.letterSpacing = '10px';
		c.lineJoin = 'round';
		c.strokeStyle = '#f0564a';
		c.lineWidth = 7;
		c.strokeText(text, 512, 84);
		c.strokeStyle = '#ffe1dc';
		c.lineWidth = 2;
		c.strokeText(text, 512, 84);
		texture.needsUpdate = true;
	};
	draw();
	document.fonts.load('400 84px "IBM Plex Mono"').then(draw);
	const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) });
	return new THREE.Mesh(new THREE.PlaneGeometry(width, (width * 160) / 1024), material);
}

function room() {
	const g = new THREE.Group();
	const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), matte(FLOOR));
	floor.rotation.x = -Math.PI / 2;
	const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.8), glow(PAPER, 1.02));
	door.position.set(-5.99, 1.4, 3.6);
	door.rotation.y = Math.PI / 2;
	const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0.1 }));
	spill.rotation.x = -Math.PI / 2;
	spill.position.set(-4.7, 0.02, 3.6);
	g.add(floor, inked(block(0.2, 4, 12.2, -6.1, 2, -0.1, matte(WALL))), inked(block(12, 4, 0.2, 0, 2, -6.1, matte(WALL))), door, spill);

	// A line of neon where each wall meets the floor.
	g.add(block(12, 0.05, 0.05, 0, 0.05, -5.96, glow(NEON, 1.5)), block(0.05, 0.05, 12, -5.96, 0.05, 0, glow(NEON, 1.5)));

	g.add(new THREE.AmbientLight(0xffffff, 1.5));
	const key = new THREE.DirectionalLight(0xfff4e0, 1.4);
	key.position.set(4, 10, 6);
	g.add(key);
	// Three pools of neon light on the floor, one per table: no shadows, so they cost almost nothing.
	// The two side pools hang where the visitor never stands right under them: paper lit past white would bloom.
	for (const [x, y, z, power] of [[1.3, 2.4, 1.3, 26], [3.3, 3, -3.6, 16], [-4.9, 2.6, -1.5, 16]]) {
		const light = new THREE.PointLight(NEON, power, 8, 2);
		light.position.set(x, y, z);
		g.add(light);
	}
	// What the overview looks through, and a visitor standing inside must see: two walls, the ceiling and its lamps.
	const shell = new THREE.Group();
	const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 12.4), matte(0x161514));
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = 4;
	const beams = new THREE.GridHelper(12, 6, PAPER, PAPER);
	beams.position.y = 3.99;
	Object.assign(beams.material, { transparent: true, opacity: 0.07 });
	shell.add(ceiling, beams, inked(block(0.2, 4, 12.2, 6.1, 2, 0.1, matte(WALL))), inked(block(12.4, 4, 0.2, 0, 2, 6.1, matte(WALL))));
	shell.add(block(12, 0.05, 0.05, 0, 0.05, 5.96, glow(NEON, 1.5)), block(0.05, 0.05, 12, 5.96, 0.05, 0, glow(NEON, 1.5)));
	const lamp = new THREE.CircleGeometry(0.3, 24);
	for (const x of [-3.6, 0, 3.6]) {
		for (const z of [-3.6, 0, 3.6]) {
			const m = new THREE.Mesh(lamp, glow(PAPER, 1.25));
			m.rotation.x = Math.PI / 2;
			m.position.set(x, 3.97, z);
			shell.add(m);
		}
	}
	// The museum's frames, hung empty on the two near walls, each over its brass plate.
	for (const z of [-3.4, -1.2, 3.4]) shell.add(inked(block(0.05, 1.2, 0.9, 5.97, 1.8, z, matte(0x1f1d1b))), block(0.03, 0.09, 0.4, 5.97, 1.02, z, matte(BRASS)));
	for (const x of [-3.5, 3.5]) shell.add(inked(block(0.9, 1.2, 0.05, x, 1.8, 5.97, matte(0x1f1d1b))), block(0.4, 0.09, 0.03, x, 1.02, 5.97, matte(BRASS)));
	g.add(shell);
	return { g, shell, door, floor };
}

const POCKET_RADIUS = 1.22;
export const pocketAngle = (year: number) => ((year - ZERO) / POCKETS.length) * Math.PI * 2;
const pocketColour = (year: number) => new THREE.Color(colourOf(year) === 'futur' ? NEON : colourOf(year) === 'passe' ? PAPER : BRASS);

function roulette() {
	const g = new THREE.Group();
	g.position.set(1.3, 0, 1.3);
	const base = inked(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.45, 0.9, 40), matte(BLOCK)));
	base.position.y = 0.45;
	const rim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.035, 8, 72), glow(NEON));
	rim.rotation.x = Math.PI / 2;
	rim.position.y = 0.92;

	const wheel = new THREE.Group();
	wheel.position.y = 0.93;
	const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 48), matte(0x141413));
	const pockets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.1, 0.4), new THREE.MeshBasicMaterial({ toneMapped: false }), POCKETS.length);
	const at = new THREE.Object3D();
	POCKETS.forEach((year, i) => {
		const a = pocketAngle(year);
		at.position.set(Math.cos(a) * POCKET_RADIUS, 0.08, Math.sin(a) * POCKET_RADIUS);
		at.rotation.y = Math.PI / 2 - a;
		at.updateMatrix();
		pockets.setMatrixAt(i, at.matrix);
		pockets.setColorAt(i, pocketColour(year));
	});
	const hub = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 24), matte(BRASS));
	hub.position.y = 0.26;
	pockets.userData.part = 'case';
	hub.userData.part = 'lancer';

	// Each year is written inside its pocket, reading outward, so a pocket can be chosen by clicking it.
	const SIZE = 1024;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = SIZE;
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	const write = () => {
		const c = canvas.getContext('2d')!;
		c.clearRect(0, 0, SIZE, SIZE);
		c.font = '500 34px "IBM Plex Mono", ui-monospace, monospace';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		for (const year of POCKETS) {
			c.save();
			c.translate(SIZE / 2, SIZE / 2);
			c.rotate(pocketAngle(year));
			c.fillStyle = `#${pocketColour(year).getHexString()}`;
			c.fillText(String(year), SIZE * 0.39, 0);
			c.restore();
		}
		texture.needsUpdate = true;
	};
	write();
	document.fonts.load('500 34px "IBM Plex Mono"').then(write);
	const years = new THREE.Mesh(new THREE.CircleGeometry(1.01, 48), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
	years.rotation.x = -Math.PI / 2;
	years.position.y = 0.035;
	years.raycast = () => {};
	wheel.add(disc, pockets, hub, years);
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

	const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), glow(PAPER, 1.5));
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
	g.add(base, rim, wheel, ball, halo, bulbs);

	/** The winning pocket lights up enough to bloom; every other pocket goes back to its plain colour. */
	const light = (year: number | null) => {
		POCKETS.forEach((y, i) => pockets.setColorAt(i, pocketColour(y).multiplyScalar(y === year ? 2.6 : 1)));
		pockets.instanceColor!.needsUpdate = true;
	};
	return { g, wheel, ball, rim, light, chase, radius: POCKET_RADIUS };
}

function machine() {
	const g = new THREE.Group();
	g.position.set(2.4, 0, -5.1);
	g.add(inked(block(1.5, 2.6, 1, 0, 1.3, 0)), block(1.24, 0.84, 0.02, 0, 1.6, 0.51, matte(0x0b0b0b)));
	// The head is kept low: the room's sign hangs on the wall right above it.
	const head = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1, 28, 1, false, Math.PI / 2, Math.PI), matte(BLOCK)));
	head.rotation.x = Math.PI / 2;
	head.scale.z = 0.4;
	head.position.y = 2.6;
	const plate = sign('◆ ◆ ◆  ×5', 0.9);
	plate.position.set(0, 0.99, 0.515);
	plate.raycast = () => {};
	g.add(head, plate, inked(block(1.7, 0.12, 1.2, 0, 0.06, 0)), inked(block(0.95, 0.07, 0.2, 0, 0.8, 0.58, matte(0x8a7440))));
	for (const x of [-0.72, 0.72]) g.add(block(0.022, 2.3, 0.022, x, 1.35, 0.51, matte(BRASS)));
	const reels: ((state: boolean | null, slide: number, scale: number) => void)[] = [];
	for (const x of [-0.4, 0, 0.4]) {
		const window = block(0.32, 0.62, 0.02, x, 1.6, 0.525, new THREE.MeshBasicMaterial({ color: 0x24211e }));
		const face = new THREE.Group();
		window.userData = face.userData = { part: 'rouleau', n: reels.length };
		g.add(window);
		face.position.set(x, 1.6, 0.54);
		// A card face down, a true accident, not an accident: three shapes, never colour alone.
		const dot = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), new THREE.MeshBasicMaterial({ color: PAPER }));
		const star = new THREE.Mesh(new THREE.CircleGeometry(0.14, 4), glow(BRASS, 2.2));
		const cross = new THREE.Group();
		for (const turn of [1, -1]) {
			const bar = block(0.22, 0.04, 0.001, 0, 0, 0, new THREE.MeshBasicMaterial({ color: NEON }));
			bar.rotation.z = (turn * Math.PI) / 4;
			cross.add(bar);
		}
		face.add(dot, star, cross);
		g.add(face);
		reels.push((state, slide, scale) => {
			dot.visible = state === null;
			star.visible = state === true;
			cross.visible = state === false;
			face.position.y = 1.6 + slide * 0.2;
			face.scale.setScalar(scale);
		});
	}
	for (const [w, h, x, y] of [[1.34, 0.04, 0, 2.06], [1.34, 0.04, 0, 1.14], [0.04, 0.92, -0.67, 1.6], [0.04, 0.92, 0.67, 1.6]]) g.add(block(w, h, 0.04, x, y, 0.52, glow(NEON)));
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

function course() {
	const g = new THREE.Group();
	g.position.set(-5, 0, -1.5);
	const line = block(1.5, 0.03, 0.06, 0, 0.72, -2.9, glow(NEON));
	line.userData.part = 'depart';
	g.add(inked(block(1.5, 0.7, 6.2, 0, 0.35, 0)), line);
	for (const x of [-0.25, 0.25]) g.add(block(0.02, 0.01, 6.2, x, 0.705, 0, glow(PAPER, 0.5)));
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
	const runners = [NEON, PAPER, BRASS].map((hex, i) => {
		const r = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), glow(hex, 1.1));
		r.position.set((i - 1) * 0.5, 0.88, 2.6);
		r.userData = { part: 'coureur', n: i };
		g.add(r);
		return r;
	});
	return { g, runners };
}

export function decor() {
	const root = new THREE.Group();
	const hall = room();
	const tables = { roulette: roulette(), machine: machine(), course: course() };
	const signs = [
		Object.assign(sign('FAITES VOS DATES', 4.3), { at: [-2.9, 3.2, -5.98, 0] }),
		Object.assign(sign('HASARDS HEUREUX', 4.1), { at: [2.4, 3.3, -5.98, 0] }),
		Object.assign(sign('COURSE DES PARIS', 4.3), { at: [-5.98, 3.2, -1.5, Math.PI / 2] }),
		Object.assign(sign('COULOIR', 4.3), { at: [-5.98, 3.15, 3.6, Math.PI / 2] }),
		Object.assign(sign('RIEN NE VA PLUS', 4.3), { at: [0, 3.2, 5.98, Math.PI] }),
		Object.assign(sign('ZÉRO ARGENT RÉEL', 4.3), { at: [5.98, 3.2, 0, -Math.PI / 2] })
	];
	for (const s of signs) {
		s.position.set(s.at[0], s.at[1], s.at[2]);
		s.rotation.y = s.at[3];
		s.raycast = () => {};
	}
	root.add(hall.g, tables.roulette.g, tables.machine.g, tables.course.g, ...signs.slice(0, 4));
	hall.shell.add(...signs.slice(4));
	return { root, signs, shell: hall.shell, door: hall.door, floor: hall.floor, ...tables };
}
