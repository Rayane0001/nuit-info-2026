export type Source = 'humain' | 'ia';
export type Mise = { ticket: string; jeton: number; memory: string; source: Source };
export type Count = { memory: string; source: Source; n: number };
export type Line = { count: number; ia: number; share: number; cote: number | null };
export type Tally = { total: number; established: boolean; leading: string | null; lines: Record<string, Line> };

/** Below this many mises a cote is « non établie »: never show odds built on a handful of visitors. */
export const COTE_MIN = 20;

/** Pari mutuel without house cut: cote = all mises ÷ mises on this memory. */
export function tally(counts: Count[], memoryIds: string[]): Tally {
	const lines: Record<string, Line> = {};
	for (const id of memoryIds) lines[id] = { count: 0, ia: 0, share: 0, cote: null };
	let total = 0;
	for (const c of counts) {
		const l = lines[c.memory];
		if (!l) throw new Error(`Mise on unknown memory: ${c.memory}`);
		l.count += c.n;
		if (c.source === 'ia') l.ia += c.n;
		total += c.n;
	}
	const established = total >= COTE_MIN;
	let leading: string | null = null;
	for (const id of memoryIds) {
		const l = lines[id];
		l.share = total ? l.count / total : 0;
		l.cote = established && l.count ? total / l.count : null;
		if (l.count && (!leading || l.count > lines[leading].count)) leading = id;
	}
	return { total, established, leading, lines };
}

export const countsOf = (mises: Mise[]): Count[] => mises.map((m) => ({ memory: m.memory, source: m.source, n: 1 }));

/** A retry that slipped past idempotency: the same (ticket, jeton) counted twice. */
export const duplicateOf = (mises: Mise[], i: number): Mise[] => [...mises, { ...mises[i] }];

/** The correction: one mise per (ticket, jeton), first one wins. */
export function dedupe(mises: Mise[]): Mise[] {
	const seen = new Set<string>();
	return mises.filter((m) => {
		const k = `${m.ticket}:${m.jeton}`;
		return !seen.has(k) && !!seen.add(k);
	});
}

export const formatShare = (share: number) => `${Math.round(share * 1000) / 10} %`.replace('.', ',');
export const formatCote = (cote: number | null) => (cote === null ? 'cote non établie' : `cote ${cote.toFixed(1).replace('.', ',')} contre 1`);

export type Decision = 'acceptee' | 'a_verifier';
/** `cas` (the anomaly replayed) and `avis` (what the room's AI proposed) came later: older rows have neither. */
export type JournalEntry = { mise_ref: string; decision: Decision; motif: string; prev_hash: string; hash: string; cas?: string | null; avis?: Decision | null };
export const GENESIS = '0'.repeat(64);

export async function sha256(text: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The AI's proposal is sealed with the decision it was made beside; a row from before it is sealed as it always was. */
export const entryHash = (e: Omit<JournalEntry, 'hash'>) => sha256([e.prev_hash, e.mise_ref, e.decision, e.motif, ...(e.cas ? [e.cas, e.avis] : [])].join('|'));

/** Index of the first row whose chain is broken, or -1 when the journal is intact. */
export async function firstBroken(rows: JournalEntry[]): Promise<number> {
	// Hashes are independent of each other: compute them together, then walk the chain.
	const hashes = await Promise.all(rows.map(entryHash));
	return rows.findIndex((r, i) => r.prev_hash !== (i ? rows[i - 1].hash : GENESIS) || r.hash !== hashes[i]);
}
