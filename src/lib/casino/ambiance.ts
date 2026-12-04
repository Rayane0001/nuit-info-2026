import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { BRASS, LAMP, PAPER, block, glow, inked, matte, sign, type decor } from './decor.ts';
import { souder } from './fusion.ts';
import { personne } from './personnages.ts';
import { SPOTS, type Vue } from './plan.ts';
import { tableaux } from './tableaux.ts';

/** Pixels per metre on the floor's drawing: the room is 12 m wide. */
const M = 2048 / 12;
const at = (metres: number) => (metres + 6) * M;
const DUST = 150;

function texture(size: number, draw: (c: CanvasRenderingContext2D) => void) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	draw(canvas.getContext('2d')!);
	const map = new THREE.CanvasTexture(canvas);
	map.colorSpace = THREE.SRGBColorSpace;
	return map;
}

/** Tiles in two inks, a runner from the door, and a rose around the roulette with one tick per pocket. */
function floorMap(size: number) {
	const map = texture(size, (c) => {
		c.scale(size / 2048, size / 2048);
		for (let i = 0; i < 12; i++) {
			for (let j = 0; j < 12; j++) {
				c.fillStyle = (i + j) % 2 ? '#30281f' : '#241d17';
				c.fillRect(i * M, j * M, M + 1, M + 1);
			}
		}
		c.strokeStyle = 'rgba(245, 240, 230, 0.14)';
		c.lineWidth = 2;
		for (let i = 0; i <= 12; i++) {
			c.strokeRect(i * M, -4, 0, 2056);
			c.strokeRect(-4, i * M, 2056, 0);
		}
		// The runner from the door is cut from the same baize as the tables.
		c.fillStyle = '#571b16';
		c.fillRect(0, at(2.8), at(-2.2), 1.6 * M);
		c.strokeStyle = 'rgba(201, 168, 90, 0.7)';
		c.lineWidth = 4;
		c.strokeRect(-8, at(2.8), at(-2.2) + 8, 1.6 * M);

		c.translate(at(1.3), at(1.3));
		c.fillStyle = 'rgba(245, 240, 230, 0.045)';
		for (let i = 0; i < 16; i += 2) {
			c.beginPath();
			c.arc(0, 0, 3.75 * M, (i * Math.PI) / 8, ((i + 1) * Math.PI) / 8);
			c.arc(0, 0, 2.5 * M, ((i + 1) * Math.PI) / 8, (i * Math.PI) / 8, true);
			c.fill();
		}
		for (const [r, style, width] of [[2.5, 'rgba(240, 86, 74, 0.5)', 4], [3.75, 'rgba(240, 86, 74, 0.5)', 4], [3.86, 'rgba(245, 240, 230, 0.3)', 2]] as const) {
			c.strokeStyle = style;
			c.lineWidth = width;
			c.beginPath();
			c.arc(0, 0, r * M, 0, Math.PI * 2);
			c.stroke();
		}
		c.strokeStyle = 'rgba(245, 240, 230, 0.5)';
		c.lineWidth = 3;
		for (let i = 0; i < 41; i++) {
			const a = (i / 41) * Math.PI * 2;
			c.beginPath();
			c.moveTo(Math.cos(a) * 2.5 * M, Math.sin(a) * 2.5 * M);
			c.lineTo(Math.cos(a) * 2.68 * M, Math.sin(a) * 2.68 * M);
			c.stroke();
		}
	});
	map.anisotropy = 8;
	return map;
}

/** A soft round stain: black for a shadow, white for a pool of light. */
const stain = (rgb: string, strength: number) =>
	texture(128, (c) => {
		const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
		fade.addColorStop(0, `rgba(${rgb}, ${strength})`);
		fade.addColorStop(0.55, `rgba(${rgb}, ${strength * 0.45})`);
		fade.addColorStop(1, `rgba(${rgb}, 0)`);
		c.fillStyle = fade;
		c.fillRect(0, 0, 128, 128);
	});

/** Everything that makes the room feel lit and lived in, and decides nothing: floor, reflections, shadows, lamps, dust, panelling. */
export function createAmbiance(set: ReturnType<typeof decor>, reduced: boolean, light: boolean) {
	const { root, shell } = set;
	set.floor.material = new THREE.MeshLambertMaterial({ map: floorMap(light ? 1024 : 2048) });

	// The polished floor: a mirror of the room, added faintly over the tiles so the neons run across them.
	// Added at a fifth of its strength, it never shows its pixels: a small texture is enough, and the room is drawn twice for it.
	const side = light ? 384 : 512;
	const mirror = new Reflector(new THREE.PlaneGeometry(12, 12), { textureWidth: side, textureHeight: side, clipBias: 0.003 });
	const polish = mirror.material as THREE.ShaderMaterial;
	polish.fragmentShader = 'uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; void main() { gl_FragColor = vec4(min(texture2DProj(tDiffuse, vUv).rgb, vec3(1.6)) * color, 1.0); }';
	polish.uniforms.color.value.setScalar(0.2);
	Object.assign(polish, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
	mirror.rotation.x = -Math.PI / 2;
	mirror.position.y = 0.012;
	mirror.renderOrder = 1;
	mirror.raycast = () => {};
	root.add(mirror);

	const flat = (material: THREE.Material, w: number, d: number, x: number, z: number) => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
		m.rotation.x = -Math.PI / 2;
		m.position.set(x, 0.02, z);
		m.renderOrder = 2;
		m.raycast = () => {};
		return m;
	};
	// Each table sits in its own shadow instead of floating on the tiles.
	const shadow = new THREE.MeshBasicMaterial({ map: stain('0, 0, 0', 0.75), transparent: true, depthWrite: false });
	// What never moves outside the shell: these shadows, then the panelling.
	const still = new THREE.Group();
	still.add(flat(shadow, 5.2, 5.2, 1.3, 1.3), flat(shadow, 3.2, 2.6, 2.4, -4.8), flat(shadow, 3, 8, -4.8, -1.5), flat(shadow, 2, 3.6, 5.3, 1.1), flat(shadow, 4.2, 3, -1.5, -4.9));

	// Seen from inside only: pools of light under the ceiling lamps, shafts and hanging lamps over the tables, dust in the air.
	const pool = stain('255, 255, 255', 1);
	const pooled = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, color: LAMP, opacity: 0.09, blending: THREE.AdditiveBlending });
	for (const x of [-3.6, 0, 3.6]) for (const z of [-3.6, 0, 3.6]) shell.add(flat(pooled, 4.2, 4.2, x, z));
	const fall = texture(64, (c) => {
		const fade = c.createLinearGradient(0, 0, 0, 64);
		fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
		fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
		c.fillStyle = fade;
		c.fillRect(0, 0, 64, 64);
	});
	// Unlit: a lamp shade right under a neon light would burn out and bloom.
	const shade = new THREE.MeshBasicMaterial({ color: 0x8a7440, side: THREE.DoubleSide });
	const beam = new THREE.MeshBasicMaterial({ map: fall, color: LAMP, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
	const lit = glow(LAMP, 1.2);
	for (const [x, z, spread] of [[1.3, 1.3, 1.9], [2.4, -4.3, 0.9], [-4.7, -3.3, 1.1], [-4.7, 0.3, 1.1], [-1.5, -4.8, 1.4]]) {
		const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, spread, 2.9, 40, 1, true), beam);
		shaft.position.set(x, 1.55, z);
		shaft.raycast = () => {};
		const hood = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 28, 1, true), shade);
		hood.position.set(x, 3.15, z);
		const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.26, 24), lit);
		bulb.rotation.x = Math.PI / 2;
		bulb.position.set(x, 3.01, z);
		const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), shade);
		cord.position.set(x, 3.65, z);
		shell.add(shaft, hood, bulb, cord);
	}
	const motes = new Float32Array(DUST * 3);
	const seeds = Array.from({ length: DUST }, () => [(Math.random() - 0.5) * 11, 0.4 + Math.random() * 3.2, (Math.random() - 0.5) * 11, Math.random() * 6.28]);
	const dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: PAPER, map: pool, size: 0.035, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
	dust.geometry.setAttribute('position', new THREE.BufferAttribute(motes, 3));
	dust.frustumCulled = false;
	dust.raycast = () => {};
	shell.add(dust);
	// A brass marker turns over each table: where to walk is read at a glance, without a word.
	const beacons = ([['roulette', 0.85], ['machine', 1.45], ['course', 0.9], ['blackjack', 0.75]] as const).map(([spot, above]) => {
		const [x, y, z] = SPOTS[spot].top;
		const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), glow(BRASS, 1.5));
		m.position.set(x, y + above, z);
		m.raycast = () => {};
		root.add(m);
		return { m, y: y + above };
	});

	// The museum's frames: the memories the Gardien keeps, and two that never left the museum.
	const murs = tableaux();
	shell.add(murs.g);

	let time = 0;
	function update(dt: number, seated: boolean) {
		time += reduced ? 0 : dt;
		beacons.forEach(({ m, y }, i) => {
			m.visible = !seated;
			m.position.y = y + Math.sin(time * 2 + i * 2) * 0.07;
			m.rotation.y = time * 1.2 + i;
		});
		gardien.g.position.y = 0.28 + Math.sin(time * 1.4) * 0.012;
		seeds.forEach(([x, y, z, phase], i) => {
			motes[i * 3] = x + Math.sin(time * 0.11 + phase) * 0.5;
			motes[i * 3 + 1] = y + Math.sin(time * 0.17 + phase * 2) * 0.3;
			motes[i * 3 + 2] = z + Math.cos(time * 0.13 + phase) * 0.5;
		});
		dust.geometry.attributes.position.needsUpdate = true;
	}

	// Panelling under a brass rail, a brass cove under the ceiling, and a frame round the door.
	const panel = matte(0x1a1512);
	const rail = matte(BRASS);
	const far = [inked(block(12, 0.9, 0.06, 0, 0.45, -5.97, panel)), block(12, 0.04, 0.09, 0, 0.92, -5.96, rail)];
	for (const [from, to] of [[-6, 2.7], [4.5, 6]]) far.push(inked(block(0.06, 0.9, to - from, -5.97, 0.45, (from + to) / 2, panel)), block(0.09, 0.04, to - from, -5.96, 0.92, (from + to) / 2, rail));
	for (const z of [2.74, 4.46]) far.push(block(0.1, 2.9, 0.1, -5.95, 1.45, z, rail));
	far.push(block(0.1, 0.1, 1.82, -5.95, 2.9, 3.6, rail));
	still.add(...far);
	souder(still);
	root.add(still);
	shell.add(inked(block(0.06, 0.9, 12, 5.97, 0.45, 0, panel)), block(0.09, 0.04, 12, 5.96, 0.92, 0, rail), inked(block(12, 0.9, 0.06, 0, 0.45, 5.97, panel)), block(12, 0.04, 0.09, 0, 0.92, 5.96, rail));
	const cove = glow(BRASS, 1.1);
	for (const [w, d, x, z] of [[12, 0.05, 0, -5.96], [12, 0.05, 0, 5.96], [0.05, 12, -5.96, 0], [0.05, 12, 5.96, 0]]) shell.add(block(w, 0.05, d, x, 3.9, z, cove));

	// The cashier's desk, shut for good: nothing is bought or cashed in this room.
	const desk = new THREE.Group();
	desk.position.set(5.6, 0, 1.1);
	desk.add(inked(block(0.6, 1.05, 2.4, 0, 0.525, 0)), block(0.72, 0.05, 2.5, -0.03, 1.08, 0, rail), block(0.08, 1.35, 2.4, 0.26, 1.78, 0, matte(0x0d0d0c)), inked(block(0.6, 0.32, 2.4, 0, 2.6, 0)));
	const bar = new THREE.CylinderGeometry(0.018, 0.018, 1.34, 6);
	const grille = new THREE.Group();
	for (let i = 0; i < 9; i++) {
		const m = new THREE.Mesh(bar, rail);
		m.position.set(-0.2, 1.77, -1.08 + i * 0.27);
		grille.add(m);
	}
	const board = (text: string, width: number, y: number) => {
		const b = sign(text, width);
		b.position.set(-0.31, y, 0);
		b.rotation.y = -Math.PI / 2;
		b.raycast = () => {};
		desk.add(b);
		return b;
	};
	board('LE GARDIEN', 2.1, 2.6);
	/** What the front of the desk says: the price of the duel to come. One sign per wording, made when first needed. */
	const prices = new Map<string, THREE.Mesh>();
	// The Gardien of the museum: the one who keeps the memories that were not paid for. It stands behind its counter, bars or not.
	const gardien = personne('gardien');
	gardien.g.position.set(0.02, 0.28, 0);
	gardien.g.rotation.y = -Math.PI / 2;
	gardien.g.scale.set(1.3, 1.3, 0.8);
	// A strip of lamp light inside the booth: someone is in, grille down or up.
	desk.add(block(0.04, 0.03, 1.6, 0.18, 2.4, 0, glow(LAMP, 1.4)));
	// Where the duel's cards lie: on the counter, the visitor's row toward the room.
	const counter = new THREE.Group();
	counter.position.set(-0.03, 1.11, 0);
	counter.rotation.y = -Math.PI / 2;
	desk.add(grille, gardien.g, counter);
	root.add(desk);
	// Nine bars drawn as one grille; the desk as one piece of furniture; the shell as a few sheets of wall, brass and light.
	souder(grille);
	souder(desk, [grille, gardien.g, counter]);
	souder(shell);
	/** The Gardien is always at its desk; the grille lifts when the visitor can pay what the front of the desk asks. */
	const guichet = (open: boolean, affiche: string) => {
		grille.visible = !open;
		if (!prices.has(affiche)) prices.set(affiche, board(affiche, 1.7, 0.62));
		for (const [text, b] of prices) b.visible = text === affiche;
	};

	update(0, false);
	let frugal = false;
	let vue: Vue = 'ensemble';
	const show = () => (mirror.visible = dust.visible = !frugal && vue !== 'ensemble');
	return {
		update,
		souvenirs: murs.show,
		desk,
		counter,
		guichet,
		gardien,
		/** From above there is no ceiling to mirror, and dust would hang in front of the whole room. */
		view(next: Vue) {
			vue = next;
			show();
		},
		/** A device short of breath keeps the game and gives up the mirror and the dust. */
		economy() {
			frugal = true;
			show();
		}
	};
}
