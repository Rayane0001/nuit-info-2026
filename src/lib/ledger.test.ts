import { describe, expect, it } from 'vitest';
import { COTE_MIN, GENESIS, countsOf, dedupe, duplicateOf, entryHash, firstBroken, formatCote, tally, type JournalEntry, type Mise } from './ledger';

const ids = ['a', 'b', 'c'];
const mise = (ticket: string, jeton: number, memory: string, source: Mise['source'] = 'humain'): Mise => ({ ticket, jeton, memory, source });

describe('tally', () => {
	it('counts and shares, without a cote below the threshold', () => {
		const t = tally(countsOf([mise('t1', 1, 'a'), mise('t1', 2, 'a'), mise('t2', 1, 'b', 'ia')]), ids);
		expect(t.total).toBe(3);
		expect(t.leading).toBe('a');
		expect(t.lines.a).toEqual({ count: 2, ia: 0, share: 2 / 3, cote: null });
		expect(t.lines.b.ia).toBe(1);
		expect(t.lines.c.count).toBe(0);
		expect(formatCote(t.lines.a.cote)).toBe('cote non établie');
	});

	it('computes pari-mutuel cotes once established', () => {
		const ms = Array.from({ length: COTE_MIN }, (_, i) => mise(`t${i}`, 1, i < 5 ? 'a' : 'b'));
		const t = tally(countsOf(ms), ids);
		expect(t.lines.a.cote).toBe(4);
		expect(t.lines.b.cote).toBeCloseTo(20 / 15);
		expect(t.lines.c.cote).toBeNull();
		expect(t.leading).toBe('b');
	});

	it('has no leader on an empty ledger and refuses unknown memories', () => {
		expect(tally(countsOf([]), ids).leading).toBeNull();
		expect(() => tally(countsOf([mise('t', 1, 'zzz')]), ids)).toThrow();
	});
});

describe('double count replay', () => {
	it('moves the leading share, and dedupe restores it', () => {
		const ms = [mise('t1', 1, 'a'), mise('t2', 1, 'b'), mise('t3', 1, 'b')];
		const before = tally(countsOf(ms), ids).lines.b.share;
		const bad = duplicateOf(ms, 1);
		expect(tally(countsOf(bad), ids).lines.b.share).toBeGreaterThan(before);
		expect(dedupe(bad)).toEqual(ms);
	});
});

describe('journal chain', () => {
	it('detects a tampered row', async () => {
		const rows: JournalEntry[] = [];
		let prev = GENESIS;
		for (const motif of ['doublon', 'saisie']) {
			const e = { mise_ref: 't1:1', decision: 'acceptee' as const, motif, prev_hash: prev };
			const hash = await entryHash(e);
			rows.push({ ...e, hash });
			prev = hash;
		}
		expect(await firstBroken(rows)).toBe(-1);
		// What the AI proposed is under the seal too: rewriting it afterwards breaks the chain at that row.
		const e = { mise_ref: 't1:1', decision: 'a_verifier' as const, motif: 'saisie', prev_hash: prev, cas: 'conflit', avis: 'a_verifier' as const };
		rows.push({ ...e, hash: await entryHash(e) });
		expect(await firstBroken(rows)).toBe(-1);
		rows[2].avis = 'acceptee';
		expect(await firstBroken(rows)).toBe(2);
		rows[2].avis = 'a_verifier';
		rows[0].motif = 'autre';
		expect(await firstBroken(rows)).toBe(0);
	});
});
