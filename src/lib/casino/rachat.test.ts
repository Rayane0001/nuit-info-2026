import { describe, expect, it } from 'vitest';
import { memories } from '#lib/collection.ts';
import { RACHAT_KEY, rachete, souvenir } from './rachat.ts';

describe('the memory a deal buys back', () => {
	it('is fixed by the deal and every memory of 2046 can come up', () => {
		expect(souvenir(3)).toBe(souvenir(3));
		expect(new Set(memories.map((_, seed) => souvenir(seed + 1).id)).size).toBe(memories.length);
	});

	it('is read back for the museum ticket, and an unknown id shows nothing', () => {
		const store = (value: string | null) => ({ getItem: (key: string) => (key === RACHAT_KEY ? value : null) });
		expect(rachete(store(souvenir(3).id))).toBe(souvenir(3));
		expect(rachete(store('faux'))).toBeNull();
		expect(rachete(store(null))).toBeNull();
	});
});
