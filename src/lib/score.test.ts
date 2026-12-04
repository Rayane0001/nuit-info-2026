import { describe, expect, it } from 'vitest';
import { tally } from '#lib/ledger.ts';
import { gain, rank, verdict } from '#lib/score.ts';

const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
// 30 mises: a is the crowd's favourite, g is almost forgotten.
const t = tally([{ memory: 'a', source: 'humain', n: 15 }, { memory: 'b', source: 'humain', n: 6 }, { memory: 'c', source: 'ia', n: 5 }, { memory: 'd', source: 'humain', n: 3 }, { memory: 'g', source: 'humain', n: 1 }], ids);

describe('score', () => {
	it('pays Σ jetons × cote, and nothing while cotes are not established', () => {
		expect(gain({ a: 2, g: 1 }, t)).toBeCloseTo(2 * 2 + 30);
		expect(gain({ a: 3 }, tally([{ memory: 'a', source: 'humain', n: 3 }], ids))).toBeNull();
	});

	it('reads a title from where the jetons went', () => {
		expect(verdict({}, t).title).toBe('Spectateur');
		expect(verdict({ g: 3 }, t).title).toBe('Tapis');
		expect(verdict({ d: 1, g: 2 }, t).title).toBe('Visionnaire');
		expect(verdict({ a: 1, b: 1, c: 1 }, t).title).toBe('Prudent');
		expect(verdict({ a: 2, b: 1 }, t).title).toBe('Dans le courant');
	});

	it('ranks the inventory by objects placed at their date', () => {
		const run = (ok: number) => Array.from({ length: 8 }, (_, i) => i < ok);
		expect([8, 6, 4, 3].map((n) => rank(run(n)).title)).toEqual(['Conservateur en chef', 'Archiviste', 'Apprenti du musée', 'Visiteur distrait']);
	});
});
