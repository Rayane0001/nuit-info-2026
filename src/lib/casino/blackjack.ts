import { shuffle } from '#lib/roulette.ts';

/** `rang` 1 (ace) to 13 (king); `enseigne` 0 to 3: spades, hearts, diamonds, clubs. */
export type Carte = { rang: number; enseigne: number };
export const ENSEIGNES = ['♠', '♥', '♦', '♣'];
const RANGS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
export const rang = (c: Carte) => RANGS[c.rang];
export const lire = (c: Carte) => `${rang(c)}${ENSEIGNES[c.enseigne]}`;

/** Four decks shuffled together, as at a casino table. */
export const sabot = (random: () => number, paquets = 4): Carte[] =>
	shuffle(
		Array.from({ length: paquets * 52 }, (_, i) => ({ rang: (i % 13) + 1, enseigne: Math.floor(i / 13) % 4 })),
		random
	);

const points = (c: Carte) => (c.rang === 1 ? 11 : Math.min(10, c.rang));
/** The best total of a hand; `souple` while an ace still counts 11. */
export function valeur(main: Carte[]): { total: number; souple: boolean } {
	let total = main.reduce((sum, c) => sum + points(c), 0);
	let aces = main.filter((c) => c.rang === 1).length;
	while (total > 21 && aces) {
		total -= 10;
		aces--;
	}
	return { total, souple: aces > 0 };
}
export const saute = (main: Carte[]) => valeur(main).total > 21;
export const naturel = (main: Carte[]) => main.length === 2 && valeur(main).total === 21;

/** The bank has no choice: it draws up to 16, and on a soft 17. */
export function banqueTire(main: Carte[]): boolean {
	const { total, souple } = valeur(main);
	return total < 17 || (total === 17 && souple);
}
/** The Gardien sees the visitor's hand: it draws until it is ahead, and stops the moment it is. */
export const gardienTire = (main: Carte[], joueur: Carte[]) => !saute(joueur) && valeur(main).total < valeur(joueur).total;

export type Coup = 'tirer' | 'rester' | 'doubler';
export const COUPS: Record<Coup, string> = { tirer: 'Tirer', rester: 'Rester', doubler: 'Doubler' };

/**
 * Basic strategy, four to eight decks, bank drawing on soft 17, without splits or surrender
 * (chart: https://en.wikipedia.org/wiki/Blackjack#Basic_strategy). When doubling is not allowed
 * the chart falls back to drawing, except on a soft 18 or 19, where it stands.
 */
export function conseil(main: Carte[], visible: Carte, peutDoubler: boolean): { coup: Coup; pourquoi: string } {
	const { total, souple } = valeur(main);
	const up = points(visible);
	const faible = up >= 2 && up <= 6;
	const montre = visible.rang === 1 ? 'un as' : `un ${Math.min(10, visible.rang)}`;
	const dit = (coup: Coup, pourquoi: string) => ({ coup, pourquoi });
	const double = (sinon: Coup) => (peutDoubler ? dit('doubler', `${total} contre ${montre} : la banque est en difficulté, c'est le moment de doubler.`) : dit(sinon, sinon === 'tirer' ? `${total} contre ${montre} : on améliore la main.` : `${total} contre ${montre} : la main est déjà bonne.`));
	const tire = () => dit('tirer', total <= 11 && !souple ? `${total} : aucune carte ne peut vous faire sauter.` : souple ? `${total} avec un as : il se replie sur 1, on ne peut pas sauter.` : `${total} contre ${montre} : rester perd le plus souvent.`);
	const reste = () => dit('rester', total >= 17 ? `${total} : la main est faite, on ne touche plus.` : `La banque montre ${montre} : elle saute souvent, on la laisse tirer.`);

	if (souple) {
		if (total >= 20) return reste();
		if (total === 19) return up === 6 ? double('rester') : reste();
		if (total === 18) return faible ? double('rester') : up <= 8 ? reste() : tire();
		if (total === 17) return up >= 3 && up <= 6 ? double('tirer') : tire();
		if (total >= 15) return up >= 4 && up <= 6 ? double('tirer') : tire();
		return up === 5 || up === 6 ? double('tirer') : tire();
	}
	if (total >= 17) return reste();
	if (total >= 13) return faible ? reste() : tire();
	if (total === 12) return up >= 4 && up <= 6 ? reste() : tire();
	if (total === 11) return double('tirer');
	if (total === 10) return up <= 9 ? double('tirer') : tire();
	if (total === 9) return up >= 3 && up <= 6 ? double('tirer') : tire();
	return tire();
}

/** What a finished hand gives back per jeton staked: 2,5 on a natural, 2 on a win, 1 on a tie, nothing otherwise. */
export function rend(joueur: Carte[], banque: Carte[]): number {
	if (saute(joueur)) return 0;
	if (naturel(joueur)) return naturel(banque) ? 1 : 2.5;
	if (naturel(banque)) return 0;
	const [mine, theirs] = [valeur(joueur).total, valeur(banque).total];
	return theirs > 21 || mine > theirs ? 2 : mine === theirs ? 1 : 0;
}
