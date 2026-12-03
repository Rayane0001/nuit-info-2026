import { api } from '#lib/api.ts';
import { START, type Guess } from '#lib/roulette.ts';
import { sound } from '#lib/sound.svelte.ts';
import type { Part } from './plan.ts';
import type { Salle } from './salle.ts';

/** The price of one memory of 2046, in jetons. */
export const DEBT = 30;
/** Coups per deal, across the three tables. */
export const COUPS = 5;
export const plural = (n: number) => `${n} jeton${n > 1 ? 's' : ''}`;

/** The AI's blind answer as `/api/dates` serves it: live, or a recording announced as such. */
export type Answer = Guess & { by: 'ia' | 'enregistre'; model: string };
export const ask = (id: string) => api<Answer>(`/api/dates?carte=${id}`);
export const signature = (answers: Answer[]) =>
	answers.every((a) => a.by === 'ia') ? `— l'IA, en direct (${answers[0].model})` : `— partie enregistrée (${answers.find((a) => a.by !== 'ia')!.model}) : modèle en direct indisponible`;

/** One deal in the room: the pile shared with the AI, and the coups left to pay the debt. */
export class Partie {
	seed = $state(0);
	/** `pile` is the truth; `shown` is the counter, which climbs jeton by jeton while they fly. */
	pile = $state(START);
	shown = $state(START);
	played = $state(0);
	/** A coup is in progress: nobody leaves the table. */
	busy = $state(false);
	gain = $state(0);
	said = $state('');
	salle = $state.raw<Salle | null>(null);
	/** The table in play listens here for clicks on its own machine in the room. */
	onpart: ((part: Part) => void) | null = null;
	over = $derived(!this.busy && (this.played >= COUPS || this.pile === 0));
	cleared = $derived(this.pile >= DEBT);

	deal(seed = 1 + Math.floor(Math.random() * 9999)) {
		this.seed = seed;
		this.pile = this.shown = START;
		this.played = this.gain = 0;
		this.salle?.setBank(START);
	}

	chip = (value: number) => {
		this.shown += value;
		sound.play('jeton');
	};

	/** The room only illustrates a result already decided: if its frames stop (hidden tab, lost WebGL context), the table carries on. */
	shows(animation: Promise<void> | undefined, seconds: number) {
		return Promise.race([animation, new Promise<void>((done) => setTimeout(done, seconds * 1000))]);
	}

	/** The stake leaves the pile, on screen and in the room. */
	open(total: number) {
		this.busy = true;
		this.gain = 0;
		this.shown = this.pile - total;
		this.salle?.stake(total);
	}

	/** `back` includes the stakes that won. */
	async close(total: number, back: number) {
		this.pile += back - total;
		this.played++;
		this.busy = false;
		if (back) {
			this.gain = Math.max(0, back - total);
			await this.shows(this.salle?.pay(back), 4);
		}
		this.shown = this.pile;
		// Celebrated only when the pile really grew: a return smaller than the stake is a loss, and looks like one.
		if (back > total) {
			this.salle?.celebrate(back - total >= 8);
			sound.play('fin');
		}
	}
}
