import * as THREE from 'three';
import { expect, test } from 'vitest';
import { souder } from './fusion.ts';

const drawn = (root: THREE.Object3D) => {
	const all: THREE.Object3D[] = [];
	root.traverse((o) => void ((o as THREE.Mesh).isMesh || (o as THREE.LineSegments).isLineSegments ? all.push(o) : 0));
	return all;
};
const box = (material: THREE.Material, x: number) => {
	const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
	m.position.x = x;
	return m;
};

test('pieces of one material become one mesh, in the same place', () => {
	const [red, blue] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
	const root = new THREE.Group();
	root.position.set(5, 0, 0);
	const turned = new THREE.Group();
	turned.rotation.y = Math.PI / 2;
	turned.add(box(red, 4));
	root.add(box(red, 0), box(red, 2), turned, box(blue, 9));
	const before = new THREE.Box3().setFromObject(root);

	souder(root);

	expect(drawn(root)).toHaveLength(2);
	const after = new THREE.Box3().setFromObject(root);
	expect(after.min.distanceTo(before.min)).toBeLessThan(1e-6);
	expect(after.max.distanceTo(before.max)).toBeLessThan(1e-6);
	const one = drawn(root).find((o) => (o as THREE.Mesh).material === red) as THREE.Mesh;
	expect(one.geometry.attributes.position.count).toBe(3 * 36);
});

test('what moves, hides or is clicked on its own is left alone, with what it carries', () => {
	const paper = new THREE.MeshBasicMaterial();
	const root = new THREE.Group();
	const [kept, part, hidden] = [box(paper, 0), box(paper, 1), box(paper, 2)];
	part.userData.part = 'levier';
	hidden.visible = false;
	// A moving head on a still body: the body is joined, the head stays a head, where it was.
	const body = box(paper, 3);
	const head = new THREE.Group();
	head.position.y = 2;
	head.add(box(paper, 0));
	body.add(head);
	root.add(kept, part, hidden, body, box(paper, 4));

	souder(root, [kept, head]);

	expect([kept, part, hidden].every((o) => o.parent === root)).toBe(true);
	expect(body.parent).toBeNull();
	expect(head.parent).toBe(root);
	expect(head.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([3, 2, 0]);
	expect(drawn(root)).toHaveLength(5);
});

test('a piece that ignores clicks keeps ignoring them once joined', () => {
	const ink = new THREE.MeshBasicMaterial();
	const root = new THREE.Group();
	const [a, b] = [box(ink, 0), box(ink, 2)];
	a.raycast = b.raycast = () => {};
	root.add(a, b, box(ink, 4), box(ink, 6));

	souder(root);

	const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
	expect(ray.intersectObject(root, true)).toHaveLength(0);
	ray.set(new THREE.Vector3(4, 5, 0), new THREE.Vector3(0, -1, 0));
	expect(ray.intersectObject(root, true).length).toBeGreaterThan(0);
});
