import { describe, expect, it } from 'vitest';
import { Passport } from '#lib/passport.svelte.ts';

const memory = (init: string | null = null) => {
	let v = init;
	return { getItem: () => v, setItem: (_: string, x: string) => void (v = x), read: () => v };
};

describe('passport', () => {
	it('stamps once per room, persists, and completes at four', () => {
		const store = memory();
		const p = new Passport();
		p.load(store);
		expect(p.stamp('couloir')).toBe(true);
		expect(p.stamp('couloir')).toBe(false);
		for (const id of ['hasards', 'recolement'] as const) p.stamp(id);
		expect(p.complete).toBe(false);
		p.stamp('boutique');
		expect(p.complete).toBe(true);
		const again = new Passport();
		again.load(store);
		expect(again.stamps).toEqual(['couloir', 'hasards', 'recolement', 'boutique']);
	});

	it('ignores unknown or corrupted stamps instead of crashing the museum', () => {
		const p = new Passport();
		p.load(memory('["couloir","faux"]'));
		expect(p.stamps).toEqual(['couloir']);
		p.load(memory('{pas du json'));
		expect(p.stamps).toEqual([]);
	});
});
