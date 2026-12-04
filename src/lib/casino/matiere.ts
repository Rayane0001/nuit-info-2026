import * as THREE from 'three';

/** « Nuit d'encre » : the corridor's palette inverted. Neon is a lighter vermilion so it holds 4.5:1 on ink. */
export const PAPER = 0xf5f0e6;
export const NEON = 0xf0564a;
export const BRASS = 0xc9a85a;
/** Lamp light: paper warmed toward brass. The room is lit by it; vermilion stays the one accent, on signs and on what can be played. */
export const LAMP = 0xffd9a6;
/** Baize, in the only hue the museum allows itself: vermilion taken down to a wine red. */
export const FELT = 0x6a211b;
export const WALL = 0x241e1a;
export const FLOOR = 0x2b2926;
export const BLOCK = 0x1b1a18;

const mattes = new Map<number, THREE.MeshLambertMaterial>();
/** One material per colour: the whole room is drawn with a dozen of them. */
export const matte = (hex: number) => mattes.get(hex) ?? mattes.set(hex, new THREE.MeshLambertMaterial({ color: hex })).get(hex)!;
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
