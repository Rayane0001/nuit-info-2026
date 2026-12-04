import { describe, expect, it } from 'vitest';
import { brief, colorTheme, inventedNumbers, layout, levelGap, normalize, sizeForHeight, type Raw } from '#lib/boutique.ts';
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

	it('extracts multi-photo galleries, clean specs, weights per size, load limit and referenced accessories', () => {
		const bike = bySlug('velo-gravel');
		expect(bike.brand).toBe('VAN RYSEL');
		expect(bike.models[0].images.length).toBe(6);
		expect(bike.specs.some((s) => /non concerné/i.test(s.value))).toBe(false);
		expect(bike.sizeWeights.S).toBe('10,70 kg');
		expect(bike.maxLoadKg).toBe(110);
		expect(bike.accessories.some((a) => a.ref === '8486947')).toBe(true);
		expect(bike.maintenance).toMatch(/chiffon sec/);

		const socks = bySlug('chaussettes');
		expect(socks.models[0].images.length).toBeGreaterThan(3);
		expect(socks.specs.some((s) => s.label === 'matière principale' && s.value === 'coton')).toBe(true);
		expect(socks.maxLoadKg).toBeNull();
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

	it('derives accurate same-hue themes: white stays white/neutral (never red), black goes dark, colours keep their hue', () => {
		const white = colorTheme('#FFFFFF');
		expect(white.tone).toBe('light');
		expect(white.surface).toBe('#FFFFFF');
		expect(white.accent).not.toMatch(/vermilion|c9332b/i);

		const offWhite = colorTheme('#F7F7FF');
		expect(offWhite.tone).toBe('light');
		expect(offWhite.surface).toBe('#F7F7FF');

		const black = colorTheme('#000000');
		expect(black.tone).toBe('dark');
		expect(black.ink).toBe('#f5f0e6');

		const smoky = colorTheme('#2C2B2E');
		expect(smoky.tone).toBe('dark');
		expect(smoky.surface).toBe('#2C2B2E');

		const blue = colorTheme('#1e4d8c');
		expect(blue.tone).toBe('color');
		expect(blue.border).toBe('#1e4d8c');
	});
});

function files(slug: string): Raw {
	return import.meta.glob<Raw>('/src/data/decathlon/*.json', { eager: true, import: 'default' })[`/src/data/decathlon/${slug}.json`];
}
