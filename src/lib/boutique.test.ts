import { describe, expect, it } from 'vitest';
import { brief, inventedNumbers, layout, levelGap, normalize, sizeForHeight, type Raw } from '#lib/boutique.ts';
import { catalogue } from '#lib/server/catalogue.ts';

const bySlug = (slug: string) => catalogue.find((p) => p.slug === slug)!;

it('reads the beginner brief as a sentence, without Decathlon’s capitals', () => {
	expect(brief(bySlug('chaussettes'), 'debutant')).toMatch(/^Conçu pour le joueur de tennis débutant souhaitant/);
	expect(brief(bySlug('velo-gravel'), 'debutant')).toMatch(/^Notre nouvelle gamme/);
});

describe('every product file', () => {
	it('loads both défi products', () => expect(catalogue.map((p) => p.slug).sort()).toEqual(['chaussettes', 'velo-gravel']));

	it.each(catalogue.map((p) => [p.slug, p] as const))('%s gets a shape where every module and omission is explained', (_, p) => {
		const shape = layout(p);
		expect(shape.modules.length).toBeGreaterThan(2);
		expect(shape.modules.length + shape.omitted.length).toBe(10);
		for (const m of [...shape.modules, ...shape.omitted]) expect(m.why.length).toBeGreaterThan(5);
		for (const level of ['debutant', 'pratiquant', 'expert'] as const) expect(brief(p, level).length).toBeGreaterThan(20);
	});
});

describe('opposite products, opposite pages', () => {
	it('the bike is a workshop sheet: height guide, load limit, repair; no carbon figure invented', () => {
		const shape = layout(bySlug('velo-gravel'));
		expect(shape.name).toBe('atelier');
		expect(shape.modules.map((m) => m.id)).toEqual(['promo', 'taille', 'limite', 'technique', 'reparer', 'entretien']);
		expect(shape.omitted.find((m) => m.id === 'climat')?.why).toMatch(/aucun chiffre inventé/);
	});

	it('the socks are a locker-room sheet: pack price, shoe sizes, carbon, sports', () => {
		const p = bySlug('chaussettes');
		expect(p.pack).toBe(3);
		expect(layout(p).name).toBe('vestiaire');
		expect(layout(p).modules.map((m) => m.id)).toEqual(['lot', 'pointure', 'terrains', 'climat', 'entretien']);
	});

	it('height → size follows the bike data, between sizes the smaller wins', () => {
		const p = bySlug('velo-gravel');
		expect(sizeForHeight(p, 170)).toBe('S');
		expect(sizeForHeight(p, 173)).toBe('S');
		expect(sizeForHeight(p, 140)).toBeNull();
	});

	it('levels: a beginner is warned on the « confirmé » bike, nobody on « tous niveaux » socks', () => {
		expect(levelGap(bySlug('velo-gravel'), 'debutant')).toMatch(/confirmé/);
		expect(levelGap(bySlug('velo-gravel'), 'expert')).toBeNull();
		expect(levelGap(bySlug('chaussettes'), 'debutant')).toBeNull();
	});
});

describe('trust boundary', () => {
	it('a product with only the required fields gets a minimal page, not a crash', () => {
		const minimal = { ...structuredClone(files('chaussettes')), climateImpactKgCO2e: null, sportDisciplines: [], careInstructions: [], careSymbols: [], structurationValues: [] } as Raw;
		const shape = layout(normalize(minimal, 'minimal'));
		expect(shape.modules.map((m) => m.id)).toEqual(['pointure']);
	});

	it('refuses a product without models', () => expect(() => normalize({ webLabel: 'x', models: [] } as unknown as Raw, 'vide')).toThrow(/models/));

	it('flags numbers the AI added', () => {
		expect(inventedNumbers('Lot de 3 paires, 40 °C', 'lot de 3 paires, lavage 40°C')).toEqual([]);
		expect(inventedNumbers('Dure 10 ans', 'garantie 2 ans')).toEqual(['10']);
	});
});

function files(slug: string): Raw {
	return import.meta.glob<Raw>('/src/data/decathlon/*.json', { eager: true, import: 'default' })[`/src/data/decathlon/${slug}.json`];
}
