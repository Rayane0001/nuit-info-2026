import * as THREE from 'three';
import { BRASS, LAMP, block, glow, inked, matte } from './matiere.ts';

/** What a frame says about a memory of the museum; `prix` when the Gardien keeps it. */
export type Cartel = { inv: string; year: number; title: string; prix?: number };

const [W, H] = [480, 640];
// The rotonde's own inks, so a frame of this room reads as one of the museum's.
const [INK, SOFT, PAPER, VERMILION, RULE] = ['#141413', '#4a4843', '#f5f0e6', '#c9332b', '#a6894a'];
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SERIF = '"EB Garamond Variable", Garamond, Georgia, serif';
/** x, z and the way each frame faces: three by the Gardien's desk for the memories it keeps, two on the wall opposite the tables for memories still in the museum. */
const HOOKS = [[5.97, -3.4, -Math.PI / 2], [5.97, -1.2, -Math.PI / 2], [5.97, 3.4, -Math.PI / 2], [-3.5, 5.97, Math.PI], [3.5, 5.97, Math.PI]];
type Etat = 'rachete' | 'enjeu' | 'ensuite' | 'musee';
/** How brightly each label is lit: bought back, it is the brightest thing on its wall. */
const ECLAT: Record<Etat, number> = { rachete: 1.15, enjeu: 0.95, ensuite: 0.55, musee: 0.7 };

function draw(canvas: HTMLCanvasElement, cartel: Cartel, etat: Etat) {
	const c = canvas.getContext('2d')!;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = PAPER;
	c.fillRect(0, 0, W, H);
	c.strokeStyle = INK;
	c.lineWidth = 4;
	c.strokeRect(16, 16, W - 32, H - 32);
	c.fillStyle = INK;
	c.fillRect(16, 16, W - 32, 12);
	c.textAlign = 'left';
	c.fillStyle = SOFT;
	c.font = `500 22px ${MONO}`;
	c.fillText(cartel.inv, 38, 72);
	c.fillStyle = RULE;
	c.fillRect(38, 88, W - 76, 3);
	c.fillStyle = INK;
	c.font = `700 112px ${MONO}`;
	c.fillText(String(cartel.year), 32, 200);
	c.font = `400 40px ${SERIF}`;
	let [line, y] = ['', 262];
	for (const word of cartel.title.split(' ')) {
		if (line && c.measureText(`${line} ${word}`).width > W - 76) {
			c.fillText(line, 38, y);
			[line, y] = ['', y + 44];
		}
		line = line ? `${line} ${word}` : word;
	}
	c.fillText(line, 38, y);
	c.fillStyle = RULE;
	c.fillRect(38, H - 116, W - 76, 3);
	c.textAlign = 'center';
	if (etat === 'rachete') {
		// The museum's stamp, slightly askew, as on an inventory sheet.
		c.translate(W / 2, H - 66);
		c.rotate(-0.06);
		c.strokeStyle = c.fillStyle = VERMILION;
		c.lineWidth = 4;
		c.strokeRect(-128, -30, 256, 60);
		c.font = `700 34px ${MONO}`;
		c.fillText('RACHETÉ', 0, 12);
		return;
	}
	c.fillStyle = etat === 'enjeu' ? VERMILION : SOFT;
	c.font = `600 24px ${MONO}`;
	c.fillText(etat === 'musee' ? 'CONSERVÉ AU MUSÉE' : `${etat === 'enjeu' ? 'CHEZ LE GARDIEN' : 'ENSUITE'} · ${cartel.prix} JETONS`, W / 2, H - 58);
}

/** The room's five frames, hung like the museum's: a paper label under an ink border, a brass rule, the year in large figures, a picture lamp above. */
export function tableaux() {
	const g = new THREE.Group();
	const brass = matte(BRASS);
	const lamp = glow(LAMP, 1.3);
	const frames = HOOKS.map(([x, z, facing]) => {
		const frame = new THREE.Group();
		frame.position.set(x, 1.8, z);
		frame.rotation.y = facing;
		const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
		const map = new THREE.CanvasTexture(canvas);
		map.colorSpace = THREE.SRGBColorSpace;
		map.anisotropy = 4;
		const label = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.07), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
		label.position.z = 0.032;
		frame.add(inked(block(0.9, 1.2, 0.05, 0, 0, 0, matte(0x1f1d1b))), label, block(0.4, 0.09, 0.03, 0, -0.78, 0, brass));
		// A brass moulding round the label, and the lamp that lights it.
		for (const [w, h, bx, by] of [[0.86, 0.02, 0, 0.555], [0.86, 0.02, 0, -0.555], [0.02, 1.13, 0.42, 0], [0.02, 1.13, -0.42, 0]]) frame.add(block(w, h, 0.02, bx, by, 0.03, brass));
		frame.add(block(0.5, 0.035, 0.035, 0, 0.7, 0.13, brass), block(0.03, 0.03, 0.13, 0, 0.7, 0.065, brass), block(0.44, 0.012, 0.028, 0, 0.678, 0.13, lamp));
		frame.traverse((o) => (o.raycast = () => {}));
		g.add(frame);
		return { canvas, map, material: label.material };
	});

	let shown: { cartels: Cartel[]; gagnes: number } | null = null;
	const paint = () => {
		if (!shown) return;
		const { cartels, gagnes } = shown;
		frames.forEach(({ canvas, map, material }, i) => {
			const cartel = cartels[i];
			const etat: Etat = cartel.prix === undefined ? 'musee' : i < gagnes ? 'rachete' : i === gagnes ? 'enjeu' : 'ensuite';
			draw(canvas, cartel, etat);
			map.needsUpdate = true;
			material.color.setScalar(ECLAT[etat]);
		});
	};
	// The page's own fonts, no file fetched by the 3D engine: drawn again once they have arrived.
	Promise.all([document.fonts.load(`700 112px ${MONO}`), document.fonts.load(`400 40px ${SERIF}`)]).then(paint);

	return {
		g,
		/** One label per frame; the first `gagnes` of those the Gardien keeps are bought back. */
		show(cartels: Cartel[], gagnes: number) {
			if (cartels.length !== frames.length) throw new Error(`${frames.length} cadres, ${cartels.length} cartels`);
			shown = { cartels, gagnes };
			paint();
		}
	};
}
