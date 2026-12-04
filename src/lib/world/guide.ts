import * as THREE from 'three';
import { VERMILION } from './decor.ts';
import { route } from './plan.ts';

const STEP = 1, MAX = 64;

/** A marker that bobs over something the visitor can use. */
export function beacon(hex = VERMILION) {
	const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: hex }));
	m.raycast = () => {};
	return m;
}

/** Arrows painted on the marble, flowing from the visitor to where they should go next. */
export function createGuide() {
	const chevron = new THREE.Shape([[-0.3, -0.3], [0, 0], [0.3, -0.3], [0.3, -0.09], [0, 0.21], [-0.3, -0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
	const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(chevron).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: VERMILION, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), MAX);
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
