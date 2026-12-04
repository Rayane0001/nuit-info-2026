import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The decor never moves: its hundreds of small volumes and their ink lines are welded into one mesh per material, so the whole hall costs a handful of draw calls. `live` (and anything clickable, named or multi-material) is left alone. */
export function weld(root: THREE.Object3D, live: THREE.Object3D) {
	root.updateMatrixWorld(true);
	const fixed = (o: THREE.Object3D) => {
		for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === live) return false;
		return true;
	};
	const batches = new Map<string, { sample: THREE.Mesh | THREE.LineSegments; parts: (THREE.Mesh | THREE.LineSegments)[] }>();
	root.traverse((o) => {
		const lines = o instanceof THREE.LineSegments;
		if (!(lines || (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh))) || Array.isArray(o.material) || !fixed(o)) return;
		if (o.userData.kind || o.name || o.children.some((c) => !(c instanceof THREE.LineSegments))) return;
		const key = [o.material.uuid, lines, o.castShadow, Boolean(o.geometry.index), Object.keys(o.geometry.attributes).sort()].join();
		const batch = batches.get(key) ?? batches.set(key, { sample: o, parts: [] }).get(key)!;
		batch.parts.push(o);
	});
	for (const { sample, parts } of batches.values()) {
		if (parts.length < 2) continue;
		const geometry = mergeGeometries(parts.map((p) => p.geometry.clone().applyMatrix4(p.matrixWorld)));
		const one = sample instanceof THREE.LineSegments ? new THREE.LineSegments(geometry, sample.material) : new THREE.Mesh(geometry, sample.material);
		one.castShadow = sample.castShadow;
		one.raycast = () => {};
		root.add(one);
		// A welded volume takes its ink lines with it; they were welded in their own batch.
		for (const p of parts) p.removeFromParent();
	}
}
