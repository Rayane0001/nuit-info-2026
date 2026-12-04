/** A three-reel slot machine with the symbols everyone knows. */
export const SYMBOLES = ['sept', 'bar', 'cloche', 'citron', 'cerise'] as const;
export type Symbole = (typeof SYMBOLES)[number];
export const NOM: Record<Symbole, string> = { sept: '7', bar: 'BAR', cloche: 'Cloche', citron: 'Citron', cerise: 'Cerise' };

/** The same strip on each reel, 20 stops: 2 sevens, 3 bars, 4 bells, 5 lemons, 6 cherries, spread so that neighbours differ. */
export const BANDE: Symbole[] = ['cerise', 'citron', 'cloche', 'cerise', 'bar', 'citron', 'cerise', 'sept', 'cloche', 'citron', 'cerise', 'bar', 'cloche', 'citron', 'cerise', 'sept', 'cloche', 'citron', 'bar', 'cerise'];

/** Three of a kind, stake included. */
export const GAINS: Record<Symbole, number> = { sept: 100, bar: 30, cloche: 15, citron: 8, cerise: 5 };
/** Exactly two cherries, anywhere on the line. */
export const DEUX_CERISES = 2;

export const tirer = (random: () => number) => [0, 1, 2].map(() => Math.floor(random() * BANDE.length));
export const ligne = (arrets: number[]) => arrets.map((stop) => BANDE[stop]);

/** What the line gives back per jeton staked. Nothing below the stake is ever paid: a win is always a real gain. */
export function rend(line: Symbole[]): number {
	if (line.every((s) => s === line[0])) return GAINS[line[0]];
	return line.filter((s) => s === 'cerise').length === 2 ? DEUX_CERISES : 0;
}

/** The first two reels agree: the third one is worth watching. */
export const suspense = (line: Symbole[]) => line[0] === line[1];
