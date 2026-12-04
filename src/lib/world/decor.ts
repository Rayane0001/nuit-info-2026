import * as THREE from 'three';
import { STAMPS } from '#lib/passport.svelte.ts';
import { CORRIDOR_END, CORRIDOR_Z, DOORS, HALL_X, HALL_Z } from './plan.ts';
import { createOrnements, marble } from './ornements.ts';
import { drawSign } from './textures.ts';

export const INK = 0x141413, PAPER = 0xf5f0e6, VERMILION = 0xc9332b, BRASS = 0xa6894a;
const WALL_H = 5.4, CORR_H = 3.4;

/** Shadows are engraved, not greyed: diagonal ink strokes, fixed in the world so they never swim, wherever the sun does not reach. */
export function engrave<T extends THREE.Material>(m: T): T {
	m.onBeforeCompile = (sh) => {
		sh.vertexShader = 'varying vec3 vHatch;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvHatch = (modelMatrix * vec4(transformed, 1.0)).xyz;');
		sh.fragmentShader = 'varying vec3 vHatch;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
			float lit = dot(outgoingLight, vec3(0.3, 0.59, 0.11)) / max(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), 0.04);
			float t = (vHatch.x + vHatch.y + vHatch.z) * 12.0, e = 0.5 - abs(fract(t) - 0.5);
			float stroke = 1.0 - smoothstep(0.07, 0.07 + fwidth(t) * 1.5, e);
			float dense = 1.0 - smoothstep(0.25, 0.5, fwidth(t));
			gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.078), stroke * dense * smoothstep(0.78, 0.55, lit) * 0.5);`);
	};
	return m;
}
const mats = new Map<number, THREE.MeshLambertMaterial>();
export const matte = (hex: number) => mats.get(hex) ?? mats.set(hex, engrave(new THREE.MeshLambertMaterial({ color: hex }))).get(hex)!;
const edge = new THREE.LineBasicMaterial({ color: INK });
let seed = 7;
const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
/** Ink lines drawn by hand: each stroke overshoots its corner a little and wavers, fixed once so they never flicker. */
function strokes(geo: THREE.BufferGeometry) {
	const e = new THREE.EdgesGeometry(geo, 30), p = e.attributes.position.array as Float32Array;
	for (let i = 0; i < p.length; i += 6) {
		const len = Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]), f = Math.min(0.04, 0.06 / (len || 1));
		for (let k = 0; k < 3; k++) {
			const o = (p[i + 3 + k] - p[i + k]) * f;
			p[i + k] -= o - jitter();
			p[i + 3 + k] += o + jitter();
		}
	}
	return e;
}
/** The museum is drawn, not modelled: every volume carries an ink line on its edges. */
export function inked<T extends THREE.Mesh>(mesh: T): T {
	const lines = new THREE.LineSegments(strokes(mesh.geometry), edge);
	lines.raycast = () => {};
	mesh.add(lines);
	return mesh;
}
export function block(w: number, h: number, d: number, x: number, y: number, z: number, hex = PAPER) {
	const m = inked(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matte(hex)));
	m.position.set(x, y, z);
	return m;
}

/** A sign drawn once, redrawn when the page fonts arrive. */
export function sign(kicker: string, title: string, width: number, accent = false) {
	const cv = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 });
	const tex = new THREE.CanvasTexture(cv);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	const draw = () => (drawSign(cv, kicker, title, accent), (tex.needsUpdate = true));
	draw();
	document.fonts?.ready.then(draw);
	return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map: tex }));
}

const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T => (o.position.set(x, y, z), (o.rotation.y = ry), o);

/** The hall, its three side doors, the line of 3 December 2026 and the corridor to 2046. Returns the rope that bars the line until the inventory is done. */
export function createDecor() {
	const root = new THREE.Group();
	const floorLen = CORRIDOR_END + HALL_X;
	// The floor runs on south under the camera, so the picture never shows the void below the hall.
	const floor = marble(floorLen, HALL_Z * 4);
	floor.position.set((CORRIDOR_END - HALL_X) / 2, 0, HALL_Z);
	floor.name = 'floor';
	root.add(floor, createOrnements());

	// North wall carries the timeline; west wall the three doors; the east wall opens onto the corridor. No south wall: the camera stands there.
	root.add(
		block(HALL_X * 2 + 0.4, WALL_H, 0.2, 0, WALL_H / 2, -HALL_Z - 0.1),
		block(0.2, WALL_H, HALL_Z * 2, -HALL_X - 0.1, WALL_H / 2, 0),
		block(0.2, WALL_H, HALL_Z - CORRIDOR_Z, HALL_X + 0.1, WALL_H / 2, -(HALL_Z + CORRIDOR_Z) / 2),
		block(0.2, WALL_H, HALL_Z - CORRIDOR_Z, HALL_X + 0.1, WALL_H / 2, (HALL_Z + CORRIDOR_Z) / 2),
		// Skirting in ink, so the walls sit on the floor.
		block(HALL_X * 2, 0.18, 0.04, 0, 0.09, -HALL_Z + 0.02, INK)
	);
	root.add(at(sign("Nuit de l'Info · 20ᵉ édition · 2006 — 2046", 'Inventaire avant oubli', 4.8), 0, 4.15, -HALL_Z + 0.01));

	const doorSlab = new THREE.MeshLambertMaterial({ color: 0x2a2723 });
	for (const d of DOORS) {
		const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), doorSlab);
		door.userData = { kind: 'door', id: d.id };
		root.add(at(door, -HALL_X + 0.01, 1.3, d.z, Math.PI / 2));
		for (const dz of [-0.8, 0.8]) root.add(block(0.12, 2.75, 0.12, -HALL_X + 0.05, 1.375, d.z + dz, BRASS));
		root.add(block(0.12, 0.12, 1.72, -HALL_X + 0.05, 2.75, d.z, BRASS));
		root.add(at(sign('Porte', STAMPS[d.id], 2.2), -HALL_X + 0.02, 3.35, d.z, Math.PI / 2));
		const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), matte(VERMILION));
		mat.rotation.x = -Math.PI / 2;
		root.add(at(mat, -HALL_X + 0.7, 0.01, d.z));
	}

	// The line of 3 December 2026, and over the doorway the year it leads to.
	const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, CORRIDOR_Z * 2), matte(VERMILION));
	line.rotation.x = -Math.PI / 2;
	root.add(at(line, HALL_X + 0.05, 0.012, 0));
	// Laid on the floor before the line, so it never stands between the camera and the corridor.
	const here = sign('Vous êtes ici · 3 décembre 2026', 'Passez la ligne : 2026 — 2046', 3.2, true);
	here.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
	here.position.set(HALL_X - 1.1, 0.014, 0);
	here.raycast = () => {};
	root.add(here);
	const rope = new THREE.Group();
	for (const z of [-CORRIDOR_Z + 0.3, CORRIDOR_Z - 0.3]) rope.add(block(0.12, 1, 0.12, HALL_X - 0.3, 0.5, z, BRASS));
	const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, CORRIDOR_Z * 2 - 0.6, 8), matte(VERMILION));
	cord.rotation.x = Math.PI / 2;
	rope.add(at(cord, HALL_X - 0.3, 0.88, 0));
	root.add(rope);

	// The corridor to 2046: a little greyer, fading into the dark at its end.
	const len = CORRIDOR_END - HALL_X, cx = HALL_X + len / 2;
	root.add(
		block(len, CORR_H, 0.2, cx, CORR_H / 2, -CORRIDOR_Z - 0.1, 0xd9d1c1),
		block(len, CORR_H, 0.2, cx, CORR_H / 2, CORRIDOR_Z + 0.1, 0xd9d1c1),
		block(0.2, CORR_H, CORRIDOR_Z * 2 + 0.4, CORRIDOR_END + 0.1, CORR_H / 2, 0, 0x2a2723)
	);
	root.add(at(sign('Exposition éphémère', '2046', 2.4, true), CORRIDOR_END - 0.01, 2.6, 0, -Math.PI / 2));

	root.add(new THREE.HemisphereLight(0xfff8ec, 0x8c8172, 2.4));
	const sun = new THREE.DirectionalLight(0xffe9c8, 1.6);
	sun.position.set(-6, 14, 9);
	sun.target.position.set(9, 0, 0);
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 14, bottom: -14, near: 1, far: 50 });
	sun.shadow.bias = -0.0005;
	root.add(sun, sun.target);
	return { root, rope };
}
