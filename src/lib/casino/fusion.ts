import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Piece = THREE.Mesh | THREE.LineSegments;

/**
 * Still pieces drawn with the same material become one mesh: one draw call instead of one per piece, and the room is made of hundreds.
 * Left as they are: `keep` and what hangs under it, anything hidden, anything clicked as a part of its own, instanced and multi-material meshes.
 * Called once a group is built: whatever moves, hides or is looked up afterwards must be in `keep`.
 */
export function souder(root: THREE.Object3D, keep: THREE.Object3D[] = []) {
	root.updateMatrixWorld(true);
	const inverse = root.matrixWorld.clone().invert();
	const lots = new Map<string, Piece[]>();
	(function walk(o: THREE.Object3D) {
		for (const c of o.children) {
			if (keep.includes(c) || c.userData.part || !c.visible) continue;
			const piece = c as Piece;
			if ((c.type === 'Mesh' || c.type === 'LineSegments') && !Array.isArray(piece.material)) {
				// A piece that ignores clicks, or is drawn after the others, only joins pieces that do the same.
				const key = `${piece.material.uuid}|${c.renderOrder}|${Object.hasOwn(c, 'raycast')}`;
				lots.set(key, [...(lots.get(key) ?? []), piece]);
			}
			walk(c);
		}
	})(root);

	const joined = [...lots.values()].filter((pieces) => pieces.length > 1);
	const gone = new Set<THREE.Object3D>(joined.flat());
	for (const pieces of joined) {
		const geometry = mergeGeometries(pieces.map((p) => (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, p.matrixWorld))));
		if (!geometry) throw new Error('souder : des pièces de même matière ne se laissent pas réunir.');
		const [first] = pieces;
		const one = first.type === 'Mesh' ? new THREE.Mesh(geometry, first.material) : new THREE.LineSegments(geometry, first.material);
		one.renderOrder = first.renderOrder;
		if (Object.hasOwn(first, 'raycast')) one.raycast = first.raycast;
		root.add(one);
	}
	// What a joined piece carried and was not joined itself stays where it stood.
	for (const piece of gone) for (const child of [...piece.children]) if (!gone.has(child)) root.attach(child);
	for (const piece of gone) piece.removeFromParent();
}
