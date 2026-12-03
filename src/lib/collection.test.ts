import { describe, expect, it } from 'vitest';
import { bluff, exhibits, futureYears, injection, line, memories, plaques } from './collection';

const isUrl = (s: string) => /^https:\/\/\S+$/.test(s);

describe('collection', () => {
	it('keeps the corridor to 6 real exhibits and 7 memories', () => {
		expect(exhibits).toHaveLength(6);
		expect(memories).toHaveLength(7);
	});

	it('has one engraved plaque per Nuit, 2007 → 2026', () => {
		expect(plaques.map((p) => p.year)).toEqual(Array.from({ length: 20 }, (_, i) => 2007 + i));
	});

	it('engraves each memory on a distinct future plaque', () => {
		const years = memories.map((m) => m.year);
		expect(new Set(years).size).toBe(7);
		for (const y of years) expect(futureYears).toContain(y);
	});

	it('mirrors only existing exhibits or the line', () => {
		const ids = new Set([...exhibits.map((e) => e.id), 'line']);
		for (const m of memories) if (m.mirror) expect(ids).toContain(m.mirror);
	});

	// Red until every real fact has a checked URL: never ship an unsourced fact.
	it('sources every real fact', () => {
		const real = [...exhibits, line, ...memories.map((m) => ({ ...m.dejaEnCours, id: m.id })), ...bluff, injection];
		const missing = real.filter((r) => !isUrl(r.source)).map((r) => ('id' in r ? r.id : r.text));
		expect(missing).toEqual([]);
	});
});
