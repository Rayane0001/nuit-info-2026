import * as THREE from 'three';
import { CORRIDOR_END, CORRIDOR_Z, DOORS, HALL_X, HALL_Z } from './plan.ts';
import { coffers, createOrnements, marble, wall } from './ornements.ts';
import { drawDoor, drawSign } from './textures.ts';

export const INK = 0x141413, PAPER = 0xf5f0e6, VERMILION = 0xc9332b, BRASS = 0xa6894a;
/** Brass as it shines under the hall's lights: the arrows to the other rooms must read on the marble. */
export const GOLD = 0xf2b632;
// Taller than the camera can see over: the picture never shows the void above the walls.
export const WALL_H = 8.5;

/** Gilt that gleams: lit by a drawn ball of gold instead of the lamps, so every brass piece catches a highlight as the view turns. */
function gilt() {
	const cv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = cv.getContext('2d')!;
	const ball = g.createRadialGradient(46, 40, 2, 64, 64, 66);
	for (const [stop, colour] of [[0, '#fff7d6'], [0.22, '#f0cf73'], [0.55, '#c0912f'], [0.85, '#7a551a'], [1, '#4a3210']] as const) ball.addColorStop(stop, colour);
	g.fillStyle = ball;
	g.fillRect(0, 0, 128, 128);
	return new THREE.MeshMatcapMaterial({ matcap: Object.assign(new THREE.CanvasTexture(cv), { colorSpace: THREE.SRGBColorSpace }) });
}
const mats = new Map<number, THREE.Material>();
export const matte = (hex: number) => mats.get(hex) ?? mats.set(hex, hex === BRASS ? gilt() : new THREE.MeshLambertMaterial({ color: hex })).get(hex)!;
const edge = new THREE.LineBasicMaterial({ color: INK });
/** The museum is drawn, not modelled: every volume carries a clean ink line on its edges. */
export function inked<T extends THREE.Mesh>(mesh: T): T {
	const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), edge);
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

/** A sign painted on the marble, read from the south where the camera stands. */
function floorSign(kicker: string, title: string, width: number, x: number, z: number, accent = false) {
	const m = sign(kicker, title, width, accent);
	m.rotation.x = -Math.PI / 2;
	m.position.set(x, 0.014, z);
	m.raycast = () => {};
	return m;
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
		// The hall is a red room hung with gilt, the past in its riches. The timeline wall stays plain behind its frames; the others carry moulded panels.
		wall(HALL_X * 2 + 0.4, WALL_H, 0.2, 0, WALL_H / 2, -HALL_Z - 0.1, false, true),
		// The side walls run on south past the camera, like the floor: it never sees outside the building.
		wall(0.2, WALL_H, HALL_Z * 4, -HALL_X - 0.1, WALL_H / 2, HALL_Z, true, true),
		wall(0.2, WALL_H, HALL_Z - CORRIDOR_Z, HALL_X + 0.1, WALL_H / 2, -(HALL_Z + CORRIDOR_Z) / 2, true, true),
		wall(0.2, WALL_H, HALL_Z * 3 - CORRIDOR_Z, HALL_X + 0.1, WALL_H / 2, (HALL_Z * 3 + CORRIDOR_Z) / 2, true, true),
		// A south wall far behind the entrance and a ceiling: the visitor may turn the view any way and never see outside.
		wall(HALL_X * 2 + 0.4, WALL_H, 0.2, 0, WALL_H / 2, HALL_Z * 3 + 0.1, true, true),
		// Skirting in ink, so the walls sit on the floor.
		block(HALL_X * 2, 0.18, 0.04, 0, 0.09, -HALL_Z + 0.02, INK)
	);
	root.add(at(sign("Nuit de l'Info · 20ᵉ édition · 2006 — 2046", 'Inventaire avant oubli', 4.8), 0, 4.15, -HALL_Z + 0.01));
	root.add(at(sign('Musée des réussites de l\'Humanité', '2006 — 2046', 7), 0, 3.6, HALL_Z * 3 - 0.01, Math.PI));
	root.add(at(coffers(floorLen, HALL_Z * 4), (CORRIDOR_END - HALL_X) / 2, WALL_H, HALL_Z));

	const leaves = Object.assign(document.createElement('canvas'), { width: 256, height: 448 });
	drawDoor(leaves);
	const doorSlab = new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(leaves), { colorSpace: THREE.SRGBColorSpace }) });
	for (const d of DOORS) {
		const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), doorSlab);
		door.userData = { kind: 'door', id: d.id };
		root.add(at(door, -HALL_X + 0.01, 1.3, d.z, Math.PI / 2));
		for (const dz of [-0.8, 0.8]) root.add(block(0.12, 2.75, 0.12, -HALL_X + 0.05, 1.375, d.z + dz, BRASS));
		root.add(block(0.12, 0.12, 1.72, -HALL_X + 0.05, 2.75, d.z, BRASS));
		// Four doors 2 m apart: the sign must stay narrower than the gap between door centres.
		root.add(at(sign(d.what, d.title, 1.9), -HALL_X + 0.02, 3.4, d.z, Math.PI / 2));
		// Short enough to stop before the brass plaques set in the floor.
		const mat = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.5), matte(VERMILION));
		mat.rotation.x = -Math.PI / 2;
		root.add(at(mat, -HALL_X + 0.5, 0.01, d.z));
	}

	// The line of 3 December 2026, and over the doorway the year it leads to.
	const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, CORRIDOR_Z * 2), matte(VERMILION));
	line.rotation.x = -Math.PI / 2;
	root.add(at(line, HALL_X + 0.05, 0.012, 0));
	// Floor wayfinding on both sides of the hall: the three side doors to the west, the 2046 corridor portal to the east.
	root.add(floorSign('← 3 portes · Autres salles', '← Casino · Enquête · Boutique', 3.4, -4.4, 2.4, false));
	root.add(floorSign('Vous êtes ici · 3 décembre 2026', 'Couloir vers 2046 →', 3.2, HALL_X - 3.6, 0, true));
	const rope = new THREE.Group();
	for (const z of [-CORRIDOR_Z + 0.3, CORRIDOR_Z - 0.3]) rope.add(block(0.12, 1, 0.12, HALL_X - 0.3, 0.5, z, BRASS));
	const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, CORRIDOR_Z * 2 - 0.6, 8), matte(VERMILION));
	cord.rotation.x = Math.PI / 2;
	rope.add(at(cord, HALL_X - 0.3, 0.88, 0));
	root.add(rope);

	// The corridor to 2046: the same walls as the hall, closing on a dark end wall.
	// They start behind the hall's east wall: two walls in the same place flicker where they overlap.
	const len = CORRIDOR_END - HALL_X - 0.2, cx = HALL_X + 0.2 + len / 2;
	root.add(
		wall(len, WALL_H, 0.2, cx, WALL_H / 2, -CORRIDOR_Z - 0.1),
		wall(len, WALL_H, 0.2, cx, WALL_H / 2, CORRIDOR_Z + 0.1),
		block(0.2, WALL_H, CORRIDOR_Z * 2 + 0.4, CORRIDOR_END + 0.1, WALL_H / 2, 0, 0x2a2723)
	);
	root.add(at(sign('Exposition éphémère', '2046', 3.2, true), CORRIDOR_END - 0.01, 2.9, 0, -Math.PI / 2));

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
