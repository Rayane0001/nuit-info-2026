import { countsOf, dedupe, duplicateOf, tally, type JournalEntry, type Line, type Mise, type Tally } from '#lib/ledger.ts';

export const MOTIFS = ['doublon-reseau', 'double-clic', 'test-equipe', 'autre-a-instruire'] as const;
export type Motif = (typeof MOTIFS)[number];

export const MOTIF_LABELS: Record<Motif, string> = {
	'doublon-reseau': 'Doublon réseau (renvoi automatique)',
	'double-clic': 'Double clic du visiteur',
	'test-equipe': 'Mise de test de l’équipe',
	'autre-a-instruire': 'Autre anomalie à instruire'
};

export const DECISION_LABELS: Record<JournalEntry['decision'], string> = {
	acceptee: 'Correction acceptée',
	a_verifier: 'Laissée à vérifier'
};

export type StoredJournalEntry = JournalEntry & { id: number; created_at: number };

export type MovedMemory = {
	memory: string;
	avant: Line;
	double: Line;
	corrige: Line;
};

export type ReplayResult = {
	mise: Mise;
	miseRef: string;
	avant: Tally;
	double: Tally;
	corrige: Tally;
	moved: MovedMemory[];
};

/** « 11111111:2 » from « <uuid>:2 » (refs are validated server side). */
export const shortMiseRef = (ref: string) => ref.slice(0, 8) + ref.slice(36);

/** Latest decision wins per mise_ref: a contra-entry can clear or re-open an earlier flag. */
export function countAVerifier(journal: Pick<JournalEntry, 'mise_ref' | 'decision'>[]): number {
	const latest = new Map<string, JournalEntry['decision']>();
	for (const row of journal) latest.set(row.mise_ref, row.decision);
	return [...latest.values()].filter((d) => d === 'a_verifier').length;
}

/** Replays a duplicate of the leading memory's first mise on a copy, never mutating the ledger. */
export function replayDoubleCount(mises: Mise[], memoryIds: string[]): ReplayResult | null {
	const avant = tally(countsOf(mises), memoryIds);
	if (!avant.leading) return null;
	const idx = mises.findIndex((m) => m.memory === avant.leading);
	if (idx < 0) return null;
	const mise = mises[idx];
	const doubled = duplicateOf(mises, idx);
	const double = tally(countsOf(doubled), memoryIds);
	const corrige = tally(countsOf(dedupe(doubled)), memoryIds);
	const moved = memoryIds
		.filter((id) => {
			const [b, d] = [avant.lines[id], double.lines[id]];
			return b.count !== d.count || b.share !== d.share;
		})
		.map((memory) => ({
			memory,
			avant: avant.lines[memory],
			double: double.lines[memory],
			corrige: corrige.lines[memory]
		}));
	return { mise, miseRef: `${mise.ticket}:${mise.jeton}`, avant, double, corrige, moved };
}

function shuffle<T>(items: T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** n ledger rows containing the target mise twice at random positions, never duplicating any other row. */
export function suspects(mises: Mise[], miseRef: string, n = 8, random = Math.random): Mise[] {
	if (n < 2) throw new Error(`suspects requires n >= 2, got ${n}`);
	const unique = dedupe(mises);
	const target = unique.find((m) => `${m.ticket}:${m.jeton}` === miseRef);
	if (!target) throw new Error(`Unknown mise_ref: ${miseRef}`);
	const others = shuffle(
		unique.filter((m) => `${m.ticket}:${m.jeton}` !== miseRef),
		random
	)
		.slice(0, n - 2)
		.map((m) => ({ ...m }));
	return shuffle([{ ...target }, { ...target }, ...others], random);
}
