import type { Count, Decision, JournalEntry, Mise } from '#lib/ledger.ts';

/**
 * The Récoleur is the AI of the Récolement room. It is a rule, not a talker: it applies the museum's two controls
 * (one ticket poses each of its jetons once; the counter says what the rows say), shows what breaks them, and says what it would do.
 * It only proposes. When the data cannot tell which row is right, it says so and proposes to leave the anomaly to be checked.
 */
export const CAS = ['doublon', 'conflit', 'manquant'] as const;
export type Cas = (typeof CAS)[number];

export const CAS_LABELS: Record<Cas, string> = { doublon: 'Donnée en double', conflit: 'Donnée incohérente', manquant: 'Donnée manquante' };

/** What it proposes for each kind of anomaly: the server stores this beside the visitor's decision, never what a client claims. */
export const AVIS: Record<Cas, Decision> = { doublon: 'acceptee', conflit: 'a_verifier', manquant: 'acceptee' };

/** What it found (`pourquoi`, one sentence of evidence) and what it proposes (`conseil`), in the few words a card table allows. */
export type Avis = { cas: Cas; avis: Decision; pourquoi: string; conseil: string };
const CONSEIL: Record<Cas, string> = {
	doublon: 'retirer la copie, le chiffre redevient exact.',
	conflit: "laisser à vérifier. Garder le premier ne serait qu'une estimation.",
	manquant: "rétablir le chiffre d'après le compteur. Une estimation, tant que la ligne n'est pas retrouvée."
};
export type Constat = Avis & {
	ref: string;
	/** The two rows that share one ticket and one jeton, in the order they were received. */
	premier: Mise;
	second: Mise;
};

/** Every pair of rows that breaks the rule, with the evidence in plain words. `billet` names a ticket the way the room shows it. */
export function examiner(mises: Mise[], billet = (ticket: string) => ticket.slice(0, 8)): Constat[] {
	const seen = new Map<string, Mise>();
	const constats: Constat[] = [];
	for (const second of mises) {
		const ref = `${second.ticket}:${second.jeton}`;
		const premier = seen.get(ref);
		if (!premier) {
			seen.set(ref, second);
			continue;
		}
		const cas: Cas = premier.memory === second.memory ? 'doublon' : 'conflit';
		const jeton = `Le billet ${billet(second.ticket)} a posé son jeton ${second.jeton}`;
		constats.push({
			cas,
			ref,
			premier,
			second,
			avis: AVIS[cas],
			pourquoi: cas === 'doublon' ? `${jeton} deux fois sur le même souvenir : il est compté deux fois.` : `${jeton} sur deux souvenirs : rien ne dit lequel est le bon.`,
			conseil: CONSEIL[cas]
		});
	}
	return constats;
}

export type Ecart = { memory: string; compteur: number; lignes: number };

/** The second control. The museum keeps a counter beside its rows, raised by one each time a jeton is posed: both must say the same. */
export function rapprocher(mises: Mise[], compteur: Count[], memoryIds: string[]): Ecart[] {
	const sum = (rows: { memory: string; n: number }[], id: string) => rows.reduce((n, row) => n + (row.memory === id ? row.n : 0), 0);
	const lignes = mises.map((m) => ({ memory: m.memory, n: 1 }));
	return memoryIds.map((memory) => ({ memory, compteur: sum(compteur, memory), lignes: sum(lignes, memory) })).filter((e) => e.compteur !== e.lignes);
}

/** Both controls on one ledger: how many anomalies of each kind they find. */
export function controler(mises: Mise[], compteur: Count[], memoryIds: string[]): Record<Cas, number> {
	const paires = examiner(mises);
	const n = (cas: Cas) => paires.filter((c) => c.cas === cas).length;
	return { doublon: n('doublon'), conflit: n('conflit'), manquant: rapprocher(mises, compteur, memoryIds).length };
}

/** A row the counter saw and the ledger no longer has: the figure can be put back from the counter, the row itself cannot. */
export const manque = (e: Ecart, titre: (memory: string) => string): Avis => ({
	cas: 'manquant',
	avis: AVIS.manquant,
	pourquoi: `Le compteur a vu passer ${e.compteur} jetons pour « ${titre(e.memory)} », le registre n'en garde que ${e.lignes} ligne${e.lignes > 1 ? 's' : ''} : il en manque ${e.compteur - e.lignes}.`,
	conseil: CONSEIL.manquant
});

/** How often the visitors decided as the Récoleur proposed: its own figure can be checked too. */
export function suivi(journal: Pick<JournalEntry, 'decision' | 'avis'>[]): { suivis: number; total: number } {
	const avec = journal.filter((row) => row.avis);
	return { suivis: avec.filter((row) => row.decision === row.avis).length, total: avec.length };
}
