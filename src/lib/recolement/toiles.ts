import * as THREE from 'three';
import type { Decision } from '#lib/ledger.ts';
import type { Affiche } from '#lib/recolement.ts';

/** Everything written on the walls of the room. Each surface is drawn in a space 1000 units wide, whatever its size in pixels. */
const [INK, PAPER, SOFT, VERMILION, BRASS] = ['#141413', '#f5f0e6', '#b9b4a8', '#f0564a', '#c9a85a'];
const serif = (size: number) => `400 ${size}px "EB Garamond Variable", Garamond, "Times New Roman", serif`;
const mono = (size: number) => `500 ${size}px "IBM Plex Mono", ui-monospace, monospace`;
type Pinceau = (c: CanvasRenderingContext2D, high: number) => void;

/** A surface that carries text: drawn into a canvas with the page's own fonts, and again once they have loaded. */
export function toile(width: number, height: number, px: number, gain = 1) {
	const high = (1000 * height) / width;
	const canvas = Object.assign(document.createElement('canvas'), { width: px, height: Math.round((px * height) / width) });
	const map = new THREE.CanvasTexture(canvas);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: new THREE.Color(gain, gain, gain) }));
	let last: Pinceau = () => {};
	const paint = (draw: Pinceau = last) => {
		last = draw;
		const c = canvas.getContext('2d')!;
		c.setTransform(px / 1000, 0, 0, px / 1000, 0, 0);
		c.clearRect(0, 0, 1000, high);
		c.textAlign = 'left';
		c.textBaseline = 'alphabetic';
		draw(c, high);
		map.needsUpdate = true;
	};
	Promise.all([document.fonts.load(serif(40)), document.fonts.load(mono(40))]).then(() => paint());
	/** Where a point of the drawing is in the room. */
	const at = (x: number, y: number) => mesh.localToWorld(new THREE.Vector3((x / 1000 - 0.5) * width, (0.5 - y / high) * height, 0.03));
	return { mesh, paint, at };
}

/** Text that never runs past `max`: it is set smaller instead. */
function ecrire(c: CanvasRenderingContext2D, text: string, x: number, y: number, font: (size: number) => string, size: number, max: number) {
	c.font = font(size);
	const wide = c.measureText(text).width;
	if (wide > max) c.font = font((size * max) / wide);
	c.fillText(text, x, y);
}

function tampon(c: CanvasRenderingContext2D, text: string, colour: string, w: number, h: number, size: number) {
	c.strokeStyle = c.fillStyle = colour;
	c.lineWidth = h / 20;
	c.beginPath();
	c.roundRect(-w / 2, -h / 2, w, h, h / 10);
	c.stroke();
	c.lineWidth = h / 60;
	c.beginPath();
	c.roundRect(-w / 2 + h / 11, -h / 2 + h / 11, w - h / 5.5, h - h / 5.5, h / 16);
	c.stroke();
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	ecrire(c, text, 0, h / 30, (s) => mono(s).replace('500', '600'), size, w - h / 2.4);
}

/** The museum's figure, written large, and beside it the one word a visitor needs: can it be trusted. */
export const tableau =
	(a: Affiche, kicker: string): Pinceau =>
	(c, high) => {
		c.fillStyle = INK;
		c.fillRect(0, 0, 1000, high);
		c.strokeStyle = BRASS;
		c.lineWidth = 2;
		c.strokeRect(6, 6, 988, high - 12);
		c.fillStyle = SOFT;
		ecrire(c, kicker.toUpperCase(), 30, 42, mono, 16, 940);
		const n = a.chiffres.length;
		const column = 660 / n;
		const size = [150, 104, 80, 64][n - 1];
		a.chiffres.forEach((f, i) => {
			const x = 30 + i * column;
			c.fillStyle = SOFT;
			ecrire(c, f.label.toUpperCase(), x, n === 1 ? 236 : 96, mono, n === 1 ? 16 : 12.5, column - 16);
			c.fillStyle = f.ton === 'vermillon' ? VERMILION : f.ton === 'pale' ? SOFT : PAPER;
			ecrire(c, f.valeur, x, n === 1 ? 198 : 104 + size * 0.86, serif, size, column - 16);
			if (f.detail) {
				c.fillStyle = SOFT;
				ecrire(c, f.detail, x, 130 + size * 0.86, mono, 15, column - 16);
			}
		});
		c.save();
		c.translate(838, high / 2 - 4);
		c.rotate(-0.07);
		tampon(c, a.verdict, a.sur ? BRASS : VERMILION, 284, 104, 44);
		c.restore();
		c.textAlign = 'left';
		c.textBaseline = 'alphabetic';
		c.fillStyle = SOFT;
		ecrire(c, a.note, 30, high - 20, mono, 15, 940);
	};

/** Under each pile: how many jetons it holds, and the inventory number of its memory. `x` in units, `plus`: the row in excess stands on it. */
export const etiquettes =
	(piles: { x: number; count: number; inv: string; plus: string }[]): Pinceau =>
	(c) => {
		c.textAlign = 'center';
		for (const p of piles) {
			c.fillStyle = PAPER;
			ecrire(c, String(p.count), p.x, 23, mono, 19, 80);
			if (p.plus) {
				c.fillStyle = VERMILION;
				ecrire(c, p.plus, p.x + 44, 23, mono, 13, 60);
			}
			c.fillStyle = SOFT;
			ecrire(c, p.inv, p.x, 41, mono, 10.5, 100);
		}
	};

export type Fiche = { n: number; cas: string; decision: Decision; sceau: string; suivie: boolean | null };
const SHOWN = 10;
/** Where the card of a decision hangs, among the last ten: five to a row. */
export const accroche = (i: number): [number, number] => [116 + (i % 5) * 192, i < 5 ? 178 : 386];

/**
 * The journal as an investigator's wall: one card per decision, and a thread from each to the next, as each seal is computed from the one before.
 * `broken`: the first decision whose seal no longer holds (the thread stops there), -1 when none, nothing while they are being checked.
 */
export const mur =
	(fiches: Fiche[], total: number, broken: number | null): Pinceau =>
	(c, high) => {
		c.fillStyle = '#1b1a18';
		c.fillRect(0, 0, 1000, high);
		c.strokeStyle = BRASS;
		c.lineWidth = 3;
		c.strokeRect(5, 5, 990, high - 10);
		c.fillStyle = PAPER;
		ecrire(c, 'JOURNAL DES DÉCISIONS', 28, 44, mono, 17, 480);
		c.textAlign = 'right';
		c.fillStyle = broken === null ? SOFT : broken < 0 ? BRASS : VERMILION;
		ecrire(c, broken === null ? 'VÉRIFICATION DES SCEAUX…' : broken < 0 ? `INTACT · ${total} DÉCISION${total > 1 ? 'S' : ''}` : `ALTÉRÉ · DÉCISION N° ${broken + 1}`, 972, 44, mono, 17, 440);
		const shown = fiches.slice(-SHOWN);
		if (!shown.length) {
			c.textAlign = 'center';
			c.fillStyle = SOFT;
			ecrire(c, "Aucune décision pour l'instant : la vôtre sera la première.", 500, high / 2 + 10, serif, 30, 900);
			return;
		}
		shown.forEach((f, i) => {
			const cut = broken !== null && broken >= 0 && f.n - 1 >= broken;
			c.save();
			c.translate(...accroche(i));
			c.rotate((((f.n * 37) % 9) - 4) * 0.012);
			c.fillStyle = PAPER;
			c.fillRect(-76, -90, 152, 180);
			if (cut) {
				c.strokeStyle = '#c9332b';
				c.lineWidth = 4;
				c.strokeRect(-76, -90, 152, 180);
			}
			c.textAlign = 'left';
			c.textBaseline = 'alphabetic';
			c.fillStyle = INK;
			ecrire(c, `N° ${f.n}`, -62, -52, mono, 17, 124);
			c.fillStyle = '#5c574d';
			ecrire(c, f.cas.toUpperCase(), -62, -34, mono, 10.5, 124);
			ecrire(c, `sceau ${f.sceau}`, -62, 62, mono, 10.5, 124);
			if (f.suivie !== null) ecrire(c, f.suivie ? 'IA suivie' : 'IA contredite', -62, 77, mono, 10.5, 124);
			c.translate(0, 10);
			c.rotate(-0.1);
			tampon(c, cut ? 'SCEAU BRISÉ' : f.decision === 'acceptee' ? 'CORRIGÉ' : 'À VÉRIFIER', f.decision === 'acceptee' && !cut ? '#7d6223' : '#c9332b', 128, 44, 17);
			c.restore();
		});
		// The thread runs from pin to pin, in the order the decisions were taken, and hangs a little between two pins.
		const pin = (i: number): [number, number] => [accroche(i)[0], accroche(i)[1] - 80];
		c.strokeStyle = VERMILION;
		c.lineWidth = 2.5;
		c.beginPath();
		shown.forEach((f, i) => {
			const [x, y] = pin(i);
			const whole = i > 0 && !(broken !== null && broken >= 0 && f.n - 1 === broken);
			if (!whole) return c.moveTo(x, y);
			const [px, py] = pin(i - 1);
			c.quadraticCurveTo((px + x) / 2, Math.max(py, y) + 22, x, y);
		});
		c.stroke();
		c.fillStyle = '#c9332b';
		shown.forEach((_, i) => {
			c.beginPath();
			c.arc(...pin(i), 6, 0, Math.PI * 2);
			c.fill();
		});
	};

/** The rule of the calculation and the control, on a plate over the ledger. */
export const plaque: Pinceau = (c, high) => {
	c.fillStyle = INK;
	c.fillRect(0, 0, 1000, high);
	c.strokeStyle = BRASS;
	c.lineWidth = 3;
	c.strokeRect(6, 6, 988, high - 12);
	[
		['LE CALCUL', 'part = jetons du souvenir ÷ jetons posés'],
		['CONTRÔLE 1', "un billet ne pose chaque jeton qu'une fois"],
		['CONTRÔLE 2', 'le compteur dit ce que disent les lignes']
	].forEach(([titre, regle], i) => {
		c.fillStyle = SOFT;
		ecrire(c, titre, 40, 48 + i * 102, mono, 19, 900);
		c.fillStyle = PAPER;
		ecrire(c, regle, 40, 92 + i * 102, serif, 44, 920);
	});
};
