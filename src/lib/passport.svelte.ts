/** The museum passport: one stamp per room, kept in this browser only (no account, nothing sent). */
export const STAMPS = {
	couloir: 'Couloir 2006 — 2046',
	hasards: 'Salle des hasards heureux',
	recolement: 'Récolement',
	boutique: 'Boutique du musée'
} as const;
export type StampId = keyof typeof STAMPS;
const KEY = 'passeport';

export class Passport {
	stamps = $state<StampId[]>([]);
	/** The stamp just earned, for the toast; cleared by the layout. */
	fresh = $state<StampId | null>(null);
	complete = $derived(this.stamps.length === Object.keys(STAMPS).length);
	#storage: Pick<Storage, 'getItem' | 'setItem'> | null = null;

	load(storage: Pick<Storage, 'getItem' | 'setItem'>) {
		this.#storage = storage;
		try {
			const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
			this.stamps = Array.isArray(saved) ? saved.filter((id): id is StampId => id in STAMPS) : [];
		} catch {
			console.warn('Passeport illisible dans ce navigateur : remis à zéro.');
			this.stamps = [];
		}
	}

	/** Returns true the first time a room is stamped, so the room can celebrate it. */
	stamp(id: StampId): boolean {
		if (this.stamps.includes(id)) return false;
		this.stamps = [...this.stamps, id];
		this.fresh = id;
		this.#storage?.setItem(KEY, JSON.stringify(this.stamps));
		return true;
	}
}

export const passport = new Passport();
