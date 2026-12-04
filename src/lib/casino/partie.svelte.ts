import { rng } from '#lib/roulette.ts';
import { sound } from '#lib/sound.svelte.ts';
import { conseiller, martingale, type Coupe, type Table } from './ia.ts';
import type { Part } from './plan.ts';
import type { Salle } from './salle.ts';

export const START = 100;
/** The Gardien keeps three memories of 2046, dearer each time: the pile that opens its desk, and the hands to win there. */
export const DEFIS = [
	{ prix: 500, manches: 2 },
	{ prix: 2000, manches: 3 },
	{ prix: 5000, manches: 3 }
];
/** The jetons on offer; any whole stake the pile can pay may also be typed. */
export const MISES = [5, 10, 25, 50];
export const jetons = (n: number) => `${n} jeton${n > 1 ? 's' : ''}`;

/** How loudly a win is shown: five times the stake is a big one, twenty times a jackpot. */
export type Palier = 'gain' | 'gros' | 'jackpot';
export const PALIERS: Record<Palier, string> = { gain: 'Gagné', gros: 'Gros gain', jackpot: 'Jackpot' };

/** One deal in the room: the pile, the stake in hand, the run of wins, and whether the memory is bought back. */
export class Partie {
	seed = $state(0);
	/** Every draw of the deal comes from here, so a numbered deal replays to the card. */
	random: () => number = Math.random;
	/** `pile` is the truth; `shown` is the counter, which climbs toward it for everyone to see. */
	pile = $state(START);
	shown = $state(START);
	/** A coup is in progress: nobody leaves the table. */
	busy = $state(false);
	mise = $state(MISES[1]);
	serie = $state(0);
	/** The last real gain, for the banner; `n` restarts its animation. */
	fete = $state<{ gain: number; palier: Palier; n: number } | null>(null);
	/** The last loss, shown the same way: what left the pile for good, and whether it was a stake or the Gardien's toll. */
	perte = $state<{ montant: number; pari: boolean; n: number } | null>(null);
	said = $state('');
	/** What the AI of the room has to say: advice that was asked for, or a habit it has just noticed. Gone when the next coup starts. */
	avis = $state('');
	/** Duels won against the Gardien: one memory of the museum bought back each. */
	gagnes = $state(0);
	fini = $derived(this.gagnes >= DEFIS.length);
	/** The duel to come, or the last one once every memory is bought back. */
	defi = $derived(DEFIS[Math.min(this.gagnes, DEFIS.length - 1)]);
	/** What a lost duel costs before the visitor may come back. */
	peage = $derived(this.defi.prix * 0.4);
	/** Coups played in this deal. */
	coups = $state(0);
	/** The rules are open over the table: its keys rest. */
	pause = $state(false);
	/** Reduced motion: the counter jumps instead of climbing. */
	calme = false;
	salle = $state.raw<Salle | null>(null);
	/** The table in play listens here for clicks on its own machine in the room. */
	onpart: ((part: Part) => void) | null = null;
	ruine = $derived(!this.busy && this.pile < 1);
	/** Rich enough to pay for the memory: the Gardien can be challenged. */
	pret = $derived(!this.fini && this.pile >= this.defi.prix);
	#frame = 0;
	#wins = 0;
	#journal: Coupe[] = [];

	deal(seed = 1 + Math.floor(Math.random() * 9999)) {
		this.seed = seed;
		this.random = rng(seed);
		this.pile = this.shown = START;
		this.serie = this.coups = 0;
		this.mise = MISES[1];
		this.fete = this.perte = null;
		this.avis = '';
		this.#journal = [];
		this.gagnes = 0;
		this.salle?.setBank(START);
	}

	/** A stake is a whole number of jetons, at least one, at most what is left to stake: anything else is refused, never rounded. */
	miser(n: number, reste = this.pile) {
		if (!Number.isInteger(n) || n < 1 || n > reste) return false;
		this.mise = n;
		return true;
	}

	/** The next jeton up or down from the stake in hand, never above what the pile can pay. */
	changer(step: number) {
		const allowed = MISES.filter((m) => m <= this.pile);
		const next = step > 0 ? allowed.find((m) => m > this.mise) : allowed.reverse().find((m) => m < this.mise);
		if (next) this.mise = next;
	}

	/** The AI works out what to stake at this table to reach the price of the next duel, and says why. It never stakes for the visitor. */
	demander(table: Table) {
		this.avis = conseiller(table, { pile: this.pile, mise: this.mise, cible: this.fini ? null : this.defi.prix });
	}

	/** The room only illustrates a result already drawn: if its frames stop (hidden tab, lost WebGL context), the game carries on. */
	shows(animation: Promise<void> | undefined, seconds: number) {
		return Promise.race([animation, new Promise<void>((done) => setTimeout(done, this.calme ? 0 : seconds * 1000))]);
	}

	/** A stake leaves the pile, on screen and in the room. Called again when a hand is doubled. */
	open(stake: number) {
		if (!Number.isInteger(stake) || stake < 1 || stake > this.pile) throw new Error(`Mise refusée : ${stake} pour une pile de ${this.pile}`);
		this.busy = true;
		this.fete = this.perte = null;
		this.avis = '';
		this.pile -= stake;
		// A counter still climbing from the last win would run on to an amount that no longer holds.
		cancelAnimationFrame(this.#frame);
		this.shown = this.pile;
		this.salle?.stake(stake);
	}

	/**
	 * The coup is over. `back` includes the stakes that won; only a real gain is celebrated, and the bigger it is the louder.
	 * `pari`: a stake the visitor chose, not the Gardien's toll; those are what the AI watches for a martingale.
	 */
	close(staked: number, back: number, pari = true) {
		if (!Number.isInteger(back) || back < 0) throw new Error(`Gain refusé : ${back}. Un demi-jeton n'existe pas.`);
		this.pile += back;
		this.busy = false;
		this.coups++;
		if (pari) this.#journal.push({ mise: staked, rendu: back });
		if (martingale(this.#journal)) {
			this.avis = "L'IA remarque : trois mises de suite, chacune relevée après une perte. C'est la martingale : elle ne change pas ce que la maison garde, elle fait seulement miser, donc perdre, plus gros.";
			// Said once per run of raised stakes, not after every coup of it.
			this.#journal = [];
		}
		if (back) this.salle?.pay(back);
		if (back > staked) {
			const palier: Palier = back >= staked * 20 ? 'jackpot' : back >= staked * 5 ? 'gros' : 'gain';
			this.serie++;
			this.fete = { gain: back - staked, palier, n: ++this.#wins };
			this.salle?.celebrate(palier !== 'gain');
			sound.play(palier === 'gain' ? 'gagne' : 'gros');
		} else if (back < staked) {
			this.serie = 0;
			this.perte = { montant: staked - back, pari, n: ++this.#wins };
			sound.play('perdu');
		}
		if (this.mise > this.pile) this.mise = Math.max(1, this.pile);
		this.#climb();
	}

	/** The counter runs up to the pile, ticking: the longer the climb, the bigger the win felt. */
	#climb() {
		cancelAnimationFrame(this.#frame);
		const [from, to, start] = [this.shown, this.pile, performance.now()];
		if (to <= from || this.calme) return void (this.shown = to);
		const length = Math.min(2400, 500 + (to - from) * 6);
		const tick = (now: number) => {
			const k = Math.min(1, (now - start) / length);
			const next = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
			if (next !== this.shown) sound.play('tic');
			this.shown = next;
			if (k < 1) this.#frame = requestAnimationFrame(tick);
		};
		this.#frame = requestAnimationFrame(tick);
	}
}
