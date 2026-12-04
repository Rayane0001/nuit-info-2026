import * as THREE from 'three';
import { HALF, SPOTS, type Place, type Spot, type Vue } from './plan.ts';

/** Where the visitor is and where they look. `bob` is the little lift of each step. */
export type Regard = { x: number; z: number; yaw: number; pitch: number; bob: number };

const ISO_DIR = new THREE.Vector3(1, 0.82, 1).normalize();
/** The paper pawn is small: its eyes are at 1.3 m, so the tables stand tall around it. */
const EYE = 1.32;
const BEHIND = 3.4;
const SHOULDER = 0.7;
const smooth = (k: number) => k * k * (3 - 2 * k);
const { clamp, lerp, degToRad, radToDeg } = THREE.MathUtils;

/**
 * Three ways to see the room: through the pawn's eyes, over its shoulder, or the whole room from above.
 * `spots`, `wall`: another room built on the same square plan, with its own places; this one unless told.
 */
export function createVues<S extends string = Spot>(reduced: boolean, spots: Record<S | 'entree', Place> = SPOTS as never, wall = HALF) {
	const lieux: Record<string, Place> = spots;
	const iso = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
	const persp = new THREE.PerspectiveCamera(70, 1, 0.05, 80);
	let vue: Vue = 'ensemble';
	let aspect = 1;
	const focus = new THREE.Vector3(...lieux.entree.focus);
	let zoom = 1;
	/** 0 walking, 1 settled in front of a table. The last table is kept while the camera pulls back. */
	let settled = 0;
	const first = Object.values(lieux).find((place) => place.seat)!.seat!;
	const seatEye = new THREE.Vector3(...first.eye);
	const seatLook = new THREE.Vector3(...first.look);
	let seatSpan = first.span;
	const pos = new THREE.Vector3();
	const look = new THREE.Vector3();
	const jolt = (v: THREE.Vector3, shake: number) => v.set(v.x + (Math.random() - 0.5) * shake, v.y + (Math.random() - 0.5) * shake, v.z);

	const to = new THREE.Vector3();
	let hidden = 0;
	/** Where the over-the-shoulder camera believes the pawn is: a fraction of a second behind it. */
	let trail: [number, number] | null = null;
	function update(dt: number, who: Regard, spot: S | 'entree', seated: boolean, shake: number, close: boolean, cover: number) {
		const glide = reduced ? 1 : 1 - Math.exp(-dt * 3);
		focus.lerp(new THREE.Vector3(...lieux[spot].focus), glide);
		zoom += (lieux[spot].zoom - zoom) * glide;
		const half = Math.max(13.5, 17.6 / aspect) / 2 / zoom;
		iso.left = -half * aspect;
		iso.right = half * aspect;
		iso.top = half;
		iso.bottom = -half;
		jolt(iso.position.copy(focus).addScaledVector(ISO_DIR, 30), shake);
		iso.lookAt(focus);
		iso.updateProjectionMatrix();

		const seat = lieux[spot].seat;
		if (seated && seat) {
			const shot = (close && seat.proche) || seat;
			// Settled at the table, the camera glides between its wide shot and its close one; arriving, it takes the shot as it is.
			const k = settled < 1 ? 1 : glide;
			seatEye.lerp(to.set(...shot.eye), k);
			seatLook.lerp(to.set(...shot.look), k);
			seatSpan += (shot.span - seatSpan) * k;
		}
		settled = reduced ? Number(seated) : clamp(settled + (seated ? dt : -dt) * 1.5, 0, 1);
		const [fx, fz] = [Math.sin(who.yaw), Math.cos(who.yaw)];
		// The camera turns with the look at once, but follows the steps with a short lag: a start or a stop is felt, not jolted.
		const lag = reduced || !trail ? 1 : 1 - Math.exp(-dt * 9);
		trail ??= [who.x, who.z];
		trail = [trail[0] + (who.x - trail[0]) * lag, trail[1] + (who.z - trail[1]) * lag];
		if (vue === 'premiere') {
			pos.set(who.x, EYE + who.bob, who.z);
			look.set(who.x + fx * Math.cos(who.pitch), EYE + who.bob + Math.sin(who.pitch), who.z + fz * Math.cos(who.pitch));
		} else {
			// Over the shoulder: looking up swings the camera down behind the pawn, and it never leaves the room.
			const rise = clamp(0.35 - who.pitch, 0.05, 1.25);
			const inside = wall - 0.3;
			// Over the right shoulder: the pawn stands left of centre, and what is aimed at stays in sight.
			const [sx, sz] = [trail[0] - fz * SHOULDER, trail[1] + fx * SHOULDER];
			look.set(sx + fx * 1.2, 1.3, sz + fz * 1.2);
			pos.set(clamp(sx - fx * Math.cos(rise) * BEHIND, -inside, inside), Math.min(3.8, 1.3 + Math.sin(rise) * BEHIND), clamp(sz - fz * Math.cos(rise) * BEHIND, -inside, inside));
		}
		const k = smooth(settled);
		pos.lerp(seatEye, k);
		look.lerp(seatLook, k);
		// Walking: 70° on a wide screen, wider on a phone held upright. At a table: just enough to keep it whole in frame.
		const walking = Math.min(1.1, Math.tan(degToRad(35)) / Math.min(1, aspect));
		const sitting = clamp(seatSpan / (seatEye.distanceTo(seatLook) * aspect), 0.42, 1.3);
		persp.fov = radToDeg(2 * Math.atan(lerp(walking, sitting, k)));
		persp.aspect = aspect;
		// The table's buttons cover the foot of the picture: past the third the seats were framed for, the table is slid up into what is left free.
		hidden += (Math.max(0, cover - 0.35) - hidden) * glide;
		if (k * hidden > 0.005) persp.setViewOffset(aspect * 1000, 1000, 0, k * hidden * 500, aspect * 1000, 1000);
		else persp.clearViewOffset();
		jolt(persp.position.copy(pos), shake);
		persp.lookAt(look);
		persp.updateProjectionMatrix();
	}

	return {
		get camera(): THREE.Camera {
			return vue === 'ensemble' ? iso : persp;
		},
		get vue() {
			return vue;
		},
		set: (next: Vue) => (vue = next),
		resize: (width: number, height: number) => (aspect = width / height),
		update
	};
}
