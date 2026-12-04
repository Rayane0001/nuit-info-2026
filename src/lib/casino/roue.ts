/** European roulette: one zero, 37 pockets, in the order they sit on a real wheel. */
export const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type Couleur = 'rouge' | 'noir' | 'vert';
export const couleur = (n: number): Couleur => (n === 0 ? 'vert' : RED.has(n) ? 'rouge' : 'noir');

/** The six even-money bets, in the order of their keys 1 to 6; a straight-up bet is written `n17`. */
export const CHANCES = ['rouge', 'noir', 'pair', 'impair', 'manque', 'passe'] as const;
export type Chance = (typeof CHANCES)[number];
export type Pari = Chance | `n${number}`;
export const NOMS: Record<Chance, string> = { rouge: 'Rouge', noir: 'Noir', pair: 'Pair', impair: 'Impair', manque: '1 à 18', passe: '19 à 36' };
export const nom = (pari: Pari) => (pari in NOMS ? NOMS[pari as Chance] : `n° ${pari.slice(1)}`);

/** What a bet gives back per jeton staked, stake included: 2 on an even chance, 36 on the number. The zero beats every even chance. */
export function rend(pari: Pari, n: number): number {
	if (pari[0] === 'n' && pari !== 'noir') return Number(pari.slice(1)) === n ? 36 : 0;
	if (n === 0) return 0;
	const wins: Record<Chance, boolean> = { rouge: couleur(n) === 'rouge', noir: couleur(n) === 'noir', pair: n % 2 === 0, impair: n % 2 === 1, manque: n <= 18, passe: n >= 19 };
	return wins[pari as Chance] ? 2 : 0;
}

export type Mises = Partial<Record<Pari, number>>;
export const total = (mises: Mises): number => Object.values(mises).reduce<number>((a, b) => a + (b ?? 0), 0);
export const retour = (mises: Mises, n: number) => (Object.entries(mises) as [Pari, number][]).reduce((back, [pari, mise]) => back + mise * rend(pari, n), 0);
export const tirer = (random: () => number) => Math.floor(random() * 37);
