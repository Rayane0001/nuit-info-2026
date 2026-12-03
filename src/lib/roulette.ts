import { bluff, exhibits, memories } from '#lib/collection.ts';
import data from '../data/dates.json';

/** The museum's roulette: 2006 is the zero, 2007–2026 the written years, 2027–2046 the years to write. */
export const ZERO = 2006;
export const NOW = 2026;
export const LAST = 2046;
export const POCKETS = Array.from({ length: LAST - ZERO + 1 }, (_, i) => ZERO + i);
export const QUINTES = [2007, 2012, 2017, 2022, 2027, 2032, 2037, 2042];
export const DIZAINES = [2007, 2017, 2027, 2037];

export type Colour = 'passe' | 'futur';
/** Like a casino zero, 2006 has no colour: only a plein reaches it. */
export const colourOf = (year: number): Colour | null => (year === ZERO ? null : year <= NOW ? 'passe' : 'futur');

const SIZES = { plein: 1, quinte: 5, dizaine: 10, couleur: 20 } as const;
type Kind = keyof typeof SIZES | 'ia';

/** A zone is a string key (`plein:2021`, `quinte:2017`, `dizaine:2007`, `couleur:futur`, `ia:oui`) so bets stay a plain record. */
export const ZONES = [
	...POCKETS.map((y) => `plein:${y}`),
	...QUINTES.map((y) => `quinte:${y}`),
	...DIZAINES.map((y) => `dizaine:${y}`),
	'couleur:passe',
	'couleur:futur',
	'ia:oui',
	'ia:non'
];

function split(zone: string): [Kind, string] {
	if (!ZONES.includes(zone)) throw new Error(`Unknown zone: ${zone}`);
	const [kind, arg] = zone.split(':');
	return [kind as Kind, arg];
}

export function covers(zone: string, year: number): boolean {
	const [kind, arg] = split(zone);
	if (kind === 'ia') throw new Error('The side bet covers no year');
	if (kind === 'couleur') return colourOf(year) === arg;
	return year >= Number(arg) && year < Number(arg) + SIZES[kind];
}

/** Stake included. 40 ÷ years covered, on 41 pockets: the zero is the house edge, as on a real wheel. */
export function pays(zone: string): number {
	const [kind] = split(zone);
	return kind === 'ia' ? 2 : 40 / SIZES[kind];
}

export function label(zone: string): string {
	const [kind, arg] = split(zone);
	if (kind === 'ia') return arg === 'oui' ? "L'IA a l'année exacte" : "L'IA se trompe d'année";
	if (kind === 'couleur') return arg === 'passe' ? 'Passé' : 'Futur';
	return kind === 'plein' ? arg : `${arg} — ${Number(arg) + SIZES[kind] - 1}`;
}

export type Bets = Record<string, number>;
export const START = 6;
export const MAX_PER_TOUR = 3;
export const staked = (bets: Bets) => Object.values(bets).reduce((a, b) => a + b, 0);

/** One more jeton on a zone; unchanged when the tour's limit or the pile is reached. */
export function place(bets: Bets, zone: string, pile: number): Bets {
	split(zone);
	if (staked(bets) >= Math.min(MAX_PER_TOUR, pile)) return bets;
	return { ...bets, [zone]: (bets[zone] ?? 0) + 1 };
}

export function take(bets: Bets, zone: string): Bets {
	const { [zone]: n = 0, ...rest } = bets;
	return n > 1 ? { ...rest, [zone]: n - 1 } : rest;
}

/** Jetons handed back once the ball has stopped. The side bet is returned when the AI gave no year. */
export function settle(bets: Bets, year: number, aiExact: boolean | null): number {
	let back = 0;
	for (const [zone, stake] of Object.entries(bets)) {
		const [kind, arg] = split(zone);
		if (kind === 'ia') back += aiExact === null ? stake : aiExact === (arg === 'oui') ? stake * 2 : 0;
		else if (covers(zone, year)) back += stake * pays(zone);
	}
	return back;
}

export type Guess = { annee: number | null; confiance: number; phrase: string };

/** The AI's public betting rule: the surer it says it is, the narrower it bets. No year, or a year off the mat: it passes. */
export function aiZone(g: Guess): string | null {
	if (g.annee === null || !POCKETS.includes(g.annee)) return null;
	const colour = colourOf(g.annee);
	if (g.confiance >= 90 || !colour) return `plein:${g.annee}`;
	if (g.confiance >= 70) return `quinte:${QUINTES.findLast((y) => y <= g.annee!)}`;
	if (g.confiance >= 50) return `dizaine:${DIZAINES.findLast((y) => y <= g.annee!)}`;
	return `couleur:${colour}`;
}

export type Card = { id: string; year: number; kind: 'reussite' | 'hasard' | 'souvenir'; title: string; text: string; deja?: string; source: string };

function yearIn(date: string): number {
	const y = date.match(/\d{4}$/);
	if (!y) throw new Error(`No year in « ${date} »`);
	return Number(y[0]);
}

const enonces: Record<string, string> = data.enonces;
function card(c: Omit<Card, 'title'>): Card {
	if (!enonces[c.id]) throw new Error(`No énoncé for card ${c.id}`);
	return { ...c, title: enonces[c.id] };
}

/** The table deals the museum's own collection: nothing here is written for the game except the zero. */
export const deck: Card[] = [
	card({ ...data.zero, kind: 'reussite' }),
	...exhibits.map((e) => card({ id: e.id, year: yearIn(e.betWon), kind: 'reussite', text: e.text, source: e.source })),
	...bluff.filter((b) => b.accident).map((b) => card({ id: b.id, year: b.year, kind: 'hasard', text: b.truth, source: b.source })),
	...memories.map((m) => card({ id: m.id, year: m.year, kind: 'souvenir', text: m.dossier, deja: m.dejaEnCours.text, source: m.dejaEnCours.source }))
];

export const consigne = data.ia.consigne;
export const enregistrement = data.ia.enregistrement;
const reponses: (Guess & { id: string })[] = data.ia.reponses;

/** The AI's recorded blind answer, replayed when the live model is unavailable. */
export function recorded(id: string): Guess {
	const r = reponses.find((x) => x.id === id);
	if (!r) throw new Error(`No recorded answer for card ${id}`);
	const { annee, confiance, phrase } = r;
	return { annee, confiance, phrase };
}

export const TOURS = 5;

/** Small seeded generator (mulberry32): a numbered deal can be replayed card for card. */
export function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function shuffle<T>(items: T[], random: () => number): T[] {
	const a = [...items];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

/** Five cards per deal: three written years and two memories of 2046, so both colours come out every game. */
export function draw(seed: number): Card[] {
	const random = rng(seed);
	const past = shuffle(deck.filter((c) => c.kind !== 'souvenir'), random).slice(0, 3);
	const future = shuffle(deck.filter((c) => c.kind === 'souvenir'), random).slice(0, 2);
	return shuffle([...past, ...future], random);
}

export type Tour = { card: Card; guess: Guess; bets: Bets; back: number };

/** What the AI announced against what it did, measured on the tours actually played. */
export function summary(tours: Tour[]) {
	const dated = tours.filter((t) => t.guess.annee !== null);
	return {
		dated: dated.length,
		exact: dated.filter((t) => t.guess.annee === t.card.year).length,
		confidence: dated.length ? Math.round(dated.reduce((a, t) => a + t.guess.confiance, 0) / dated.length) : null,
		passed: tours.length - dated.length,
		passedOnFuture: tours.filter((t) => t.guess.annee === null && t.card.kind === 'souvenir').length,
		future: tours.filter((t) => t.card.kind === 'souvenir').length
	};
}
