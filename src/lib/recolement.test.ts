import { describe, expect, it } from 'vitest';
import type { Mise } from '#lib/ledger.ts';
import { MOTIFS, MOTIF_LABELS, countAVerifier, replayDoubleCount, shortMiseRef, suspects } from '#lib/recolement.ts';

const ids = ['glacier', 'plastique', 'toit'];
const t1 = '11111111-1111-1111-1111-111111111111';
const t2 = '22222222-2222-2222-2222-222222222222';
const mise = (ticket: string, jeton: number, memory: string, source: Mise['source'] = 'humain'): Mise => ({ ticket, jeton, memory, source });
const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 0x100000000;
};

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

describe('suspects', () => {
	const ledger = Array.from({ length: 12 }, (_, i) =>
		mise(`${String(i + 1).padStart(8, '0')}-0000-0000-0000-000000000000`, (i % 3) + 1, ids[i % ids.length], i % 2 ? 'ia' : 'humain')
	);
	const ref = `${ledger[2].ticket}:${ledger[2].jeton}`;

	it('includes both copies of the replayed mise without duplicating any other row or mutating input', () => {
		const input = [...ledger, { ...ledger[5] }];
		const snap = structuredClone(input);
		const rows = suspects(input, ref, 8, seeded(7));
		expect(input).toEqual(snap);
		expect(rows).toHaveLength(8);
		const counts = new Map<string, number>();
		for (const r of rows) {
			const k = `${r.ticket}:${r.jeton}`;
			counts.set(k, (counts.get(k) ?? 0) + 1);
		}
		expect(counts.get(ref)).toBe(2);
		for (const [k, c] of counts) if (k !== ref) expect(c).toBe(1);
		const copies = rows.filter((r) => `${r.ticket}:${r.jeton}` === ref);
		expect(copies[0]).toEqual(ledger[2]);
		expect(copies[0]).not.toBe(copies[1]);
	});

	it('returns fewer rows when the ledger is small and respects custom n', () => {
		expect(suspects([ledger[2]], ref, 8, seeded(1))).toHaveLength(2);
		expect(suspects(ledger.slice(0, 3), ref, 8, seeded(1))).toHaveLength(4);
		expect(suspects(ledger, ref, 5, seeded(1))).toHaveLength(5);
	});

	it('is deterministic with a seeded random and varies across seeds', () => {
		expect(suspects(ledger, ref, 8, seeded(42))).toEqual(suspects(ledger, ref, 8, seeded(42)));
		expect(suspects(ledger, ref, 8, seeded(42))).not.toEqual(suspects(ledger, ref, 8, seeded(99)));
	});

	it('fails loudly on an unknown miseRef or n < 2', () => {
		expect(() => suspects(ledger, `${t1}:9`, 8)).toThrow(/Unknown mise_ref/);
		expect(() => suspects(ledger, ref, 1)).toThrow(/n >= 2/);
	});
});
