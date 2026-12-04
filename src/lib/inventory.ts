import { exhibits, plaques, type Exhibit, type Plaque } from '#lib/collection.ts';

/** One object of the scattered collection: a real achievement (with its cartel) or a past Nuit de l'Info (with its plaque). */
export type Card = { id: string; year: number; title: string } & ({ kind: 'reussite'; exhibit: Exhibit } | { kind: 'nuit'; plaque: Plaque });

export const ROUND = 8;
/** Time for the ink of one card to drain; a judge who does nothing still sees the round end. */
export const CARD_MS = 12_000;

const nuit = (p: Plaque): Card => ({ id: `nuit-${p.year}`, year: p.year, title: `« ${p.subject} »`, kind: 'nuit', plaque: p });
const reussites: Card[] = exhibits.map((e) => ({ id: e.id, year: Number(e.betWon.slice(-4)), title: e.title, kind: 'reussite', exhibit: e }));
const nuits = plaques.filter((p) => p.year > 2007 && p.year < 2026).map(nuit);

/** The corridor's two ends, already in place: the first Nuit (2007) and tonight's (2026). */
export const anchors: Card[] = [nuit(plaques[0]), nuit(plaques.at(-1)!)];

function shuffle<T>(items: T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** Half achievements, half Nuits, in random order. */
export const deal = (random = Math.random): Card[] =>
	shuffle([...shuffle(reussites, random).slice(0, ROUND / 2), ...shuffle(nuits, random).slice(0, ROUND / 2)], random);

/** Gap g sits between timeline[g - 1] and timeline[g]; a tie with a neighbour's year is right. */
export function fits(timeline: Card[], gap: number, card: Card): boolean {
	const left = timeline[gap - 1];
	const right = timeline[gap];
	return (!left || left.year <= card.year) && (!right || card.year <= right.year);
}

/** Where the card truly belongs, whatever gap the visitor chose. */
export function insert(timeline: Card[], card: Card): Card[] {
	const i = timeline.findIndex((c) => c.year > card.year);
	return i < 0 ? [...timeline, card] : timeline.toSpliced(i, 0, card);
}

export const shareText = (results: boolean[]) =>
	`Inventaire avant oubli · ${results.filter(Boolean).length}/${results.length}\n${results.map((ok) => (ok ? '■' : '□')).join('')}\nNuit de l'Info 2026`;

/** The gaps open for this card: the right one and up to n - 1 decoys, so every turn stays a quick, fair choice however long the timeline grows. */
export function choices(timeline: Card[], card: Card, n = 3, random = Math.random): number[] {
	const gaps = Array.from({ length: timeline.length - 1 }, (_, i) => i + 1);
	const right = gaps.find((g) => fits(timeline, g, card));
	if (right === undefined) throw new Error(`Aucune place pour ${card.id} (${card.year}) : la frise doit être bornée par 2007 et 2026.`);
	return [right, ...shuffle(gaps.filter((g) => g !== right), random).slice(0, n - 1)].sort((a, b) => a - b);
}
