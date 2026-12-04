import { env } from 'cloudflare:workers';
import { error, type RequestEvent } from '@sveltejs/kit';
import { memoryIds } from '#lib/collection.ts';
import type { Count, Mise, Source } from '#lib/ledger.ts';

export function platformEnv(): Env {
	if (!env?.DB) error(503, 'Registre indisponible : la base D1 n’est pas branchée.');
	return env;
}

/** Edge rate limit keyed on the client IP; the IP itself is never stored. */
export async function limit(rl: RateLimit, event: RequestEvent, scope?: string) {
	const ip = event.getClientAddress();
	const { success } = await rl.limit({ key: scope ? `${scope}:${ip}` : ip });
	if (!success) error(429, 'Trop de demandes. Le musée vous demande de patienter une minute.');
}

export async function createTicket(db: D1Database, source: Source) {
	const ticket = { id: crypto.randomUUID(), source, started_at: Date.now() };
	await db.prepare('INSERT INTO tickets (id, source, started_at) VALUES (?, ?, ?)').bind(ticket.id, source, ticket.started_at).run();
	return ticket;
}

export async function getTicket(db: D1Database, id: string) {
	const t = await db.prepare('SELECT id, source, started_at FROM tickets WHERE id = ?').bind(id).first<{ id: string; source: Source; started_at: number }>();
	if (!t) error(404, 'Billet inconnu.');
	return t;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Validates untrusted input; idempotent per (ticket, jeton): a retry is "same", a different memory is a 409. */
export function placeMise(db: D1Database, input: unknown): Promise<'created' | 'same'>;
export function placeMise(db: D1Database, input: unknown, approval: D1PreparedStatement): Promise<'created' | 'stale'>;
export async function placeMise(db: D1Database, input: unknown, approval?: D1PreparedStatement) {
	const { ticket, jeton, memory } = (input ?? {}) as Record<string, unknown>;
	if (typeof ticket !== 'string' || !UUID.test(ticket)) error(400, 'Billet invalide.');
	const t = await getTicket(db, ticket);
	if (t.source === 'ia' && !approval) error(403, 'Les mises IA doivent être approuvées dans le Cabinet.');
	if (jeton !== 1 && jeton !== 2 && jeton !== 3) error(400, 'Jeton invalide : 1, 2 ou 3.');
	if (typeof memory !== 'string' || !memoryIds.includes(memory)) error(400, 'Souvenir inconnu.');

	const insert = 'INSERT INTO mises (ticket_id, jeton, memory_id, source, created_at)';
	if (approval) {
		// D1 runs both statements in one transaction. A lost approval race inserts nothing.
		const [decision] = await db.batch([
			approval,
			db.prepare(`${insert} SELECT ?, ?, ?, ?, ? WHERE changes() = 1`)
				.bind(ticket, jeton, memory, t.source, Date.now())
		]);
		return decision.meta.changes === 1 ? 'created' : 'stale';
	}
	const { meta } = await db.prepare(`${insert} VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`)
		.bind(ticket, jeton, memory, t.source, Date.now()).run();
	if (meta.changes) return 'created';
	const prev = await db.prepare('SELECT memory_id FROM mises WHERE ticket_id = ? AND jeton = ?').bind(ticket, jeton).first<{ memory_id: string }>();
	if (prev?.memory_id !== memory) error(409, 'Ce jeton est déjà misé sur un autre souvenir. Rien ne va plus.');
	return 'same';
}

export async function counts(db: D1Database): Promise<Count[]> {
	const { results } = await db.prepare('SELECT memory_id AS memory, source, n FROM totals').all<Count>();
	return results;
}

export async function allMises(db: D1Database): Promise<Mise[]> {
	const { results } = await db
		.prepare('SELECT ticket_id AS ticket, jeton, memory_id AS memory, source FROM mises ORDER BY created_at')
		.all<Mise>();
	return results;
}
