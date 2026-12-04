import { memoryById } from '#lib/collection.ts';
import { CARD_MS, anchors, choices, deal, fits, insert, type Card } from '#lib/inventory.ts';
import type { Visit } from '#lib/visit.svelte.ts';

export type Outcome = { cardId: string; title: string; year: number; ok: boolean; erasedTitle: string | null };
const FEEDBACK_MS = 1200;

/** The inventory game: the object in hand, the timeline on the wall, the ink that runs out. The world and the written registre both play it through `place`. */
export class Inventaire {
	private visit: Visit;
	private calm: () => boolean;
	hand = $state<Card[]>(deal());
	timeline = $state<Card[]>([...anchors]);
	step = $state(0);
	streak = $state(0);
	pending = $state(false);
	outcomes = $state<Record<string, boolean>>({});
	last = $state<Outcome | null>(null);
	/** Ink left on the object in hand, 1 → 0. */
	ink = $state(1);
	current = $derived<Card | undefined>(this.hand[this.step]);
	/** Three gaps to choose from (the right one and two decoys), drawn once per object. */
	open = $derived.by(() => (this.current && !this.visit.inventoryDone && !this.pending ? choices(this.timeline, this.current) : []));
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(visit: Visit, calm: () => boolean) {
		this.visit = visit;
		this.calm = calm;
	}

	/** Called on every beat of the page's clock while the game is not paused. */
	drain(ms: number) {
		if (this.visit.inventoryDone || this.pending || !this.current) return;
		this.ink = Math.max(0, this.ink - ms / CARD_MS);
		if (this.ink === 0) this.place(null);
	}

	/** A gap chosen, or null when the ink ran out. */
	place(gap: number | null) {
		const card = this.current;
		if (this.visit.inventoryDone || this.pending || !card) return;
		const ok = gap !== null && fits(this.timeline, gap, card);
		const before = [...this.visit.alive];
		this.visit.inventoried(ok);
		const erased = before.find((id) => !this.visit.alive.includes(id));
		this.outcomes = { ...this.outcomes, [card.id]: ok };
		this.timeline = insert(this.timeline, card);
		this.streak = ok ? this.streak + 1 : 0;
		this.last = { cardId: card.id, title: card.title, year: card.year, ok, erasedTitle: erased ? memoryById(erased).title : null };
		const next = () => {
			if (!this.visit.inventoryDone) this.step += 1;
			this.ink = 1;
			this.pending = false;
		};
		if (this.calm()) return next();
		this.pending = true;
		this.#timer = setTimeout(next, FEEDBACK_MS);
	}

	reset() {
		clearTimeout(this.#timer);
		Object.assign(this, { hand: deal(), timeline: [...anchors], step: 0, streak: 0, pending: false, outcomes: {}, last: null, ink: 1 });
	}
}
