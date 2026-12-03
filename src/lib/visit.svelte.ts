import { memoryIds } from '#lib/collection.ts';
import { nextToErase, placedCount } from '#lib/clock.ts';
import type { Tally } from '#lib/ledger.ts';

export type Phase = 'entree' | 'expo' | 'souvenirs' | 'fin';
export const JETONS = 3;

/** One visit: the clock, the three jetons, and the stake committed to the ledger at « rien ne va plus ». */
export class Visit {
	phase = $state<Phase>('entree');
	alive = $state<string[]>([...memoryIds]);
	jetons = $state<Record<string, number>>({});
	frozen = $state(false);
	ticket = $state<string | null>(null);
	tally = $state<Tally | null>(null);
	/** Why the ledger could not be reached; shown on screen, never hidden. */
	ledgerError = $state<string | null>(null);

	placed = $derived(placedCount(this.jetons));
	unplaced = $derived(JETONS - this.placed);
	saved = $derived(memoryIds.filter((id) => this.jetons[id]));
	tapis = $derived(this.saved.length === 1 && this.placed === JETONS ? this.saved[0] : null);
	nextOut = $derived(this.phase === 'souvenirs' ? nextToErase({ alive: this.alive, jetons: this.jetons, unplaced: this.unplaced }) : null);

	start() {
		if (this.phase === 'entree') this.phase = 'expo';
	}

	crossLine() {
		if (this.phase === 'fin' || this.phase === 'souvenirs') return;
		this.phase = 'souvenirs';
		this.openTicket();
	}

	/** Returns false when the clock has nothing left to take. */
	tick(): boolean {
		const id = this.nextOut;
		if (!id) return false;
		this.alive = this.alive.filter((x) => x !== id);
		return true;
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

	restart() {
		this.phase = 'expo';
		this.alive = [...memoryIds];
		this.jetons = {};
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

async function api<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
	const res = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
	const data = (await res.json().catch(() => ({ message: `Réponse illisible (${res.status}).` }))) as T & { message?: string };
	if (!res.ok) throw new Error(data.message ?? `Erreur ${res.status}.`);
	return data;
}
