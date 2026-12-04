import { memoryIds } from '#lib/collection.ts';
import { nextToErase, placedCount } from '#lib/clock.ts';
import { ROUND } from '#lib/inventory.ts';
import type { Tally } from '#lib/ledger.ts';
import { api } from '#lib/api.ts';

export type Phase = 'entree' | 'expo' | 'souvenirs' | 'fin';
export const JETONS = 3;

/** One visit: the clock, the three jetons, and the stake committed to the ledger at « rien ne va plus ». */
export class Visit {
	phase = $state<Phase>('entree');
	alive = $state<string[]>([...memoryIds]);
	jetons = $state<Record<string, number>>({});
	frozen = $state(false);
	/** One entry per inventoried card: placed at its date or not. */
	results = $state<boolean[]>([]);
	inventoryDone = $derived(this.results.length === ROUND);
	ticket = $state<string | null>(null);
	tally = $state<Tally | null>(null);
	/** Why the ledger could not be reached; shown on screen, never hidden. */
	ledgerError = $state<string | null>(null);

	placed = $derived(placedCount(this.jetons));
	unplaced = $derived(JETONS - this.placed);
	saved = $derived(memoryIds.filter((id) => this.jetons[id]));
	tapis = $derived(this.saved.length === 1 && this.placed === JETONS ? this.saved[0] : null);

	start() {
		if (this.phase === 'entree') this.phase = 'expo';
	}

	crossLine() {
		if (this.phase === 'fin' || this.phase === 'souvenirs') return;
		this.phase = 'souvenirs';
		this.openTicket();
	}

	/** A card placed or timed out. A wrong date costs one memory of the future, never below the three jetons' worth. */
	inventoried(ok: boolean) {
		this.results = [...this.results, ok];
		const id = ok ? null : nextToErase({ alive: this.alive, jetons: {}, unplaced: JETONS });
		if (id) this.alive = this.alive.filter((x) => x !== id);
	}

	place(id: string) {
		if (this.phase !== 'souvenirs' || !this.unplaced || !this.alive.includes(id)) return;
		this.jetons[id] = (this.jetons[id] ?? 0) + 1;
		if (this.placed === JETONS) this.rienNeVaPlus();
	}

	/** « Main du hasard »: the house deals your remaining jetons on memories still visible. */
	mainDuHasard(random = Math.random) {
		while (this.phase === 'souvenirs' && this.unplaced) this.place(this.alive[Math.floor(random() * this.alive.length)]);
	}

	take(id: string) {
		if (this.phase !== 'souvenirs' || !this.jetons[id]) return;
		if (--this.jetons[id] === 0) delete this.jetons[id];
	}

	rienNeVaPlus() {
		if (this.phase !== 'souvenirs') return;
		this.alive = this.alive.filter((id) => this.jetons[id]);
		this.phase = 'fin';
		this.commit();
	}

	/** A finished visit, as this tab keeps it: a visitor back from a side room finds their ticket, not the entrance. */
	snapshot() {
		return JSON.stringify({ alive: this.alive, jetons: this.jetons, results: this.results, ticket: this.ticket });
	}

	/** Returns false, and changes nothing, when there is no finished visit to come back to. */
	resume(saved: string | null): boolean {
		if (!saved) return false;
		try {
			const v = JSON.parse(saved) as Pick<Visit, 'alive' | 'jetons' | 'results' | 'ticket'>;
			const known = (ids: string[]) => ids.every((id) => memoryIds.includes(id));
			if (!known(v.alive) || !known(Object.keys(v.jetons)) || placedCount(v.jetons) > JETONS || v.results.length !== ROUND) throw new Error('visite incohérente');
			Object.assign(this, { alive: v.alive, jetons: v.jetons, results: v.results.map(Boolean), ticket: v.ticket ? String(v.ticket) : null, phase: 'fin' });
		} catch (e) {
			console.warn(`Visite enregistrée illisible, on repart de l'entrée : ${(e as Error).message}`);
			return false;
		}
		this.refresh();
		return true;
	}

	restart() {
		this.phase = 'expo';
		this.alive = [...memoryIds];
		this.jetons = {};
		this.results = [];
		this.ticket = null;
		this.tally = null;
		this.ledgerError = null;
	}

	private async openTicket() {
		try {
			const t = await api<{ id: string }>('/api/billets', 'POST');
			this.ticket = t.id;
		} catch (e) {
			this.ledgerError = (e as Error).message;
		}
	}

	private async commit() {
		const mises = Object.entries(this.jetons).flatMap(([memory, n]) => Array.from({ length: n }, () => memory));
		try {
			if (!this.ticket) throw new Error(this.ledgerError ?? 'Billet non délivré.');
			// Sequential: each jeton is its own idempotent mise.
			for (const [i, memory] of mises.entries()) this.tally = await api<Tally>('/api/mises', 'POST', { ticket: this.ticket, jeton: i + 1, memory });
			if (!mises.length) await this.refresh();
		} catch (e) {
			this.ledgerError = (e as Error).message;
		}
	}

	async refresh() {
		try {
			this.tally = await api<Tally>('/api/mises');
		} catch (e) {
			this.ledgerError = (e as Error).message;
		}
	}
}
