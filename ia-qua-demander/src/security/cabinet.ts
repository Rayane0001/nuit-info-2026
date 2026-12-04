import { error } from '@sveltejs/kit';
import { aliveAfter } from '#lib/clock.ts';
import { memories, memoryById, memoryIds } from '#lib/collection.ts';
import { sha256, tally } from '#lib/ledger.ts';
import { counts } from '#lib/server/db.ts';
import { billetSchema, hashSchema, sameHash } from './http.ts';

export const COOKIE = 'cabinet';
export const VISIT_SECONDS = 7200;
export const VISIT_MS = VISIT_SECONDS * 1000;
export const JETONS = [1, 2, 3];
export const PROPOSAL_MS = 180_000;

export type Visit = { id: string; created_at: number; ai_started_at: number | null };
type Owner = Visit & { owner_hash: string };
export type Statut = 'en_attente' | 'approuvee' | 'refusee' | 'expiree' | 'caduque';
export type Proposal = {
	id: string; ticket_id: string; jeton: number; memory_id: string; motif: string;
	empreinte: string; statut: Statut; raison: string | null; created_at: number; expires_at: number;
};

export async function createVisit(db: D1Database) {
	const billet = crypto.randomUUID();
	const createdAt = Date.now();
	const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
	await db.batch([
		db.prepare("INSERT INTO tickets (id, source, started_at) VALUES (?, 'ia', ?)").bind(billet, createdAt),
		db.prepare('INSERT INTO cabinet (ticket_id, owner_hash) VALUES (?, ?)').bind(billet, await sha256(secret)),
		// Expired visits cannot propose again, so their rows no longer count toward an active quota.
		db.prepare(`DELETE FROM propositions WHERE id IN (
			SELECT p.id FROM propositions p JOIN tickets t ON t.id = p.ticket_id
			WHERE p.expires_at <= ? AND t.started_at <= ? ORDER BY p.expires_at LIMIT 50
		)`).bind(createdAt - VISIT_MS, createdAt - VISIT_MS)
	]);
	return { billet, startedAt: null, expiresAt: createdAt + VISIT_MS, cookie: `${billet}.${secret}` };
}

async function findVisit(db: D1Database, billet: string) {
	return db.prepare(`SELECT t.id, t.started_at AS created_at, c.ai_started_at, c.owner_hash FROM cabinet c
		JOIN tickets t ON t.id = c.ticket_id WHERE c.ticket_id = ? AND t.source = 'ia'`)
		.bind(billet).first<Owner>();
}

export async function getVisit(db: D1Database, billet: string): Promise<Visit> {
	const visit = await findVisit(db, billet);
	if (!visit) error(404, 'Billet du Cabinet inconnu.');
	if (Date.now() >= visit.created_at + VISIT_MS) error(410, 'Ce billet du Cabinet a expiré.');
	const { id, created_at, ai_started_at } = visit;
	return { id, created_at, ai_started_at };
}

export async function startVisit(db: D1Database, billet: string): Promise<Visit> {
	const visit = await getVisit(db, billet);
	if (visit.ai_started_at !== null) return visit;
	const now = Date.now();
	const started = await db.prepare(`UPDATE cabinet SET ai_started_at = ?
		WHERE ticket_id = ? AND ai_started_at IS NULL AND ? > max(?, CAST(unixepoch('subsec') * 1000 AS INTEGER))
		RETURNING ai_started_at`)
		.bind(now, billet, visit.created_at + VISIT_MS, now).first<{ ai_started_at: number }>();
	if (started) return { ...visit, ...started };
	const current = await getVisit(db, billet);
	if (current.ai_started_at === null) error(410, 'Ce billet du Cabinet a expiré.');
	return current;
}

export async function ownerVisit(db: D1Database, cookie: string | undefined): Promise<Visit> {
	const [billet, secret, ...extra] = cookie?.split('.') ?? [];
	if (extra.length || !billetSchema.safeParse(billet).success || !hashSchema.safeParse(secret).success) {
		error(401, 'Billet du Cabinet requis.');
	}
	const visit = await findVisit(db, billet);
	if (!visit || !sameHash(await sha256(secret), visit.owner_hash) || Date.now() >= visit.created_at + VISIT_MS) {
		error(401, 'Billet du Cabinet requis.');
	}
	const { id, created_at, ai_started_at } = visit;
	return { id, created_at, ai_started_at };
}

export function stakes(db: D1Database, visit: Visit) {
	return db.prepare('SELECT jeton, memory_id AS souvenir FROM mises WHERE ticket_id = ? ORDER BY jeton')
		.bind(visit.id).all<{ jeton: number; souvenir: string }>().then(({ results }) => results);
}

export function souvenirs(visit: Visit, places: Awaited<ReturnType<typeof stakes>>, now: number) {
	const jetons: Record<string, number> = {};
	for (const { souvenir } of places) jetons[souvenir] = (jetons[souvenir] ?? 0) + 1;
	const alive = visit.ai_started_at === null ? memoryIds : aliveAfter(now - visit.ai_started_at, memoryIds, jetons);
	return memories.map(({ id, inv, title, year }) => ({
		id, inv, title, year,
		statut: jetons[id] ? 'mise' as const : alive.includes(id) ? 'visible' as const : 'efface' as const
	}));
}

export function publicProposal(row: Proposal, now: number) {
	const { id, title } = memoryById(row.memory_id);
	return {
		id: row.id, jeton: row.jeton, souvenir: { id, title }, motif: row.motif, empreinte: row.empreinte,
		statut: row.statut === 'en_attente' && row.expires_at <= now ? 'expiree' as const : row.statut,
		raison: row.raison ?? undefined, createdAt: row.created_at, expiresAt: row.expires_at
	};
}

export async function visitState(db: D1Database, visit: Visit) {
	const now = Date.now();
	await db.prepare("UPDATE propositions SET statut = 'expiree' WHERE ticket_id = ? AND statut = 'en_attente' AND expires_at <= ?")
		.bind(visit.id, now).run();
	const [places, proposals] = await Promise.all([
		stakes(db, visit),
		db.prepare(`SELECT * FROM propositions WHERE ticket_id = ? AND statut = 'en_attente' AND expires_at > ?
			UNION ALL
			SELECT * FROM (
				SELECT * FROM propositions WHERE ticket_id = ? AND (statut <> 'en_attente' OR expires_at <= ?)
				ORDER BY created_at DESC, id LIMIT 20
			)
			ORDER BY created_at DESC, id`)
			.bind(visit.id, now, visit.id, now).all<Proposal>()
	]);
	if (proposals.results.some((row) => row.statut === 'en_attente' && row.expires_at <= now)) {
		await db.prepare("UPDATE propositions SET statut = 'expiree' WHERE ticket_id = ? AND statut = 'en_attente' AND expires_at <= ?")
			.bind(visit.id, now).run();
	}
	return {
		billet: visit.id, startedAt: visit.ai_started_at, expiresAt: visit.created_at + VISIT_MS, now,
		souvenirs: souvenirs(visit, places, now),
		jetons: { places, libres: JETONS.filter((jeton) => !places.some((place) => place.jeton === jeton)) },
		propositions: proposals.results.map((row) => publicProposal(row, now))
	};
}

export async function cabinetState(db: D1Database, visit: Visit) {
	const [state, { results: activite }, totals] = await Promise.all([
		visitState(db, visit),
		db.prepare('SELECT at, outil, resume FROM cabinet_activite WHERE ticket_id = ? ORDER BY id DESC').bind(visit.id)
			.all<{ at: number; outil: string; resume: string }>(),
		counts(db)
	]);
	return { ...state, activite, registre: tally(totals, memoryIds) };
}

export function recordActivity(db: D1Database, billet: string, outil: string, resume: string) {
	return db.prepare(`INSERT INTO cabinet_activite (ticket_id, at, outil, resume)
		SELECT ticket_id, ?, ?, ? FROM cabinet WHERE ticket_id = ?`)
		.bind(Date.now(), outil, resume.slice(0, 200), billet).run();
}
