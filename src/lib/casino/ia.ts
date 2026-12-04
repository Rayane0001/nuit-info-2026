import { rng } from '#lib/roulette.ts';
import { banqueTire, conseil, naturel, rend as rendMain, sabot, saute, valeur, type Carte, type Coup } from './blackjack.ts';
import { ANIMAUX } from './course.ts';
import { BANDE, rend as rendLigne } from './rouleaux.ts';

/**
 * The AI of the room is a calculator, not a talker: every figure it gives is worked out from the rules of the table
 * (chances, payouts, the pile and the price to reach), so it cannot make one up.
 * A `Pari` is one way to stake: each result of a coup, its chance, and its net gain per jeton staked (−1: the stake is lost).
 */
export type Pari = { nom: string; issues: [chance: number, net: number][] };
export type Table = 'roulette' | 'machine' | 'course' | 'blackjack';

const fr = (n: number, digits = 1) => String(Number(n.toFixed(digits))).replace('.', ',');
/** What the house keeps out of each jeton staked. */
export const garde = (pari: Pari) => -pari.issues.reduce((sum, [chance, net]) => sum + chance * net, 0);

/** Every line the three reels can show, counted: the machine's real distribution. */
function machine(): Pari {
	const count = new Map<number, number>();
	for (const a of BANDE) for (const b of BANDE) for (const c of BANDE) count.set(rendLigne([a, b, c]) - 1, (count.get(rendLigne([a, b, c]) - 1) ?? 0) + 1);
	return { nom: 'la ligne du milieu', issues: [...count].map(([net, n]) => [n / BANDE.length ** 3, net]) };
}

/** The table's own rules played with the advised coup, hand after hand: what a hand gives per jeton staked, doubling included. */
export function mesurer(hands: number): Pari {
	const random = rng(21);
	let shoe: Carte[] = [];
	const pioche = () => (shoe.length < 20 ? (shoe = sabot(random)) : shoe).pop()!;
	const count = new Map<number, number>();
	for (let i = 0; i < hands; i++) {
		const [joueur, banque] = [[pioche(), pioche()], [pioche(), pioche()]];
		let mise = 1;
		if (!naturel(joueur) && !naturel(banque)) {
			for (;;) {
				const { coup } = conseil(joueur, banque[0], joueur.length === 2);
				if (coup === 'rester') break;
				if (coup === 'doubler') mise = 2;
				joueur.push(pioche());
				if (coup === 'doubler' || valeur(joueur).total >= 21) break;
			}
			if (!saute(joueur)) while (banqueTire(banque)) banque.push(pioche());
		}
		const net = mise * (rendMain(joueur, banque) - 1);
		count.set(net, (count.get(net) ?? 0) + 1);
	}
	return { nom: 'la main, jouée avec le conseil', issues: [...count].map(([net, n]) => [n / hands, net]) };
}
/** `mesurer` over three million hands, kept here so the advice does not wait for them; a test measures again and compares. */
const BLACKJACK: Pari = { nom: 'la main, jouée avec le conseil', issues: [[0.0387, -2], [0.4445, -1], [0.0849, 0], [0.3316, 1], [0.0452, 1.5], [0.0551, 2]] };

const built: Partial<Record<Table, Pari[]>> = {};
/** The ways to stake at each table. */
export function paris(table: Table): Pari[] {
	return (built[table] ??=
		table === 'roulette'
			? [
					{ nom: 'une chance simple (Rouge, Noir, Pair, Impair, 1 à 18 ou 19 à 36)', issues: [[18 / 37, 1], [19 / 37, -1]] },
					{ nom: 'un seul numéro', issues: [[1 / 37, 35], [36 / 37, -1]] }
				]
			: table === 'course'
				? ANIMAUX.map((a, i) => ({ nom: `le n° ${i + 1}, ${a.nom}`, issues: [[a.chance, a.cote - 1], [1 - a.chance, -1]] }))
				: [table === 'machine' ? machine() : BLACKJACK]);
}

/**
 * The chance to bring `pile` up to `cible` before it is gone, staking `mise` on `pari` coup after coup (all that is left when less is left).
 * The piles are followed exactly, a few hundred steps of pile at a time; `indecis` is what is still playing when the count stops.
 */
export function atteindre(pile: number, cible: number, mise: number, pari: Pari): { atteint: number; indecis: number } {
	if (pile >= cible) return { atteint: 1, indecis: 0 };
	const pas = Math.max(1, cible / 300);
	const but = Math.ceil(cible / pas);
	let [masse, suite] = [new Float64Array(but + 1), new Float64Array(but + 1)];
	masse[Math.min(but - 1, Math.max(1, Math.round(pile / pas)))] = 1;
	let [atteint, vivant] = [0, 1];
	for (let coup = 0; coup < 600 && vivant > 0.002; coup++) {
		suite.fill(0);
		vivant = 0;
		for (let x = 1; x < but; x++) {
			if (masse[x] < 1e-9) continue;
			const stake = Math.min(mise / pas, x);
			for (const [chance, net] of pari.issues) {
				// A result that falls between two steps of pile is shared between them: nothing is rounded one way.
				const y = x + stake * net;
				const low = Math.floor(y);
				for (let side = 0; side < 2; side++) {
					const m = masse[x] * chance * (side ? y - low : 1 - (y - low));
					const to = low + side;
					if (to >= but) atteint += m;
					else if (to > 0 && m) {
						suite[to] += m;
						vivant += m;
					}
				}
			}
		}
		[masse, suite] = [suite, masse];
	}
	return { atteint, indecis: vivant };
}

export type Avis = { pari: Pari; mise: number; chance: number };
const gagnant = (pari: Pari) => pari.issues.reduce((sum, [chance, net]) => sum + (net > 0 ? chance : 0), 0);
/**
 * The most the AI ever advises on one coup: a quarter of the pile. Staking everything does reach the price most often,
 * but one loss ends the evening: advice must leave the visitor at the table after a bad coup, and after three.
 */
export const plafond = (pile: number) => Math.max(1, Math.floor(pile / 4));
const JETONS = [1, 5, 10, 25, 50, 100, 250, 500, 1000];
/**
 * Among round stakes under the `plafond` and, for a bet that pays about even, just what one win still needs:
 * the stake and the bet that reach the price most often. Within a chance and a half in a hundred of the best,
 * the bet that wins most often is preferred, then the smaller stake: advice a visitor can follow without a hundred coups.
 */
export function meilleur(pile: number, cible: number, choix: Pari[]): Avis {
	if (pile < 1) throw new Error(`Aucune mise possible avec une pile de ${pile}`);
	const tous: Avis[] = [];
	for (const pari of choix) {
		const top = Math.max(...pari.issues.map(([, net]) => net));
		const stakes = [...JETONS, ...(top <= 2 ? [Math.ceil((cible - pile) / top)] : [])];
		for (const mise of new Set(stakes.filter((m) => m >= 1 && m <= plafond(pile)))) tous.push({ pari, mise, chance: atteindre(pile, cible, mise, pari).atteint });
	}
	const top = Math.max(...tous.map((a) => a.chance));
	return tous.filter((a) => a.chance > top - 0.015).sort((a, b) => gagnant(b.pari) - gagnant(a.pari) || a.mise - b.mise)[0];
}

const sur100 = (chance: number) => (chance < 0.01 ? "moins d'une chance sur 100" : `environ ${Math.round(chance * 100)} chance${Math.round(chance * 100) > 1 ? 's' : ''} sur 100`);

/**
 * What the AI says about the stake at a table. `cible`: the price of the Gardien's next duel, nothing once every memory is bought back.
 * Below the price it names the stake that gets there most often, and compares it with the stake in hand.
 */
export function conseiller(table: Table, { pile, mise, cible }: { pile: number; mise: number; cible: number | null }): string {
	const choix = paris(table);
	const doux = choix.reduce((a, b) => (garde(b) < garde(a) ? b : a));
	const cout = `la maison garde ${fr(garde(doux) * 100)} jetons sur 100 misés`;
	if (pile < 1) return "L'IA : plus un jeton à miser.";
	if (cible === null) return `L'IA : il n'y a plus rien à racheter. Pour jouer longtemps, misez petit sur ${doux.nom} : ${cout}, soit ${fr(5 * garde(doux), 2)} jeton par coup à 5.`;
	if (pile >= cible) return `L'IA : vous avez les ${cible} jetons du Gardien. Chaque coup de plus ici vous coûte en moyenne ${fr(mise * garde(doux), 2)} jeton à ${mise} la mise (${cout}). Le mieux est d'aller le défier.`;
	const avis = meilleur(pile, cible, choix);
	const tenue = Math.min(mise, pile);
	// The stake in hand is compared with the advice: by its chances when it is a careful one, by how fast it empties the pile when it is not.
	const pertes = Math.ceil(pile / tenue);
	const compare =
		tenue === avis.mise
			? '.'
			: tenue > plafond(pile)
				? `. À ${tenue} la mise, ${pertes > 1 ? `${pertes} pertes de suite` : 'une seule perte'} et la pile est vide.`
				: `, contre ${sur100(atteindre(pile, cible, tenue, avis.pari).atteint).replace('environ ', '')} à ${tenue} la mise.`;
	const ailleurs = table === 'blackjack' ? '' : ` ; au blackjack bien joué, ${fr(garde(BLACKJACK) * 100)}`;
	return `L'IA conseille : ${avis.mise} jeton${avis.mise > 1 ? 's' : ''} sur ${avis.pari.nom}. Il vous manque ${cible - pile} jetons : à cette mise, ${sur100(avis.chance)} d'y arriver avant zéro${compare} Jamais plus du quart de la pile sur un coup : une perte vous laisse de quoi rejouer. Ici ${cout}${ailleurs}.`;
}

// The duel: the Gardien sees the visitor's total and draws until it is ahead. Every card to come is weighed, to the end of the hand.
const CARDS = [11, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10];
const add = (total: number, soft: boolean, card: number): [number, boolean] => {
	let [t, aces] = [total + card, Number(soft) + Number(card === 11)];
	while (t > 21 && aces) {
		t -= 10;
		aces--;
	}
	return [t, aces > 0];
};
/** What standing on `target` is worth, from −1 to 1, when the Gardien holds `total`: it wins by passing the target, loses by going over 21, and an equal total is played again. */
function gardien(total: number, soft: boolean, target: number, memo: Map<string, number>): number {
	if (total > 21) return 1;
	if (total >= target) return total > target ? -1 : 0;
	const key = `${total}${soft}${target}`;
	if (!memo.has(key)) memo.set(key, CARDS.reduce((sum, card) => sum + gardien(...add(total, soft, card), target, memo), 0) / CARDS.length);
	return memo.get(key)!;
}

/** Against the Gardien: stand or draw, whichever wins more often with the card it shows, and the figure that says so. */
export function conseilDuel(main: Carte[], visible: Carte): { coup: Coup; pourquoi: string } {
	const memo = new Map<string, number>();
	const up = add(0, false, visible.rang === 1 ? 11 : Math.min(10, visible.rang));
	// Its hidden card is any card: the hand it will play starts one card after the one it shows.
	const rester = (total: number) => CARDS.reduce((sum, card) => sum + gardien(...add(...up, card), total, memo), 0) / CARDS.length;
	const best = new Map<string, number>();
	const jouer = (total: number, soft: boolean): number => {
		if (total > 21) return -1;
		const key = `${total}${soft}`;
		if (!best.has(key)) best.set(key, Math.max(rester(total), total >= 21 ? -1 : tirer(total, soft)));
		return best.get(key)!;
	};
	const tirer = (total: number, soft: boolean): number => CARDS.reduce((sum, card) => sum + jouer(...add(total, soft, card)), 0) / CARDS.length;
	const { total, souple } = valeur(main);
	const [stand, draw] = [rester(total), total >= 21 ? -1 : tirer(total, souple)];
	// From −1 to 1 into manches won out of 100, the replayed ones shared.
	const gagne = (value: number) => Math.round((value + 1) * 50);
	return draw > stand
		? { coup: 'tirer', pourquoi: `Rester à ${total} ne gagne que ${gagne(stand)} manches sur 100 : le Gardien n'a qu'à vous dépasser. En tirant, ${gagne(draw)}.` }
		: { coup: 'rester', pourquoi: `À ${total}, le Gardien doit vous dépasser et saute souvent : ${gagne(stand)} manches gagnées sur 100, contre ${gagne(draw)} en tirant.` };
}

/** One coup of the journal: the stake, and what came back. */
export type Coupe = { mise: number; rendu: number };
/** The martingale, caught as it happens: three stakes in a row, each raised after a loss. */
export const martingale = (journal: Coupe[]) => {
	const [a, b, c] = journal.slice(-3);
	return !!c && a.rendu < a.mise && b.rendu < b.mise && b.mise > a.mise && c.mise > b.mise;
};
