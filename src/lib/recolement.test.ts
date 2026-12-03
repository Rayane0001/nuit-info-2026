import { describe, expect, it } from 'vitest';
import type { Mise } from '#lib/ledger.ts';
import { MOTIFS, MOTIF_LABELS, countAVerifier, replayDoubleCount, shortMiseRef } from '#lib/recolement.ts';

const ids = ['glacier', 'plastique', 'toit'];
const t1 = '11111111-1111-1111-1111-111111111111';
const t2 = '22222222-2222-2222-2222-222222222222';
const mise = (ticket: string, jeton: number, memory: string, source: Mise['source'] = 'humain'): Mise => ({ ticket, jeton, memory, source });

describe('countAVerifier', () => {
	it('counts mise_refs whose latest decision is a_verifier', () => {
		expect(countAVerifier([])).toBe(0);
		const journal = [
			{ mise_ref: `${t1}:1`, decision: 'a_verifier' as const },
			{ mise_ref: `${t2}:1`, decision: 'a_verifier' as const },
			{ mise_ref: `${t1}:1`, decision: 'acceptee' as const }
		];
		expect(countAVerifier(journal)).toBe(1);
		expect(countAVerifier([...journal, { mise_ref: `${t1}:1`, decision: 'a_verifier' }])).toBe(2);
	});
});

describe('replayDoubleCount', () => {
	it('returns null on an empty ledger', () => {
		expect(replayDoubleCount([], ids)).toBeNull();
	});

	it('duplicates the first mise of the leading memory on a copy and lists only moved memories', () => {
		const mises = [mise(t1, 1, 'plastique'), mise(t1, 2, 'glacier'), mise(t2, 1, 'glacier', 'ia')];
		const copy = structuredClone(mises);
		const res = replayDoubleCount(mises, ids);
		expect(mises).toEqual(copy);
		expect(res).not.toBeNull();
		expect(res!.miseRef).toBe(`${t1}:2`);
		expect(res!.avant.total).toBe(3);
		expect(res!.double.total).toBe(4);
		expect(res!.corrige.total).toBe(3);
		expect(res!.moved.map((r) => r.memory)).toEqual(['glacier', 'plastique']);
		expect(res!.moved[0].avant.count).toBe(2);
		expect(res!.moved[0].double.count).toBe(3);
		expect(res!.moved[0].corrige.count).toBe(2);
	});

	it('still reports the leading memory when it holds 100% of mises (count moved even if share stayed 1)', () => {
		const res = replayDoubleCount([mise(t1, 1, 'glacier')], ids);
		expect(res!.moved.map((r) => r.memory)).toEqual(['glacier']);
		expect(res!.moved[0].double.count).toBe(2);
		expect(res!.moved[0].corrige.count).toBe(1);
	});
});

describe('labels and formatting', () => {
	it('maps every fixed motif to a French label and shortens mise_ref', () => {
		for (const m of MOTIFS) expect(MOTIF_LABELS[m].length).toBeGreaterThan(5);
		expect(shortMiseRef(`${t1}:2`)).toBe('11111111:2');
	});
});
