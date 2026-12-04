import { error } from '@sveltejs/kit';
import { GENESIS, entryHash } from '#lib/ledger.ts';
import { AVIS, CAS, type Cas } from '#lib/recoleur.ts';
import { MOTIFS, type StoredJournalEntry } from '#lib/recolement.ts';

const MISE_REF = /^[0-9a-f-]{36}:[1-3]$/;

export async function readJournal(db: D1Database): Promise<StoredJournalEntry[]> {
	const { results } = await db
		.prepare('SELECT id, mise_ref, decision, motif, prev_hash, hash, created_at, cas, avis FROM journal ORDER BY id')
		.all<StoredJournalEntry>();
	return results;
}

export async function appendJournal(db: D1Database, input: unknown): Promise<void> {
	const { mise_ref, decision, motif, cas } = (input ?? {}) as Record<string, unknown>;
	if (typeof mise_ref !== 'string' || !MISE_REF.test(mise_ref)) error(400, 'Référence de mise invalide.');
	if (decision !== 'acceptee' && decision !== 'a_verifier') error(400, 'Décision invalide.');
	if (typeof motif !== 'string' || !(MOTIFS as readonly string[]).includes(motif)) error(400, 'Motif invalide.');
	if (typeof cas !== 'string' || !(CAS as readonly string[]).includes(cas)) error(400, "Cas d'anomalie invalide.");
	// What the AI proposed follows from the case: it is written here, not taken from the client.
	const avis = AVIS[cas as Cas];

	const last = await db.prepare('SELECT hash FROM journal ORDER BY id DESC LIMIT 1').first<{ hash: string }>();
	const prev_hash = last?.hash ?? GENESIS;
	const hash = await entryHash({ mise_ref, decision, motif, prev_hash, cas, avis });

	// Guard against concurrent appends forking the hash chain.
	const { meta } = await db
		.prepare(
			`INSERT INTO journal (mise_ref, decision, motif, prev_hash, hash, created_at, cas, avis)
			 SELECT ?, ?, ?, ?, ?, ?, ?, ?
			 WHERE COALESCE((SELECT hash FROM journal ORDER BY id DESC LIMIT 1), ?) = ?`
		)
		.bind(mise_ref, decision, motif, prev_hash, hash, Date.now(), cas, avis, GENESIS, prev_hash)
		.run();
	if (!meta.changes) error(409, 'Conflit dans la chaîne du journal : une écriture concurrente a précédé la vôtre.');
}
