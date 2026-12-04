import { describe, expect, it } from 'vitest';
import { DIZAINES, MAX_PER_TOUR, POCKETS, QUINTES, TOURS, ZERO, ZONES, aiZone, colourOf, covers, deck, draw, label, pays, place, recorded, settle, staked, summary, take, type Tour } from './roulette';

const mat = ZONES.filter((z) => !z.startsWith('ia:'));
const guess = (annee: number | null, confiance: number) => ({ annee, confiance, phrase: '…' });

describe('roulette mat', () => {
	it('has 41 pockets: a colourless zero, 20 written years, 20 years to write', () => {
		expect(POCKETS).toHaveLength(41);
		expect(colourOf(ZERO)).toBeNull();
		expect(POCKETS.filter((y) => colourOf(y) === 'passe')).toHaveLength(20);
		expect(POCKETS.filter((y) => colourOf(y) === 'futur')).toHaveLength(20);
	});

	it('covers every year with exactly one plein, one quinte, one dizaine and one colour; the zero with its plein only', () => {
		for (const year of POCKETS) {
			const hit = mat.filter((z) => covers(z, year)).map((z) => z.split(':')[0]);
			expect(hit.sort()).toEqual(year === ZERO ? ['plein'] : ['couleur', 'dizaine', 'plein', 'quinte']);
		}
	});

	it('pays 40 ÷ years covered, so no zone beats another and the zero is the only house edge', () => {
		for (const zone of mat) {
			const covered = POCKETS.filter((y) => covers(zone, y)).length;
			expect(pays(zone) * covered).toBe(40);
		}
		expect(pays('ia:oui')).toBe(2);
	});

	it('refuses a zone that is not on the mat', () => {
		expect(() => covers('plein:1999', 2021)).toThrow('Unknown zone');
		expect(() => place({}, 'quinte:2008', 6)).toThrow('Unknown zone');
	});

	it('labels zones for the visitor', () => {
		expect(label('plein:2021')).toBe('2021');
		expect(label('quinte:2017')).toBe('2017 — 2021');
		expect(label('dizaine:2037')).toBe('2037 — 2046');
		expect(label('couleur:futur')).toBe('Futur');
	});
});

describe('bets', () => {
	it('never stakes more than three jetons a tour, nor more than the pile', () => {
		let bets = {};
		for (const zone of ['plein:2021', 'plein:2021', 'couleur:passe', 'ia:oui']) bets = place(bets, zone, 6);
		expect(bets).toEqual({ 'plein:2021': 2, 'couleur:passe': 1 });
		expect(staked(bets)).toBe(MAX_PER_TOUR);
		expect(staked(place(place({}, 'plein:2021', 1), 'plein:2022', 1))).toBe(1);
	});

	it('takes jetons back one at a time', () => {
		expect(take({ 'plein:2021': 2 }, 'plein:2021')).toEqual({ 'plein:2021': 1 });
		expect(take({ 'plein:2021': 1 }, 'plein:2021')).toEqual({});
		expect(take({}, 'plein:2021')).toEqual({});
	});

	it('hands back stake × multiplier on the true year, nothing elsewhere', () => {
		expect(settle({ 'plein:2021': 1 }, 2021, null)).toBe(40);
		expect(settle({ 'quinte:2017': 2, 'dizaine:2017': 1, 'couleur:passe': 1 }, 2021, null)).toBe(16 + 4 + 2);
		expect(settle({ 'plein:2020': 1, 'couleur:futur': 2 }, 2021, null)).toBe(0);
		expect(settle({ 'couleur:passe': 3 }, ZERO, null)).toBe(0);
	});

	it('settles the side bet on the AI: doubled when right, returned when the AI gave no year', () => {
		expect(settle({ 'ia:oui': 2 }, 2021, true)).toBe(4);
		expect(settle({ 'ia:oui': 2 }, 2021, false)).toBe(0);
		expect(settle({ 'ia:non': 1 }, 2021, false)).toBe(2);
		expect(settle({ 'ia:non': 1 }, 2021, null)).toBe(1);
	});
});

describe('the AI at the table', () => {
	it('bets narrower the surer it says it is', () => {
		expect(aiZone(guess(2021, 90))).toBe('plein:2021');
		expect(aiZone(guess(2021, 89))).toBe('quinte:2017');
		expect(aiZone(guess(2026, 70))).toBe('quinte:2022');
		expect(aiZone(guess(2009, 60))).toBe('dizaine:2007');
		expect(aiZone(guess(2020, 35))).toBe('couleur:passe');
		expect(aiZone(guess(2040, 0))).toBe('couleur:futur');
	});

	it('can only reach the zero with a plein, and passes without a year on the mat', () => {
		expect(aiZone(guess(ZERO, 20))).toBe(`plein:${ZERO}`);
		expect(aiZone(guess(null, 10))).toBeNull();
		expect(aiZone(guess(1998, 95))).toBeNull();
	});

	it('always bets on a zone that covers its own year', () => {
		for (const year of POCKETS) for (let c = 0; c <= 100; c += 5) expect(covers(aiZone(guess(year, c))!, year)).toBe(true);
	});
});

describe('deck and deals', () => {
	it('deals the collection: 12 written years, the zero among them, and 7 memories, each on the mat', () => {
		expect(deck).toHaveLength(19);
		expect(new Set(deck.map((c) => c.id)).size).toBe(19);
		expect(deck.filter((c) => c.kind === 'souvenir')).toHaveLength(7);
		expect(deck.filter((c) => c.year === ZERO).map((c) => c.id)).toEqual(['new-horizons']);
		for (const c of deck) {
			expect(POCKETS).toContain(c.year);
			expect(colourOf(c.year)).toBe(c.year === ZERO ? null : c.kind === 'souvenir' ? 'futur' : 'passe');
			expect(c.source).toMatch(/^https:\/\/\S+$/);
		}
	});

	it('never prints a year in an énoncé', () => {
		for (const c of deck) expect(c.title).not.toMatch(/\d{4}/);
	});

	it('keeps one recorded blind answer per card', () => {
		for (const c of deck) expect(recorded(c.id).phrase.length).toBeGreaterThan(0);
		expect(() => recorded('inconnue')).toThrow('No recorded answer');
	});

	it('replays a numbered deal card for card: five distinct cards, three written years and two memories', () => {
		for (let seed = 1; seed <= 300; seed++) {
			const cards = draw(seed);
			expect(cards.map((c) => c.id)).toEqual(draw(seed).map((c) => c.id));
			expect(new Set(cards.map((c) => c.id)).size).toBe(TOURS);
			expect(cards.filter((c) => c.kind === 'souvenir')).toHaveLength(2);
		}
		expect(draw(1).map((c) => c.id)).not.toEqual(draw(2).map((c) => c.id));
	});

	it('quintes and dizaines tile the forty years', () => {
		expect(QUINTES.flatMap((y) => POCKETS.filter((p) => covers(`quinte:${y}`, p)))).toEqual(POCKETS.slice(1));
		expect(DIZAINES.flatMap((y) => POCKETS.filter((p) => covers(`dizaine:${y}`, p)))).toEqual(POCKETS.slice(1));
	});
});

describe('summary', () => {
	it('measures what the AI announced against what it got, on the tours played', () => {
		const tour = (id: string): Tour => ({ card: deck.find((c) => c.id === id)!, guess: recorded(id), bets: {}, back: 0 });
		expect(summary(['plomb', 'enzyme-pet', 'nanofils', 'toit', 'glacier'].map(tour))).toEqual({ dated: 2, exact: 1, confidence: 63, passed: 3, passedOnFuture: 2, future: 2 });
		expect(summary([]).confidence).toBeNull();
	});
});
