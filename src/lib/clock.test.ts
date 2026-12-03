import { describe, expect, it } from 'vitest';
import { TICK_MS, aliveAfter, nextToErase, type Stake } from './clock';

const ids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'];

function run(stake: Stake): string[] {
	const alive = [...stake.alive];
	for (let id = nextToErase({ ...stake, alive }); id; id = nextToErase({ ...stake, alive })) alive.splice(alive.indexOf(id), 1);
	return alive;
}

describe('clock', () => {
	it('takes the highest inventory number first', () => {
		expect(nextToErase({ alive: ids, jetons: {}, unplaced: 3 })).toBe('m7');
	});

	it('stops at three memories when nothing is staked', () => {
		expect(run({ alive: ids, jetons: {}, unplaced: 3 })).toEqual(['m1', 'm2', 'm3']);
	});

	it('never takes a staked memory and leaves room for the unplaced jetons', () => {
		const left = run({ alive: ids, jetons: { m7: 1, m6: 1 }, unplaced: 1 });
		expect(left).toEqual(['m1', 'm6', 'm7']);
	});

	it('leaves only the tapis memory once all three jetons sit on it', () => {
		expect(run({ alive: ids, jetons: { m4: 3 }, unplaced: 0 })).toEqual(['m4']);
	});
});

describe('server clock', () => {
	it('replays one erasure per tick from the ticket age, sparing staked memories', () => {
		expect(aliveAfter(TICK_MS - 1, ids, {})).toEqual(ids);
		expect(aliveAfter(2 * TICK_MS, ids, {})).toEqual(ids.slice(0, 5));
		expect(aliveAfter(60 * TICK_MS, ids, { m7: 1 })).toEqual(['m1', 'm2', 'm7']);
	});
});
