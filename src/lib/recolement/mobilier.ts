import * as THREE from 'three';
import { dos } from '#lib/casino/cartes.ts';
import { BLOCK, BRASS, FELT, LAMP, NEON, PAPER, block, glow, inked, matte, sign } from '#lib/casino/matiere.ts';
import { personne } from '#lib/casino/personnages.ts';
import type { Decision } from '#lib/ledger.ts';
import type { Affiche } from '#lib/recolement.ts';
import { CAS, type Cas } from '#lib/recoleur.ts';
import { JOURNAL_Z, LUTRIN, TABLES, TABLE_Z } from './plan.ts';
import { accroche, etiquettes, mur as peindreMur, plaque, tableau, toile, type Fiche } from './toiles.ts';

export type Pile = { count: number; ia: number; inv: string };
/**
 * What became of the row in cause. In excess: posed on its pile, put away in the Récoleur's dish once corrected, or left on its pile to be checked.
 * Missing: lifted off its pile, put back once corrected, or left hanging to be checked.
 */
export type Sort = 'pose' | 'corrige' | 'averifier';
const ENSEIGNES: Record<Cas, string> = { doublon: 'EN DOUBLE', conflit: 'INCOHÉRENTE', manquant: 'MANQUANTE' };

const RADIUS = 0.3;
/** A pile is drawn with at most this many slices; its height stays exact, each slice then stands for several jetons. */
const SLICES = 160;
const SHELF = { y: 0.8, z: -5.5, tall: 1 };
/** On a table, from its middle: the dish where a removed row is kept, and the deck. */
const DISH = new THREE.Vector3(-0.88, 0.96, -0.22);
const DECK = new THREE.Vector3(0.98, 0.98, -0.25);
const HAND = 8;
/** How high a missing row hangs over the pile it left. */
const LIFT = 0.3;
const ease = (k: number) => 1 - Math.pow(1 - k, 3);

/**
 * What the Récolement room is furnished with. North: the figure on its board, over one pile of jetons per memory, as tall as its count.
 * In front: three baize tables, one per kind of anomaly. The Récoleur goes to the one in play with his deck, his two stamps
 * and the dish where a removed row is kept (nothing is destroyed here).
 * West: the journal. East: the ledger on its lectern, under the rule. `shell`: the two walls the overview looks through.
 */
export function createMobilier(reduced: boolean, light: boolean, shell: THREE.Object3D, onson: (kind: 'jeton' | 'arret') => void) {
	const g = new THREE.Group();
	const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, turn = 0, on: THREE.Object3D = g) => {
		o.position.set(x, y, z);
		o.rotation.y = turn;
		on.add(o);
		return o;
	};

	// North wall: the result.
	const board = toile(6.4, 1.9, light ? 1024 : 2048, 1.1);
	put(board.mesh, 0, 2.85, -5.93);
	put(inked(block(7, SHELF.y, 0.7, 0, 0, 0)), 0, SHELF.y / 2, SHELF.z);
	const labels = toile(7, 0.34, light ? 1024 : 2048);
	put(labels.mesh, 0, 0.5, SHELF.z + 0.355);
	g.add(block(7, 0.03, 0.72, 0, SHELF.y + 0.015, SHELF.z, matte(BRASS)));
	const chip = new THREE.CylinderGeometry(RADIUS, RADIUS, 1, 24);
	let stacks: THREE.InstancedMesh | null = null;
	// Wider than the pile and lit from inside, so one jeton among two hundred still shows; its thickness stays that of a jeton.
	const twin = put(new THREE.Mesh(new THREE.CylinderGeometry(RADIUS * 1.3, RADIUS * 1.3, 1, 24), glow(NEON, 1.5)), 0, 0, 0);
	twin.visible = false;
	let piles: Pile[] = [];
	let [intrus, sort, unit, manque] = [null as number | null, 'pose' as Sort, 0.02, false];
	/** The table in play: where the Récoleur and his things are going. */
	let at = TABLES.conflit;
	const column = (i: number) => (i - (piles.length - 1) / 2) * Math.min(0.95, 6.4 / piles.length);
	const [from, to] = [new THREE.Vector3(), new THREE.Vector3()];
	let fall = 1;

	function stack() {
		if (stacks) g.remove(stacks);
		stacks?.dispose();
		unit = SHELF.tall / Math.max(12, ...piles.map((p) => p.count + 1));
		const drawn = piles.map((p) => Math.min(p.count, SLICES));
		stacks = new THREE.InstancedMesh(chip, new THREE.MeshLambertMaterial(), Math.max(1, drawn.reduce((a, b) => a + b, 0)));
		const [m, colour] = [new THREE.Matrix4(), new THREE.Color()];
		let n = 0;
		piles.forEach((p, i) => {
			const slice = (p.count * unit) / (drawn[i] || 1);
			for (let k = 0; k < drawn[i]; k++) {
				m.makeScale(1, slice * 0.84, 1).setPosition(column(i), SHELF.y + 0.03 + (k + 0.5) * slice, SHELF.z);
				stacks!.setMatrixAt(n, m);
				// Jetons posed by an AI lie at the bottom of the pile, in brass; the visitors' are paper, two tones so each one shows.
				stacks!.setColorAt(n++, colour.set((k * p.count) / drawn[i] < p.ia ? BRASS : k % 2 ? PAPER : 0xd9d2c3));
			}
		});
		stacks.count = n;
		g.add(stacks);
		twin.scale.set(1, Math.max(unit, 0.05), 1);
	}
	/** Where the row in excess belongs now. */
	function place() {
		if (intrus === null) return;
		const top = SHELF.y + 0.03 + piles[intrus].count * unit + twin.scale.y / 2;
		if (manque) to.set(column(intrus), top + (sort === 'corrige' ? 0 : LIFT), SHELF.z);
		else if (sort === 'corrige') to.set(at + DISH.x, DISH.y + twin.scale.y / 2, TABLE_Z + DISH.z);
		else to.set(column(intrus), top, SHELF.z);
	}
	function label() {
		const mark = sort === 'corrige' ? '' : (manque ? '−1' : '+1') + (sort === 'averifier' ? ' ?' : '');
		labels.paint(etiquettes(piles.map((p, i) => ({ x: ((column(i) + 3.5) / 7) * 1000, count: p.count, inv: p.inv, plus: i === intrus ? mark : '' }))));
	}

	// The three tables, each under its sign.
	const tables = CAS.map((cas, i) => {
		const t = put(new THREE.Group(), TABLES[cas], 0, TABLE_Z);
		t.add(inked(block(2.2, 0.8, 1, 0, 0.4, 0)), block(2.56, 0.04, 1.41, 0, 0.82, 0, matte(BRASS)), block(2.5, 0.1, 1.35, 0, 0.87, 0, matte(FELT)));
		put(sign(`${i + 1} · ${ENSEIGNES[cas]}`, 2.1), 0, 0.42, 0.51, 0, t).raycast = () => {};
		return t;
	});
	// What the Récoleur brings to the table in play.
	const service = put(new THREE.Group(), at, 0, TABLE_Z);
	service.add(block(0.22, 0.07, 0.3, DECK.x, 0.955, DECK.z, matte(PAPER)));
	const back = new THREE.MeshBasicMaterial({ map: dos() });
	const flat = new THREE.PlaneGeometry(0.2, 0.28);
	put(new THREE.Mesh(flat, back), DECK.x, 0.992, DECK.z, 0, service).rotation.x = -Math.PI / 2;
	const dish = put(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.05, 28), matte(0x141413)), DISH.x, 0.945, DISH.z, 0, service);
	const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 8, 32), matte(BRASS));
	rim.rotation.x = Math.PI / 2;
	rim.position.y = 0.025;
	dish.add(rim);
	// Two stamps, the only two things that can be done with an anomaly: brass corrects, vermilion leaves it to be checked.
	const stamps = (['acceptee', 'a_verifier'] as Decision[]).map((decision, i) => {
		const s = put(new THREE.Group(), -0.15 + i * 0.3, 0.92, -0.42, 0, service);
		const body = decision === 'acceptee' ? matte(BRASS) : glow(NEON, 1.1);
		s.add(block(0.16, 0.05, 0.16, 0, 0.025, 0, body), new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.17, 12), matte(BLOCK)).translateY(0.13), new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), body).translateY(0.23));
		return { s, decision, t: 1 };
	});
	// The hand, face down on the baize: its faces are read in the page, where the text stays sharp.
	const hand = Array.from({ length: HAND }, (_, i) => {
		const mesh = put(new THREE.Mesh(flat, back), DECK.x, 0.93, DECK.z, 0, service);
		mesh.rotation.x = -Math.PI / 2;
		mesh.visible = false;
		return { mesh, to: new THREE.Vector3((i - (HAND - 1) / 2) * 0.26, 0.925 + i * 0.001, 0.32 - Math.abs(i - (HAND - 1) / 2) * 0.025), wait: 0 };
	});
	const lamp = new THREE.PointLight(LAMP, 16, 8, 2);
	put(lamp, 0, 2.9, 1, 0, service);
	const recoleur = personne('gardien');
	put(recoleur.g, 0, 0, -0.95, 0, service);

	// West wall: the journal. A card leaves the table for it each time a decision is taken.
	const wall = toile(4.4, 2.2, light ? 1024 : 1536);
	put(wall.mesh, -5.93, 2.1, JOURNAL_Z, Math.PI / 2);
	put(sign('JOURNAL', 2.4), -5.97, 3.5, JOURNAL_Z, Math.PI / 2).raycast = () => {};
	put(sign('MUSÉE', 2), -5.97, 3.15, 3.6, Math.PI / 2).raycast = () => {};
	const flying = put(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.48), glow(PAPER, 1.2)), 0, 0, 0);
	(flying.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
	flying.visible = false;
	let [flight, known] = [1, -1];
	/** What the wall will show once the card in the air is pinned. */
	let pending: ReturnType<typeof peindreMur> | null = null;
	const landing = new THREE.Vector3();
	const takeoff = new THREE.Vector3(0, 1.15, TABLE_Z + 0.2);

	// East wall: the ledger, and the rule over it.
	const lectern = put(new THREE.Group(), LUTRIN[0], 0, LUTRIN[1]);
	const slant = put(new THREE.Group(), 0, 1.05, 0, 0, lectern);
	slant.rotation.z = 0.4;
	slant.add(block(0.8, 0.06, 0.95, 0, 0, 0, matte(BRASS)), block(0.6, 0.04, 0.4, 0, 0.05, -0.21, matte(PAPER)), block(0.6, 0.04, 0.4, 0, 0.05, 0.21, matte(PAPER)));
	lectern.add(inked(block(0.45, 1, 0.45, 0, 0.5, 0)));
	const rule = toile(3.3, 1.1, light ? 512 : 1024);
	rule.paint(plaque);
	put(rule.mesh, 5.93, 2.55, LUTRIN[1], -Math.PI / 2, shell);
	put(sign('REGISTRE', 2.4), 5.97, 3.5, LUTRIN[1], -Math.PI / 2, shell).raycast = () => {};
	put(sign("RIEN NE S'EFFACE", 4.3), 0, 3.2, 5.97, Math.PI, shell).raycast = () => {};

	/** One frame. Returns how hard the room was just shaken: a stamp came down. */
	function update(dt: number, who: { x: number; z: number }) {
		const k = reduced ? 1 : 1 - Math.exp(-dt * 10);
		service.position.x += (at - service.position.x) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
		for (const card of hand) {
			card.wait -= dt;
			if (card.mesh.visible && card.wait <= 0) card.mesh.position.lerp(card.to, k);
		}
		if (fall < 1) {
			const before = fall;
			fall = reduced ? 1 : Math.min(1, fall + dt / 0.85);
			twin.position.lerpVectors(from, to, ease(fall));
			// It falls straight onto its pile, and leaves for the dish in an arc: a move that is seen, not a jump.
			if (fall < 1 && from.x !== to.x) twin.position.y += Math.sin(Math.PI * fall) * 1.1;
			if (before < 1 && fall === 1) onson('jeton');
		}
		const waiting = sort === 'averifier' || (manque && sort === 'pose');
		if (intrus !== null && waiting && !reduced) twin.scale.x = twin.scale.z = 1 + Math.sin(performance.now() / 260) * 0.06;
		if (flight < 1) {
			flight = reduced ? 1 : Math.min(1, flight + dt / 1.1);
			flying.position.lerpVectors(takeoff, landing, ease(flight)).setY(THREE.MathUtils.lerp(takeoff.y, landing.y, ease(flight)) + Math.sin(Math.PI * flight) * 0.9);
			flying.rotation.set(0, (Math.PI / 2) * ease(flight), (1 - flight) * 5);
			if (flight === 1) {
				flying.visible = false;
				if (pending) wall.paint(pending);
				pending = null;
				onson('jeton');
			}
		}
		let shake = 0;
		for (const stamp of stamps) {
			if (stamp.t >= 1) continue;
			const before = stamp.t;
			stamp.t = reduced ? 1 : Math.min(1, stamp.t + dt / 0.5);
			// Lifted, then brought down hard.
			stamp.s.position.y = 0.92 + (stamp.t < 0.6 ? Math.sin((stamp.t / 0.6) * Math.PI * 0.5) : Math.pow(1 - (stamp.t - 0.6) / 0.4, 3)) * 0.35;
			if (before < 1 && stamp.t === 1) {
				shake = 0.07;
				onson('arret');
			}
		}
		recoleur.watch(who.x, who.z, reduced ? 1 : 1 - Math.exp(-dt * 4));
		return shake;
	}

	return {
		g,
		/** What a click on the room can mean. */
		zones: { doublon: [tables[0]], conflit: [tables[1]], manquant: [tables[2]], journal: [wall.mesh], registre: [lectern, rule.mesh] },
		update,
		/** The Récoleur walks over to the table the visitor sits at. */
		asseoir(cas: Cas) {
			at = TABLES[cas];
			if (reduced) service.position.x = at;
		},
		afficher: (a: Affiche, kicker: string) => board.paint(tableau(a, kicker)),
		/** `intrusAt`: the pile of the row in cause, or nothing when the ledger is as it is. `missing`: that row was lost, not added. */
		piles(next: Pile[], intrusAt: number | null, nextSort: Sort, missing: boolean) {
			const rebuilt = next.length !== piles.length || next.some((p, i) => p.count !== piles[i].count || p.ia !== piles[i].ia);
			const fresh = intrusAt !== null && (intrus === null || missing !== manque);
			[piles, intrus, sort, manque] = [next, intrusAt, nextSort, missing];
			if (rebuilt) stack();
			twin.visible = intrus !== null;
			twin.scale.x = twin.scale.z = 1;
			from.copy(twin.position);
			place();
			// A row in excess comes down from the ceiling; a lost one is lifted off its pile.
			if (fresh) from.set(to.x, manque ? to.y - LIFT : 3.9, to.z);
			fall = intrus === null || (rebuilt && !fresh) ? 1 : 0;
			if (fall === 1) twin.position.copy(to);
			label();
		},
		/** The journal as it is now. One decision more than the wall knew: its card flies from the table and is pinned at the end of the thread. */
		journal(fiches: Fiche[], total: number, broken: number | null) {
			const draw = peindreMur(fiches, total, broken);
			const added = known >= 0 && total === known + 1 && !reduced;
			known = total;
			if (added) {
				wall.mesh.updateWorldMatrix(true, false);
				landing.copy(wall.at(...accroche(Math.min(fiches.length, 10) - 1)));
				takeoff.setX(at);
				flying.visible = true;
				flight = 0;
			}
			if (flight < 1) pending = draw;
			else wall.paint(draw);
		},
		/** The Récoleur deals `n` cards from his deck, or takes them all back. */
		donner(n: number) {
			hand.forEach((card, i) => {
				card.mesh.visible = i < n;
				card.wait = i * 0.07;
				card.mesh.position.copy(reduced ? card.to : DECK).setY(reduced ? card.to.y : 0.93);
			});
		},
		tamponner: (decision: Decision) => void (stamps.find((s) => s.decision === decision)!.t = 0),
		dispose: () => stacks?.dispose()
	};
}
