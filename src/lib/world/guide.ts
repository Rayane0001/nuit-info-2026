import * as THREE from 'three';
import { BRASS, INK, VERMILION } from './decor.ts';
import { route } from './plan.ts';

const STEP = 1, MAX = 64;

/** A marker that bobs over something the visitor can use. */
export function beacon(hex = VERMILION) {
	const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: hex }));
	m.raycast = () => {};
	return m;
}

/** Arrows painted on the marble, flowing from the visitor to where they should go next: vermilion for what the visit asks, another colour for what it offers. */
export function createGuide(hex = VERMILION) {
	const chevron = new THREE.Shape([[-0.3, -0.3], [0, 0], [0.3, -0.3], [0.3, -0.09], [0, 0.21], [-0.3, -0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
	const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(chevron).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), MAX);
	arrows.frustumCulled = false;
	arrows.raycast = () => {};
	arrows.count = 0;
	const m = new THREE.Object3D();
	return {
		arrows,
		/** Lays the arrows from (x, z) to each target, through the doorway when the target is in the corridor. */
		trace(x: number, z: number, targets: [number, number][], now: number) {
			let n = 0;
			for (const [tx, tz] of targets) {
				const pts: [number, number][] = [[x, z], ...route(x, z, tx, tz)];
				let s = 0.8 + ((now / 700) % 1) * STEP;
				for (let i = 0; i + 1 < pts.length; i++) {
					const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
					if (len < 0.01) continue;
					// The last arrow stops short of the target, which has its own mark.
					for (const end = len - (i + 2 === pts.length ? 0.55 : 0); s < end && n < MAX; s += STEP) {
						m.position.set(ax + ((bx - ax) * s) / len, 0.02, az + ((bz - az) * s) / len);
						m.rotation.y = Math.atan2(bx - ax, bz - az);
						m.updateMatrix();
						arrows.setMatrixAt(n++, m.matrix);
					}
					s -= len;
				}
			}
			arrows.count = n;
			arrows.instanceMatrix.needsUpdate = true;
		}
	};
}

/** Gold dust hanging in the light of the hall: a few hundred motes that drift and never land. */
export function createDust() {
	const n = 420, at = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) at.set([(Math.random() - 0.5) * 19, 0.6 + Math.random() * 6, -4.5 + Math.random() * 18], i * 3);
	const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: 0xf0cf73, size: 0.04, transparent: true, opacity: 0.75, depthWrite: false }));
	motes.raycast = () => {};
	return { motes, step: (now: number) => ((motes.position.y = Math.sin(now / 4000) * 0.3), (motes.rotation.y = Math.sin(now / 9000) * 0.04)) };
}

/** Confetti thrown off a well-placed frame, or ink flakes falling off an erased memory of 2046. */
export function createBurst() {
	const N = 48, tint = new THREE.Color();
	const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
	bits.frustumCulled = false;
	bits.raycast = () => {};
	bits.visible = false;
	const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), m = new THREE.Object3D();
	let life = 0, grav = 7;
	return {
		bits,
		/** Brass, ink and vermilion confetti on a right placement (`ok = true`); dark ink flaking downward when a memory fades (`ok = false`). */
		fire(x: number, y: number, z: number, ok: boolean) {
			grav = ok ? 7 : 2.2;
			for (let i = 0; i < N; i++) {
				if (ok) {
					const a = Math.random() * Math.PI * 2, v = 1.2 + Math.random() * 2.6;
					pos.set([x, y, z], i * 3);
					bits.setColorAt(i, tint.setHex([BRASS, INK, BRASS, VERMILION][i % 4]));
					vel.set([Math.cos(a) * v, Math.sin(a) * v + 1.5, 0.6 + Math.random() * 1.6], i * 3);
				} else {
					pos.set([x + (Math.random() - 0.5) * 1.0, y + (Math.random() - 0.5) * 1.3, z + (Math.random() - 0.5) * 0.4], i * 3);
					bits.setColorAt(i, tint.setHex([INK, 0x3a3630, 0x5a554c][i % 3]));
					vel.set([(Math.random() - 0.5) * 0.7, -(0.2 + Math.random() * 0.6), (Math.random() - 0.5) * 0.7], i * 3);
				}
			}
			bits.instanceColor!.needsUpdate = true;
			life = 1.1;
			bits.visible = true;
		},
		step(dt: number) {
			if (!bits.visible) return;
			if ((life -= dt) <= 0) return void (bits.visible = false);
			for (let i = 0; i < N; i++) {
				vel[i * 3 + 1] -= grav * dt;
				for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
				m.position.set(pos[i * 3], Math.max(0.02, pos[i * 3 + 1]), pos[i * 3 + 2]);
				m.rotation.set(life * 9 + i, life * 7 + i * 2, 0);
				m.scale.setScalar(Math.min(1, life * 2.5));
				m.updateMatrix();
				bits.setMatrixAt(i, m.matrix);
			}
			bits.instanceMatrix.needsUpdate = true;
		}
	};
}
