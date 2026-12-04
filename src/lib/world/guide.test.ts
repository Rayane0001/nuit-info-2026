import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./decor.ts', () => ({ BRASS: 0xa6894a, INK: 0x141413, VERMILION: 0xc9332b }));

import { BRASS, VERMILION } from './decor.ts';
import { createBurst, createGuide } from './guide.ts';

describe('createGuide', () => {
	it('paints the arrows vermilion for what the visit asks, another colour for the doors it only offers', () => {
		const guide = createGuide(), portes = createGuide(BRASS);
		guide.trace(0, 0, [[-6, 0]], 0);
		expect(guide.arrows.count).toBeGreaterThan(3);
		expect(guide.arrows.material.color.getHex()).toBe(VERMILION);
		expect(portes.arrows.material.color.getHex()).toBe(BRASS);
	});
});

describe('createBurst', () => {
	it('throws brass/vermilion confetti upward on a right placement, and dark falling flakes when ink fades', () => {
		const color = new THREE.Color(), mat = new THREE.Matrix4(), pos = new THREE.Vector3();

		const win = createBurst();
		win.fire(0, 2, 0, true);
		const winHex = new Set<number>();
		for (let i = 0; i < win.bits.count; i++) (win.bits.getColorAt(i, color), winHex.add(color.getHex()));
		expect(winHex.has(BRASS)).toBe(true);
		expect(winHex.has(VERMILION)).toBe(true);

		const fade = createBurst();
		fade.fire(0, 2, 0, false);
		const fadeHex = new Set<number>();
		for (let i = 0; i < fade.bits.count; i++) (fade.bits.getColorAt(i, color), fadeHex.add(color.getHex()));
		expect(fadeHex.has(BRASS)).toBe(false);
		expect(fadeHex.has(VERMILION)).toBe(false);

		fade.step(0.1);
		let avgY = 0;
		for (let i = 0; i < fade.bits.count; i++) (fade.bits.getMatrixAt(i, mat), pos.setFromMatrixPosition(mat), (avgY += pos.y));
		expect(avgY / fade.bits.count).toBeLessThan(2);
	});
});
