import type { Tally } from '#lib/ledger.ts';

/** Shapes of the Cabinet HTTP contract (DESIGN.md): the UI only ever reads what the server says. */
export type StatutSouvenir = 'visible' | 'efface' | 'mise';
export type StatutProposition = 'en_attente' | 'approuvee' | 'refusee' | 'expiree' | 'caduque';
export type Instant = number | string;

export type Proposition = {
	id: string;
	jeton: number;
	souvenir: { id: string; title: string };
	motif: string;
	empreinte: string;
	statut: StatutProposition;
	raison?: string;
	createdAt: Instant;
	expiresAt: Instant;
};

export type EtatCabinet = {
	billet: string;
	startedAt: Instant;
	now: Instant;
	souvenirs: { id: string; inv: string; title: string; year: number; statut: StatutSouvenir }[];
	jetons: { places: { jeton: number; souvenir: string }[]; libres: number };
	propositions: Proposition[];
	activite: { at: Instant; outil: string; resume: string }[];
	registre: Tally;
};

export type Decision = 'approuver' | 'refuser';

/** Fallbacks only when the server sends no French message of its own. */
const STATUS_FR: Record<number, string> = {
	401: 'Aucune visite ouverte dans ce navigateur.',
	403: 'Décision refusée : elle doit venir de ce navigateur, sur ce site.',
	404: 'Proposition introuvable.',
	409: 'Cette proposition a déjà été décidée.',
	410: 'Cette proposition a expiré.',
	429: 'Trop de demandes : patientez une minute.'
};

export class CabinetError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
	}
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
	const res = await fetch(url, { cache: 'no-store', ...init });
	const data = (await res.json().catch(() => null)) as { message?: string } | null;
	if (!res.ok) throw new CabinetError(res.status, data?.message ?? STATUS_FR[res.status] ?? `Erreur ${res.status}.`);
	if (data === null) throw new CabinetError(res.status, `Réponse illisible (${res.status}).`);
	return data as T;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export const ouvrirVisite = () => call<{ billet: string; startedAt: Instant }>('/api/cabinet', json({}));
export const lireCabinet = () => call<EtatCabinet>('/api/cabinet');
export const decider = (id: string, decision: Decision, empreinte: string) =>
	call<{ statut: StatutProposition; raison?: string }>(`/api/cabinet/propositions/${encodeURIComponent(id)}`, json({ decision, empreinte }));

export const toMs = (t: Instant) => (typeof t === 'number' ? t : Date.parse(t));
