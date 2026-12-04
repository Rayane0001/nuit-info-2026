import { describe, expect, it } from 'vitest';
import { ROUND, anchors, choices, deal, fits, insert, shareText, type Card } from '#lib/inventory.ts';

const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);

describe('inventory', () => {
	it('deals half real achievements, half past Nuits, never an anchor, each with a real year', () => {
		const hand = deal(seeded(3));
		expect(hand).toHaveLength(ROUND);
		expect(hand.filter((c) => c.kind === 'reussite')).toHaveLength(ROUND / 2);
		expect(new Set(hand.map((c) => c.id)).size).toBe(ROUND);
		for (const c of hand) expect(c.year).toBeGreaterThan(2007), expect(c.year).toBeLessThan(2026);
		expect(deal(seeded(3))).toEqual(hand);
	});

	it('judges a gap by its neighbours, ties included, and inserts at the true place', () => {
		const [first, tonight] = anchors;
		const card = (year: number) => ({ id: `t${year}`, year, title: '', kind: 'nuit' }) as Card;
		const line = [first, card(2015), tonight];
		expect(fits(line, 1, card(2010))).toBe(true);
		expect(fits(line, 2, card(2010))).toBe(false);
		expect(fits(line, 2, card(2015))).toBe(true);
		expect(fits(line, 0, card(2010))).toBe(false);
		expect(insert(line, card(2010)).map((c) => c.year)).toEqual([2007, 2010, 2015, 2026]);
	});

	it('shares a score without spoiling any answer', () => {
		expect(shareText([true, false, true])).toBe("Inventaire avant oubli · 2/3\n■□■\nNuit de l'Info 2026");
	});
	it('opens at most three gaps per card, always including the right one', () => {
		let timeline = [...anchors];
		for (const card of deal(seeded(5))) {
			const open = choices(timeline, card, 3, seeded(card.year));
			expect(open.length).toBe(Math.min(3, timeline.length - 1));
			expect(new Set(open).size).toBe(open.length);
			expect(open.some((g) => fits(timeline, g, card))).toBe(true);
			timeline = insert(timeline, card);
		}
	});
});
