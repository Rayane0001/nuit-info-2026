/** Four animals, each with its own chance and the odds that go with it (stake included). */
export const ANIMAUX = [
	{ id: 'cheval', nom: 'Cheval', robe: 'bai', chance: 0.36, cote: 2.5 },
	{ id: 'levrier', nom: 'Lévrier', robe: 'gris', chance: 0.3, cote: 3 },
	{ id: 'lievre', nom: 'Lièvre', robe: 'fauve', chance: 0.22, cote: 4 },
	{ id: 'tortue', nom: 'Tortue', robe: 'verte', chance: 0.12, cote: 8 }
] as const;
export type Animal = (typeof ANIMAUX)[number];

/** The finishing order, first to last: each place is drawn among those still running, by their chances. */
export function courir(random: () => number): number[] {
	const left = ANIMAUX.map((_, i) => i);
	const ordre: number[] = [];
	while (left.length) {
		let roll = random() * left.reduce((sum, i) => sum + ANIMAUX[i].chance, 0);
		const at = left.findIndex((i) => (roll -= ANIMAUX[i].chance) < 0);
		ordre.push(...left.splice(at < 0 ? left.length - 1 : at, 1));
	}
	return ordre;
}

/** A bet on the winner only. */
export const rend = (choix: number, ordre: number[]) => (ordre[0] === choix ? ANIMAUX[choix].cote : 0);
