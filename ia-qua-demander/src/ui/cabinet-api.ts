import type { Tally } from '#lib/ledger.ts';

/** Shapes of the Cabinet HTTP contract (DESIGN.md); lists arrive newest first. */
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
	/** null until the AI's first MCP call starts the memory clock. */
	startedAt: Instant | null;
	/** Visit expiry (2 h after creation). */
	expiresAt: Instant;
	now: Instant;
	souvenirs: { id: string; inv: string; title: string; year: number; statut: StatutSouvenir }[];
	jetons: { places: { jeton: number; souvenir: string }[]; libres: number[] };
	propositions: Proposition[];
	activite: { at: Instant; outil: string; resume: string }[];
	registre: Tally;
};

export type Decision = 'approuver' | 'refuser';

/** Fallbacks only when the server sends no French message of its own. */
const STATUS_FR: Record<number, string> = {
	401: 'Votre visite a expiré ou n’est plus reconnue par ce navigateur.',
	403: 'Décision refusée : elle doit venir de ce navigateur, sur ce site.',
	404: 'Proposition introuvable.',
	409: 'Cette proposition a déjà été décidée.',
	410: 'Cette proposition a expiré.',
	429: 'Trop de demandes : patientez une minute.'
};

const TIMEOUT_MS = 10_000;

export class CabinetError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
	}
}

async function call<T>(url: string, init?: RequestInit): Promise<T | null> {
	// A request that never settles would freeze polling; time out loudly and let the next poll retry.
	const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...init }).catch((e: Error) => {
		throw new CabinetError(0, e.name === 'TimeoutError' ? 'Le musée ne répond pas (délai dépassé).' : `Musée injoignable : ${e.message}`);
	});
	if (res.status === 204) return null;
	const data = (await res.json().catch(() => null)) as { message?: string } | null;
	if (!res.ok) throw new CabinetError(res.status, data?.message ?? STATUS_FR[res.status] ?? `Erreur ${res.status}.`);
	if (data === null) throw new CabinetError(res.status, `Réponse illisible (${res.status}).`);
	return data as T;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function required<T>(p: Promise<T | null>): Promise<T> {
	const data = await p;
	if (data === null) throw new CabinetError(204, 'Réponse vide inattendue du musée.');
	return data;
}

export const ouvrirVisite = () => required(call<{ billet: string; startedAt: Instant }>('/api/cabinet', json({})));
/** null = no visit opened in this browser yet (204). */
export const lireCabinet = () => call<EtatCabinet>('/api/cabinet');
export const decider = (id: string, decision: Decision, empreinte: string) =>
	required(call<{ statut: StatutProposition; raison?: string }>(`/api/cabinet/propositions/${encodeURIComponent(id)}`, json({ decision, empreinte })));

export const toMs = (t: Instant) => (typeof t === 'number' ? t : Date.parse(t));
