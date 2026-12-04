import * as THREE from 'three';
import { ENSEIGNES, rang, type Carte } from './blackjack.ts';

const [W, H] = [0.2, 0.28];
const ROW = 12;

function texture(draw: (c: CanvasRenderingContext2D) => void) {
	const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 224 });
	const c = canvas.getContext('2d')!;
	c.beginPath();
	c.roundRect(2, 2, 156, 220, 14);
	c.clip();
	draw(c);
	const map = new THREE.CanvasTexture(canvas);
	map.colorSpace = THREE.SRGBColorSpace;
	return map;
}

let back: THREE.Texture | undefined;
/** The back every card shares, in the hands and on top of the deck: baize red under a brass lattice. */
export const dos = () =>
	(back ??= texture((c) => {
		c.fillStyle = '#6a211b';
		c.fillRect(0, 0, 160, 224);
		c.strokeStyle = '#c9a85a';
		c.lineWidth = 3;
		for (let i = -224; i < 224; i += 22) {
			c.beginPath();
			c.moveTo(i, 0);
			c.lineTo(i + 224, 224);
			c.moveTo(i + 224, 0);
			c.lineTo(i, 224);
			c.stroke();
		}
		c.lineWidth = 10;
		c.strokeRect(5, 5, 150, 214);
	}));

/** Playing cards lying on a table: the visitor's row in front, the bank's behind, each new card sliding in from the deck. */
export function createCartes(reduced: boolean) {
	const g = new THREE.Group();
	const faces = new Map<string, THREE.Texture>();
	const back = dos();
	const face = (card: Carte) => {
		const key = `${card.rang}-${card.enseigne}`;
		if (!faces.has(key))
			faces.set(
				key,
				texture((c) => {
					c.fillStyle = '#f5f0e6';
					c.fillRect(0, 0, 160, 224);
					// Hearts and diamonds in red, spades and clubs in ink, and each suit keeps its own shape.
					c.fillStyle = card.enseigne === 1 || card.enseigne === 2 ? '#c9332b' : '#141413';
					c.textAlign = 'center';
					c.textBaseline = 'middle';
					c.font = '700 64px Georgia, "Times New Roman", serif';
					c.fillText(rang(card), 46, 46);
					c.font = '400 54px Georgia, "Times New Roman", serif';
					c.fillText(ENSEIGNES[card.enseigne], 118, 46);
					c.font = '400 120px Georgia, "Times New Roman", serif';
					c.fillText(ENSEIGNES[card.enseigne], 80, 146);
				})
			);
		return faces.get(key)!;
	};

	const geometry = new THREE.PlaneGeometry(W, H);
	// The top of the deck, on the blackjack table.
	const shoe = new THREE.Vector3(0.8, 0.1, -0.26);
	const cards = Array.from({ length: ROW * 2 }, () => {
		const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: back }));
		mesh.rotation.x = -Math.PI / 2;
		mesh.visible = false;
		mesh.raycast = () => {};
		g.add(mesh);
		return { mesh, to: new THREE.Vector3(), shown: '' };
	});

	/** `cachee`: the bank's second card stays face down until the visitor has played. */
	function show(joueur: Carte[], banque: Carte[], cachee: boolean) {
		[joueur, banque].forEach((hand, row) => {
			for (let i = 0; i < ROW; i++) {
				const slot = cards[row * ROW + i];
				const card = hand[i];
				slot.mesh.visible = !!card;
				if (!card) {
					slot.shown = '';
					continue;
				}
				const down = row === 1 && i === 1 && cachee;
				const key = down ? 'dos' : `${card.rang}-${card.enseigne}`;
				// Cards overlap a little once a hand grows, so that a long hand stays on the table.
				const gap = Math.min(W + 0.03, 1 / Math.max(1, hand.length));
				slot.to.set((i - (hand.length - 1) / 2) * gap, 0.002 * (i + 1), row ? -0.2 : 0.16);
				if (!slot.shown) slot.mesh.position.copy(reduced ? slot.to : shoe);
				if (slot.shown !== key) (slot.mesh.material as THREE.MeshBasicMaterial).map = down ? back : face(card);
				slot.shown = key;
			}
		});
	}

	function update(dt: number) {
		const k = reduced ? 1 : 1 - Math.exp(-dt * 12);
		for (const { mesh, to } of cards) if (mesh.visible) mesh.position.lerp(to, k);
	}

	return {
		g,
		show,
		update,
		/** The table the cards are dealt on, and how large they lie there. */
		place(on: THREE.Object3D, scale: number) {
			on.add(g);
			g.scale.setScalar(scale);
		}
	};
}
