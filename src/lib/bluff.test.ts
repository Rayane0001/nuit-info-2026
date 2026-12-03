import { describe, expect, it } from 'vitest';
import { bluff } from './collection';
import { bluffRate, deal, wins, type Round } from './bluff';

const round = (call: Round['call']): Round => ({ card: bluff[0], call, stake: 1, won: false });

describe('bluff game', () => {
	it('bluffs more against a credulous visitor', () => {
		expect(bluffRate([])).toBe(0.5);
		expect(bluffRate([round('crois'), round('crois')])).toBe(0.75);
		expect(bluffRate([round('bluff'), round('bluff')])).toBe(0.25);
	});

	it('deals a bluff (a non-accident) when it decides to bluff, never the same card twice', () => {
		expect(deal(bluff, [], () => 0).accident).toBe(false);
		expect(deal(bluff, [], () => 0.99).accident).toBe(true);
		const used: Round[] = bluff.slice(1).map((card) => ({ card, call: 'crois', stake: 1, won: true }));
		expect(deal(bluff, used, () => 0.5).id).toBe(bluff[0].id);
	});

	it('pays « je te crois » only on a true accident', () => {
		const accident = bluff.find((c) => c.accident)!;
		const notAccident = bluff.find((c) => !c.accident)!;
		expect(wins(accident, 'crois')).toBe(true);
		expect(wins(notAccident, 'bluff')).toBe(true);
		expect(wins(notAccident, 'crois')).toBe(false);
	});
});
