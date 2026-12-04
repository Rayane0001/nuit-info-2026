import { error } from '@sveltejs/kit';
import * as z from 'zod/v4';
import { sha256 } from '#lib/ledger.ts';
import { JETONS, PROPOSAL_MS, VISIT_MS, publicProposal, souvenirs, stakes, type Proposal, type Visit } from './cabinet.ts';
import { hashSchema, sameHash } from './http.ts';

export const decisionSchema = z.strictObject({
	decision: z.enum(['approuver', 'refuser']),
	empreinte: hashSchema
});

export const PROPOSALS_PER_VISIT = 12;

const databaseTime = "CAST(unixepoch('subsec') * 1000 AS INTEGER)";

const sanitize = (motif: string) => motif.replace(/[\p{Cc}\p{Cf}]/gu, '').trim();

export async function propose(db: D1Database, visit: Visit, souvenir: string, motif: string) {
	const billet = visit.id;
	const id = crypto.randomUUID();
	const cleanMotif = sanitize(motif);
	if (!cleanMotif || Array.from(cleanMotif).length > 280) error(400, 'Motif invalide.');

	for (const jeton of JETONS) {
		const empreinte = await sha256(`${billet}|${jeton}|${souvenir}|${id}`);
		const places = await stakes(db, visit);
		const now = Date.now();
		if (!souvenirs(visit, places, now).some(({ id, statut }) => id === souvenir && statut !== 'efface')) {
			error(410, 'Ce souvenir est effacé.');
		}
		const expiresAt = now + PROPOSAL_MS;
		const [, result] = await db.batch([
			db.prepare("UPDATE propositions SET statut = 'expiree' WHERE ticket_id = ? AND statut = 'en_attente' AND expires_at <= ?")
				.bind(billet, now),
			db.prepare(`INSERT INTO propositions (id, ticket_id, jeton, memory_id, motif, empreinte, created_at, expires_at)
				SELECT ?, ?, ?, ?, ?, ?, ?, ?
				WHERE NOT EXISTS (SELECT 1 FROM mises WHERE ticket_id = ? AND jeton = ?)
				AND (SELECT count(*) FROM propositions WHERE ticket_id = ?) < ?
				AND ? > max(?, ${databaseTime})
				ON CONFLICT DO NOTHING`)
				.bind(id, billet, jeton, souvenir, cleanMotif, empreinte, now, expiresAt, billet, jeton, billet, PROPOSALS_PER_VISIT, visit.created_at + VISIT_MS, now),
			// A conflict on this jeton changes zero rows and must leave no success entry.
			db.prepare(`INSERT INTO cabinet_activite (ticket_id, at, outil, resume)
				SELECT ?, ?, 'proposer_mise', 'Proposition transmise au Cabinet.' WHERE changes() = 1`)
				.bind(billet, now)
		]);
		if (result.meta.changes) {
			return publicProposal({
				id, ticket_id: billet, jeton, memory_id: souvenir, motif: cleanMotif, empreinte, created_at: now,
				expires_at: expiresAt, statut: 'en_attente', raison: null
			}, now);
		}
	}
	const quota = await db.prepare('SELECT count(*) AS total FROM propositions WHERE ticket_id = ?').bind(billet).first<{ total: number }>();
	if (quota && quota.total >= PROPOSALS_PER_VISIT) error(409, 'Ce billet a atteint la limite de 12 propositions.');
	if (Date.now() >= visit.created_at + VISIT_MS) error(410, 'Ce billet du Cabinet a expiré.');
	error(409, 'Aucun jeton disponible pour une nouvelle proposition.');
}

export async function decide(
	db: D1Database, visit: Visit, id: string, input: z.infer<typeof decisionSchema>
) {
	const readProposal = () => db.prepare(`SELECT *, max(?, ${databaseTime}) AS now FROM propositions WHERE id = ?`)
		.bind(Date.now(), id).first<Proposal & { now: number }>();
	const row = await readProposal();
	if (!row) error(404, 'Proposition inconnue.');
	if (row.ticket_id !== visit.id || !sameHash(row.empreinte, input.empreinte)) error(403, 'Décision non autorisée.');

	// A stake on another jeton can change the fading order. Retry only when the ledger grew during revalidation.
	for (;;) {
		const places = await stakes(db, visit);
		const now = Date.now();
		const visitExpiresAt = visit.created_at + VISIT_MS;
		if (now >= visitExpiresAt) error(401, 'Billet du Cabinet requis.');
		const available = souvenirs(visit, places, now).some(({ id, statut }) => id === row.memory_id && statut !== 'efface');
		const raison = input.decision === 'refuser' ? undefined
			: places.some(({ jeton }) => jeton === row.jeton) ? 'Ce jeton a déjà été misé.'
			: available ? undefined : 'Ce souvenir s’est effacé.';
		const statut = input.decision === 'refuser' ? 'refusee' : raison ? 'caduque' : 'approuvee';
		const update = db.prepare(`UPDATE propositions SET statut = ?, raison = ?
			WHERE id = ? AND ticket_id = ? AND statut = 'en_attente'
			AND expires_at > max(?, ${databaseTime}) AND ? > ${databaseTime}
			AND (SELECT count(*) FROM mises WHERE ticket_id = ?) = ?
			RETURNING statut`)
			.bind(statut, raison ?? null, id, visit.id, now, visitExpiresAt, visit.id, places.length);
		if (await update.first<{ statut: string }>()) return { statut, raison };
		const current = await readProposal();
		if (current && current.now >= visitExpiresAt) error(401, 'Billet du Cabinet requis.');
		if (current?.statut === 'expiree' || (current?.statut === 'en_attente' && current.expires_at <= current.now)) {
			error(410, 'Cette proposition a expiré.');
		}
		if (current?.statut !== 'en_attente') error(409, 'Cette proposition a déjà été traitée.');
	}
}
