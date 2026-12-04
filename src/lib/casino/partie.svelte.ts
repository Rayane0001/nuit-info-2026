import { rng } from '#lib/roulette.ts';
import { sound } from '#lib/sound.svelte.ts';
import type { Part } from './plan.ts';
import type { Salle } from './salle.ts';

export const START = 100;
/** The price of one memory of 2046, in jetons: reaching it opens the Gardien's desk. */
export const PRIX = 500;
/** What a lost duel costs before the visitor may come back. */
export const PEAGE = 200;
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
	said = $state('');
	rachete = $state(false);
	/** Coups played in this deal. */
	coups = $state(0);
	/** The rules are open over the table: its keys rest. */
	pause = $state(false);
	/** Reduced motion: the counter jumps instead of climbing. */
	calme = false;
	salle = $state.raw<Salle | null>(null);
	/** The table in play listens here for clicks on its own machine in the room. */
	onpart: ((part: Part) => void) | null = null;
	ruine = $derived(!this.busy && this.pile < MISES[0]);
	/** Rich enough to pay for the memory: the Gardien can be challenged. */
	pret = $derived(this.pile >= PRIX);
	#frame = 0;
	#wins = 0;

	deal(seed = 1 + Math.floor(Math.random() * 9999)) {
		this.seed = seed;
		this.random = rng(seed);
		this.pile = this.shown = START;
		this.serie = this.coups = 0;
		this.mise = MISES[1];
		this.fete = null;
		this.rachete = false;
		this.salle?.setBank(START);
	}

	/** One chip size up or down, never above what the pile can pay. */
	changer(step: number) {
		const allowed = MISES.filter((m) => m <= this.pile);
		const at = allowed.indexOf(this.mise);
		this.mise = allowed[Math.max(0, Math.min(allowed.length - 1, (at < 0 ? allowed.length - 1 : at) + step))] ?? MISES[0];
	}

	/** The room only illustrates a result already drawn: if its frames stop (hidden tab, lost WebGL context), the game carries on. */
	shows(animation: Promise<void> | undefined, seconds: number) {
		return Promise.race([animation, new Promise<void>((done) => setTimeout(done, this.calme ? 0 : seconds * 1000))]);
	}

	/** A stake leaves the pile, on screen and in the room. Called again when a hand is doubled. */
	open(stake: number) {
		this.busy = true;
		this.fete = null;
		this.pile -= stake;
		this.shown = this.pile;
		this.salle?.stake(stake);
	}

	/** The coup is over. `back` includes the stakes that won; only a real gain is celebrated, and the bigger it is the louder. */
	close(staked: number, back: number) {
		this.pile += back;
		this.busy = false;
		this.coups++;
		if (back) this.salle?.pay(back);
		if (back > staked) {
			const palier: Palier = back >= staked * 20 ? 'jackpot' : back >= staked * 5 ? 'gros' : 'gain';
			this.serie++;
			this.fete = { gain: back - staked, palier, n: ++this.#wins };
			this.salle?.celebrate(palier !== 'gain');
			sound.play(palier === 'gain' ? 'gagne' : 'gros');
		} else if (back < staked) {
			this.serie = 0;
			sound.play('perdu');
		}
		if (this.mise > this.pile) this.changer(0);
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
