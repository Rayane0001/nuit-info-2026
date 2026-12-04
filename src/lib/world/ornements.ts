import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { plaques } from '#lib/collection.ts';
import { BRASS, INK, PAPER, VERMILION, WALL_H, block, inked, matte, sign } from './decor.ts';
import { CORRIDOR_END, CORRIDOR_Z, DOORS, HALL_X, HALL_Z, OBSTACLES } from './plan.ts';

const WOOD = 0x3a2a20, ROUGE = 0x7f231e;

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
	const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const tex = new THREE.CanvasTexture(cv);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 8;
	const paint = () => (draw(cv.getContext('2d')!), (tex.needsUpdate = true));
	paint();
	document.fonts?.ready.then(paint);
	if (repeat) ((tex.wrapS = tex.wrapT = THREE.RepeatWrapping), tex.repeat.set(...repeat));
	return tex;
}

/** Black and white marble laid on the diagonal, with a gilt joint: the floor of a palace gallery. */
export function marble(w: number, d: number) {
	const tile = 1.2;
	const tex = canvasTexture(256, 256, (g) => {
		g.fillStyle = '#efe7d6';
		g.fillRect(0, 0, 256, 256);
		g.fillStyle = '#2b2623';
		g.fillRect(0, 0, 128, 128);
		g.fillRect(128, 128, 128, 128);
		g.strokeStyle = '#c9a24b';
		g.lineWidth = 3;
		g.strokeRect(0, 0, 128, 128);
		g.strokeRect(128, 128, 128, 128);
		// Veins: gold in the black marble, grey in the white.
		g.lineWidth = 0.9;
		for (const [ox, oy, style] of [[0, 0, 'rgba(226,190,100,0.5)'], [128, 128, 'rgba(226,190,100,0.5)'], [128, 0, 'rgba(110,100,88,0.3)'], [0, 128, 'rgba(110,100,88,0.3)']] as const) {
			g.strokeStyle = style;
			for (let v = 0; v < 2; v++) {
				g.beginPath();
				let x = ox + 8 + Math.random() * 30, y = oy + 8 + Math.random() * 112;
				g.moveTo(x, y);
				while (x < ox + 118) g.lineTo((x += 10 + Math.random() * 18), (y = Math.max(oy + 6, Math.min(oy + 122, y + (Math.random() - 0.5) * 12))));
				g.stroke();
			}
		}
	}, [w / (tile * 2), d / (tile * 2)]);
	tex.rotation = Math.PI / 4;
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: tex }));
	m.rotation.x = -Math.PI / 2;
	m.receiveShadow = true;
	return m;
}

/**
 * Plaster, plain or with moulded panels every PERIOD metres: one drawing, repeated along each wall.
 * `rich`: the hall's deep red with gilded mouldings, after the red rooms of the Louvre; the corridor of 2046 keeps the colour of bare paper.
 */
const PERIOD = 2.4;
const plaster = (panelled: boolean, rich: boolean) => canvasTexture(256, 512, (g) => {
	g.fillStyle = rich ? '#7f231e' : '#efe7d6';
	g.fillRect(0, 0, 256, 512);
	g.fillStyle = rich ? 'rgba(20,20,19,0.08)' : 'rgba(20,20,19,0.03)';
	for (let i = 0; i < 900; i++) g.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
	if (rich) {
		// Damask: a lattice of gold lozenges stencilled on the red, as palace silk is woven.
		g.fillStyle = 'rgba(214,176,88,0.3)';
		for (let row = 0; row < 26; row++)
			for (let col = 0; col < 8; col++) {
				const x = col * 32 + (row % 2) * 16 + 8, y = row * 20 + 8;
				g.beginPath();
				g.moveTo(x, y - 8);
				g.lineTo(x + 6, y);
				g.lineTo(x, y + 8);
				g.lineTo(x - 6, y);
				g.fill();
			}
	}
	if (!panelled) return;
	// One tall panel between the dado and the crown: a shadow line, a highlight beside it, a fine inner fillet.
	const top = (1 - 4.7 / WALL_H) * 512, bottom = (1 - 1.45 / WALL_H) * 512;
	const gilt = [[26, '#c9a24b', 5], [30, 'rgba(255,236,170,0.85)', 1.5], [42, 'rgba(201,162,75,0.8)', 2]] as const;
	for (const [inset, style, width] of rich ? gilt : ([[26, 'rgba(20,20,19,0.3)', 3], [29, 'rgba(255,255,255,0.7)', 2], [40, 'rgba(20,20,19,0.16)', 1.5]] as const)) {
		g.strokeStyle = style;
		g.lineWidth = width;
		g.strokeRect(inset, top + inset - 26, 256 - inset * 2, bottom - top - (inset - 26) * 2);
	}
});
// Drawn on first use: this module and decor.ts import each other, and WALL_H is not set yet while it loads.
const plasters: Record<string, THREE.CanvasTexture> = {};
export function wall(w: number, h: number, d: number, x: number, y: number, z: number, panelled = true, rich = false) {
	const tex = (plasters[`${panelled}${rich}`] ??= plaster(panelled, rich)).clone();
	tex.wrapS = THREE.RepeatWrapping;
	tex.repeat.set(Math.max(w, d) / PERIOD, 1);
	tex.needsUpdate = true;
	const face = new THREE.MeshLambertMaterial({ map: tex }), side = matte(rich ? ROUGE : 0xefe7d6);
	const m = inked(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), w > d ? [side, side, side, side, face, face] : [face, face, side, side, side, side]));
	m.position.set(x, y, z);
	return m;
}

/** A soft warm pool of light, laid flat or hung on a wall. */
const poolTex = canvasTexture(128, 128, (g) => {
	const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
	for (const [s, a] of [[0, 0.9], [0.4, 0.45], [1, 0]] as const) gr.addColorStop(s, `rgba(255,236,200,${a})`);
	g.fillStyle = gr;
	g.fillRect(0, 0, 128, 128);
});
export function pool(w: number, d: number, opacity = 0.55) {
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
	m.rotation.x = -Math.PI / 2;
	m.raycast = () => {};
	return m;
}

const shade = <T extends THREE.Object3D>(o: T): T => (o.traverse((c) => c instanceof THREE.Mesh && (c.castShadow = c.receiveShadow = true)), o);

/** Dark wood dado with a brass rail, and an ink crown under the ceiling line, along a wall from (x0, z0) to (x1, z1); `nx, nz` points into the room. */
function panelling(x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, top: number) {
	const g = new THREE.Group(), len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2 + nx * 0.06, cz = (z0 + z1) / 2 + nz * 0.06, along = x0 === x1;
	const box = (h: number, y: number, depth: number, hex: number) => block(along ? depth : len, h, along ? len : depth, cx + nx * depth * 0.3, y, cz + nz * depth * 0.3, hex);
	g.add(box(1, 0.5, 0.08, WOOD), box(0.09, 1.02, 0.16, BRASS), box(0.14, 0.08, 0.12, BRASS));
	// Raised panels in the dado, every 1.2 m.
	for (let t = 0.6; t < len - 0.3; t += 1.2) {
		const px = along ? cx + nx * 0.06 : Math.min(x0, x1) + t, pz = along ? Math.min(z0, z1) + t : cz + nz * 0.06;
		g.add(block(along ? 0.02 : 0.9, 0.6, along ? 0.9 : 0.02, px, 0.5, pz, 0x4a372a), block(along ? 0.03 : 0.6, 0.32, along ? 0.6 : 0.03, px, 0.5, pz, BRASS));
	}
	shade(g);
	// Added after the shading: from up there the crown would throw a stray stripe of shadow across the hall.
	g.add(box(0.3, top - 0.15, 0.12, BRASS), box(0.06, top - 0.32, 0.14, INK));
	return g;
}

function bench(x: number, z: number) {
	const g = new THREE.Group();
	// Red velvet on a gilt frame.
	g.add(block(2.2, 0.16, 0.6, 0, 0.52, 0, ROUGE), block(2.26, 0.07, 0.66, 0, 0.41, 0, BRASS));
	for (const sx of [-0.95, 0.95]) for (const sz of [-0.22, 0.22]) g.add(block(0.06, 0.42, 0.06, sx, 0.21, sz, BRASS));
	g.position.set(x, 0, z);
	return shade(g);
}

function palm(x: number, z: number) {
	const g = new THREE.Group();
	const pot = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.6, 16), matte(BRASS)));
	pot.position.y = 0.3;
	const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.3, 8), matte(WOOD));
	trunk.position.y = 1.2;
	g.add(pot, trunk);
	const leafGeo = new THREE.ConeGeometry(0.16, 1.1, 4).scale(1, 1, 0.3).rotateX(Math.PI / 2).translate(0, 0, 0.55);
	for (let i = 0; i < 7; i++) {
		const leaf = new THREE.Mesh(leafGeo, matte(0x3f5a3a));
		leaf.position.y = 1.85;
		// Spin first, then droop, so every frond bends outwards.
		leaf.rotation.set(0.7 + (i % 2) * 0.3, (i / 7) * Math.PI * 2, 0, 'YXZ');
		g.add(leaf);
	}
	g.position.set(x, 0, z);
	return shade(g);
}

/** A compass rose inlaid in gold at the heart of the hall, the museum's name round it: what the eye lands on from above. */
function medallion(x: number, z: number, r: number) {
	const tex = canvasTexture(1024, 1024, (g) => {
		const ray = (a: number, len: number) => [512 + Math.sin(a) * len, 512 - Math.cos(a) * len] as const;
		g.clearRect(0, 0, 1024, 1024);
		for (const [radius, fill] of [[508, '#c9a24b'], [492, '#1c1917'], [392, '#c9a24b'], [384, '#efe7d6']] as const) {
			g.fillStyle = fill;
			g.beginPath();
			g.arc(512, 512, radius, 0, Math.PI * 2);
			g.fill();
		}
		// Sixteen points, long and short, each split into a lit and a shaded half like cut metal.
		for (let i = 0; i < 16; i++) {
			const a = (i / 16) * Math.PI * 2, tip = ray(a, i % 4 === 0 ? 372 : i % 2 === 0 ? 290 : 200);
			for (const [side, fill] of [[-1, '#e6c66e'], [1, '#9c7426']] as const) {
				g.fillStyle = fill;
				g.beginPath();
				g.moveTo(512, 512);
				g.lineTo(...ray(a + side * 0.2, 96));
				g.lineTo(...tip);
				g.fill();
			}
		}
		g.fillStyle = '#c9332b';
		g.beginPath();
		g.arc(512, 512, 30, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = '#e6c66e';
		g.font = '600 50px "IBM Plex Mono", monospace';
		g.textAlign = 'center';
		const words = "MUSÉE DES RÉUSSITES DE L'HUMANITÉ · 2006 — 2046 · INVENTAIRE AVANT OUBLI · ";
		[...words].forEach((c, i) => {
			g.save();
			g.translate(512, 512);
			g.rotate((i / words.length) * Math.PI * 2);
			g.fillText(c, 0, -424);
			g.restore();
		});
	});
	const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
	m.rotation.x = -Math.PI / 2;
	m.position.set(x, 0.003, z);
	m.raycast = () => {};
	return m;
}

/** The Sun King's emblem behind the timeline: a gold sun whose rays fan out over the wall of years. */
function sunburst() {
	const tex = canvasTexture(1024, 1024, (g) => {
		g.clearRect(0, 0, 1024, 1024);
		for (let i = 0; i < 64; i++) {
			const a = (i / 64) * Math.PI * 2, len = i % 4 === 0 ? 505 : i % 2 === 0 ? 420 : 330, w = i % 2 === 0 ? 0.035 : 0.022;
			g.fillStyle = i % 2 === 0 ? 'rgba(232,200,112,0.95)' : 'rgba(180,138,50,0.9)';
			g.beginPath();
			g.moveTo(512 + Math.cos(a - w) * 150, 512 + Math.sin(a - w) * 150);
			g.lineTo(512 + Math.cos(a) * len, 512 + Math.sin(a) * len);
			g.lineTo(512 + Math.cos(a + w) * 150, 512 + Math.sin(a + w) * 150);
			g.fill();
		}
	});
	const m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
	m.position.set(0, 4.15, -HALL_Z + 0.005);
	m.raycast = () => {};
	return m;
}

/** A coffered ceiling: gold beams, red caissons, a gold rosette in each. */
export function coffers(w: number, d: number) {
	const tex = canvasTexture(256, 256, (g) => {
		g.fillStyle = '#c9a24b';
		g.fillRect(0, 0, 256, 256);
		g.fillStyle = '#7f231e';
		g.fillRect(30, 30, 196, 196);
		g.strokeStyle = '#f0d688';
		g.lineWidth = 5;
		g.strokeRect(30, 30, 196, 196);
		g.strokeStyle = '#c9a24b';
		g.lineWidth = 4;
		g.strokeRect(50, 50, 156, 156);
		// A gold rosette of eight petals in each caisson.
		g.fillStyle = '#e6c66e';
		for (let i = 0; i < 8; i++) {
			g.beginPath();
			g.ellipse(128 + Math.cos((i / 8) * Math.PI * 2) * 30, 128 + Math.sin((i / 8) * Math.PI * 2) * 30, 30, 11, (i / 8) * Math.PI * 2, 0, Math.PI * 2);
			g.fill();
		}
	}, [w / 2.5, d / 2.5]);
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex }));
	m.rotation.x = Math.PI / 2;
	m.raycast = () => {};
	return m;
}

/** The marble is polished: a faint mirror of the hall laid over it, so the frames, the lamps and the visitor run across the floor. The hall is drawn twice for it. */
export function polish(w: number, d: number, side: number) {
	const mirror = new Reflector(new THREE.PlaneGeometry(w, d), { textureWidth: side, textureHeight: side, clipBias: 0.003 });
	const m = mirror.material as THREE.ShaderMaterial;
	m.fragmentShader = 'uniform sampler2D tDiffuse; varying vec4 vUv;\nvoid main() {\n\tgl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb, 0.24);\n\t#include <colorspace_fragment>\n}';
	Object.assign(m, { transparent: true, depthWrite: false });
	mirror.rotation.x = -Math.PI / 2;
	mirror.renderOrder = 1;
	mirror.raycast = () => {};
	return mirror;
}

const GLOW = new THREE.MeshBasicMaterial({ color: 0xfff1cf }), bulbGeo = new THREE.SphereGeometry(0.085, 10, 8);
/** A gilt chandelier: three rings of lamps, a crystal drop under each, hung from the ceiling over a pool of their light. */
function chandelier(x: number, z: number) {
	const g = new THREE.Group(), light = pool(5, 5, 0.3);
	light.position.y = 0.02;
	g.add(light, block(0.06, WALL_H - 5.7, 0.06, 0, (WALL_H + 5.7) / 2, 0, BRASS));
	const drop = new THREE.ConeGeometry(0.045, 0.26, 4).rotateX(Math.PI);
	g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10).translate(0, 5.72, 0), matte(BRASS)));
	for (const [r, y, n] of [[1.5, 5.9, 14], [1, 6.35, 10], [0.5, 6.8, 6]] as const) {
		const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 36).rotateX(Math.PI / 2), matte(BRASS));
		ring.position.y = y;
		g.add(ring, block(r * 2, 0.03, 0.03, 0, y, 0, BRASS), block(0.03, 0.03, r * 2, 0, y, 0, BRASS));
		for (let i = 0; i < n; i++) {
			const bx = Math.cos((i / n) * Math.PI * 2) * r, bz = Math.sin((i / n) * Math.PI * 2) * r, bulb = new THREE.Mesh(bulbGeo, GLOW);
			bulb.position.set(bx, y + 0.2, bz);
			// Under each lamp a crystal drop that catches its light.
			const crystal = new THREE.Mesh(drop, GLOW);
			crystal.position.set(bx, y - 0.2, bz);
			g.add(bulb, crystal, block(0.035, 0.16, 0.035, bx, y + 0.08, bz, PAPER));
		}
	}
	g.position.set(x, 0, z);
	return g;
}

/** The Nuit's twenty editions set in the floor as brass plaques, 2007 → 2026: the museum stands on them. */
function nuitPlaques() {
	const n = plaques.length, w = 0.82, gap = 0.08;
	const tex = canvasTexture(220 * n, 160, (g) => {
		plaques.forEach((p, i) => {
			const x = i * 220;
			g.fillStyle = p.year === 2026 ? '#c9332b' : '#a6894a';
			g.fillRect(x + 4, 4, 212, 152);
			g.strokeStyle = '#141413';
			g.lineWidth = 4;
			g.strokeRect(x + 12, 12, 196, 136);
			g.fillStyle = '#141413';
			g.textAlign = 'center';
			g.font = '700 60px "IBM Plex Mono", monospace';
			g.fillText(String(p.year), x + 110, 82);
			g.font = '500 24px "IBM Plex Mono", monospace';
			g.fillText(p.participants ? `${p.participants} nuitards` : 'cette nuit', x + 110, 124);
		});
	});
	const span = n * (w + gap);
	const m = new THREE.Mesh(new THREE.PlaneGeometry(span, w * (160 / 220)), new THREE.MeshLambertMaterial({ map: tex }));
	m.rotation.x = -Math.PI / 2;
	m.position.set(0, 0.008, -HALL_Z + 2.3);
	m.receiveShadow = true;
	return m;
}

/** Everything that makes the hall a museum rather than a box: stone, wood, brass, benches, palms, light. */
export function createOrnements() {
	const root = new THREE.Group();
	root.add(panelling(-HALL_X, -HALL_Z, HALL_X, -HALL_Z, 0, 1, WALL_H), panelling(-HALL_X, HALL_Z * 3, HALL_X, HALL_Z * 3, 0, -1, WALL_H));
	// North to south whatever the order of DOORS, or the dado runs across the doorways.
	const edges = [-HALL_Z, ...DOORS.map((d) => d.z).sort((a, b) => a - b).flatMap((z) => [z - 0.85, z + 0.85]), HALL_Z * 3];
	for (let i = 0; i < edges.length; i += 2) root.add(panelling(-HALL_X, edges[i], -HALL_X, edges[i + 1], 1, 0, WALL_H));
	for (const [a, b] of [[-HALL_Z, -CORRIDOR_Z], [CORRIDOR_Z, HALL_Z * 3]]) root.add(panelling(HALL_X, a, HALL_X, b, -1, 0, WALL_H));
	for (const o of OBSTACLES) root.add(o.hx > 0.5 ? bench(o.x, o.z) : palm(o.x, o.z));
	root.add(nuitPlaques(), medallion(0, 1.3, 2.3));
	// The way to 2046 is a gilded portal: two pilasters and a lintel over the mouth of the corridor, the year on it.
	// The pilasters wrap the end of the hall's wall, a hair inside the doorway, so no two faces share a plane.
	for (const s of [-1, 1]) {
		const z = s * (CORRIDOR_Z + 0.31);
		root.add(block(0.62, 5.9, 0.7, HALL_X - 0.04, 2.95, z, BRASS), block(0.74, 0.28, 0.9, HALL_X - 0.05, 5.76, z, BRASS), block(0.74, 0.25, 0.9, HALL_X - 0.05, 0.125, z, BRASS));
	}
	const year = sign('Exposition éphémère', '2046', 2.8, true);
	year.position.set(HALL_X - 0.37, 6.25, 0);
	year.rotation.y = -Math.PI / 2;
	root.add(block(0.62, 0.7, CORRIDOR_Z * 2 + 1.9, HALL_X - 0.04, 6.25, 0, BRASS), year);
	for (const [x, z] of [[-6.5, 0.4], [0, 0.4], [6.5, 0.4], [-6.5, 9.5], [0, 9.5], [6.5, 9.5]]) root.add(chandelier(x, z));
	root.add(sunburst());
	// Gilt pilasters beat time along the red walls: clear of the frames, the doors and their signs.
	const pilaster = (x: number, z: number, along: boolean) => root.add(block(along ? 0.24 : 0.55, 6.9, along ? 0.55 : 0.24, x, 4.55, z, BRASS), block(along ? 0.34 : 0.75, 0.3, along ? 0.75 : 0.34, x, 7.95, z, BRASS), block(along ? 0.34 : 0.75, 0.22, along ? 0.75 : 0.34, x, 1.2, z, BRASS));
	for (const x of [-8.7, 8.7]) pilaster(x, -HALL_Z + 0.12, false);
	for (const x of [-8, -4.4, 4.4, 8]) pilaster(x, HALL_Z * 3 - 0.12, false);
	for (const z of [-4.45, 4.45, 6.6, 9, 11.4, 13.8]) (pilaster(-HALL_X + 0.12, z, true), z > 4 && pilaster(HALL_X - 0.12, z, true));

	// The corridor: a vermilion runner edged in brass, and a pool of light under each lamp.
	const len = CORRIDOR_END - HALL_X;
	const runner = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.6), matte(0x7a2420));
	runner.rotation.x = -Math.PI / 2;
	runner.position.set(HALL_X + len / 2, 0.01, 0);
	runner.receiveShadow = true;
	root.add(runner);
	for (const z of [-0.82, 0.82]) {
		const rail = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.06), matte(BRASS));
		rail.rotation.x = -Math.PI / 2;
		rail.position.set(HALL_X + len / 2, 0.012, z);
		root.add(rail);
	}
	root.add(panelling(HALL_X + 0.3, -CORRIDOR_Z, CORRIDOR_END, -CORRIDOR_Z, 0, 1, WALL_H), panelling(HALL_X + 0.3, CORRIDOR_Z, CORRIDOR_END, CORRIDOR_Z, 0, -1, WALL_H));
	return root;
}
