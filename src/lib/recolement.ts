import { countsOf, dedupe, formatShare, tally, type Decision, type JournalEntry, type Line, type Mise, type Tally } from '#lib/ledger.ts';
import type { Cas } from '#lib/recoleur.ts';

export const MOTIFS = ['doublon-reseau', 'double-clic', 'test-equipe', 'erreur-saisie', 'copies-fusionnees', 'ligne-perdue', 'ligne-effacee', 'autre-a-instruire'] as const;
export type Motif = (typeof MOTIFS)[number];

export const MOTIF_LABELS: Record<Motif, string> = {
	'doublon-reseau': 'Le réseau a envoyé le jeton deux fois',
	'double-clic': 'Le visiteur a cliqué deux fois',
	'test-equipe': 'Un essai de l’équipe du musée',
	'erreur-saisie': 'Une erreur de saisie',
	'copies-fusionnees': 'Deux copies du registre mal fusionnées',
	'ligne-perdue': 'Une ligne perdue à la sauvegarde',
	'ligne-effacee': 'Une ligne effacée par erreur',
	'autre-a-instruire': 'Autre cause, à chercher'
};
/** The causes a visitor is offered for each kind of anomaly; the journal accepts them all. */
export const MOTIFS_DU_CAS: Record<Cas, Motif[]> = {
	doublon: ['doublon-reseau', 'double-clic', 'autre-a-instruire'],
	conflit: ['erreur-saisie', 'copies-fusionnees', 'autre-a-instruire'],
	manquant: ['ligne-perdue', 'ligne-effacee', 'autre-a-instruire']
};

export const DECISION_LABELS: Record<JournalEntry['decision'], string> = {
	acceptee: 'Correction appliquée',
	a_verifier: 'À revérifier'
};

export type StoredJournalEntry = JournalEntry & { id: number; created_at: number };

export type MovedMemory = {
	memory: string;
	avant: Line;
	double: Line;
	corrige: Line;
	/** In a conflict: this memory's line if the second row was the right one. */
	autre: Line | null;
};

export type ReplayResult = {
	cas: Cas;
	mise: Mise;
	/** The row in cause: slipped into the copy or, when a row is `manquant`, taken out of it. */
	intrus: Mise;
	miseRef: string;
	avant: Tally;
	/** The copy with its anomaly. */
	double: Tally;
	/** The museum's rule applied: the first row received is kept, or the figure is put back from the counter. */
	corrige: Tally;
	/** In a conflict the rule is only an estimate: this is the result if the second row was the right one. */
	autre: Tally | null;
	moved: MovedMemory[];
};

/** How many jetons too many on the runner-up it would take to change which memory leads: the size of an anomaly that matters. */
export function marge(t: Tally): { second: string; ecart: number } | null {
	if (!t.leading) return null;
	const second = Object.keys(t.lines)
		.filter((id) => id !== t.leading)
		.reduce<string | null>((best, id) => (best === null || t.lines[id].count > t.lines[best].count ? id : best), null);
	return second ? { second, ecart: t.lines[t.leading].count - t.lines[second].count + 1 } : null;
}

/** `detail`: the jetons behind the share, « 175 sur 257 ». */
export type Chiffre = { label: string; valeur: string; detail?: string; ton?: 'vermillon' | 'pale' };
/** What the room writes on its wall: the figure, and in one word whether it can be trusted (`sur`: it can). */
export type Affiche = { chiffres: Chiffre[]; verdict: string; sur: boolean; note: string };
/** The figure as it stands now, among those the wall shows. */
export const actuel = (a: Affiche, decision: Decision | null) => a.chiffres[a.chiffres.length === 1 ? 0 : decision === 'acceptee' ? 2 : 1].valeur;

/**
 * The figure and its verdict at each moment of the inquiry. The real ledger is trusted when the control finds nothing in it (`anomalies`).
 * A replay happens on a copy: the figure with the anomaly is doubtful until the visitor decides, then corrected, estimated or left to be checked.
 */
export function affiche(base: Tally, anomalies: number, replay: ReplayResult | null, trouve: boolean, decision: Decision | null): Affiche {
	const lead = base.leading;
	if (!lead) return { chiffres: [{ label: 'aucun jeton posé', valeur: '—' }], verdict: 'EN ATTENTE', sur: false, note: "Personne n'a encore misé : aucun chiffre à vérifier pour l'instant." };
	const part = (t: Tally) => formatShare(t.lines[lead].share);
	if (!replay) {
		const { count } = base.lines[lead];
		const chiffres = [{ label: `${count} jeton${count > 1 ? 's' : ''} sur ${base.total}`, valeur: part(base) }];
		if (anomalies) return { chiffres, verdict: 'À VÉRIFIER', sur: false, note: `${anomalies} anomalie${anomalies > 1 ? 's' : ''} dans le registre.` };
		return { chiffres, verdict: 'FIABLE', sur: true, note: `${base.total} lignes contrôlées : aucune en double, aucune incohérente, aucune manquante.` };
	}
	const chiffre = (label: string, t: Tally, ton?: Chiffre['ton']): Chiffre => ({ label, valeur: part(t), detail: `${t.lines[lead].count} sur ${t.total}`, ton });
	const avant = chiffre('Avant', replay.avant, 'pale');
	const avec = chiffre("Avec l'anomalie", replay.double, 'vermillon');
	const apres = chiffre('Après correction', replay.corrige);
	const autre = replay.autre ? [chiffre('Si la seconde ligne était la bonne', replay.autre, 'pale')] : [];
	if (decision === 'a_verifier') return { chiffres: [avant, avec], verdict: 'À VÉRIFIER', sur: false, note: 'Anomalie laissée telle quelle et notée au journal : ce chiffre attend une vérification.' };
	if (decision === 'acceptee') {
		const chiffres = [avant, { ...avec, ton: 'pale' as const }, apres, ...autre];
		if (replay.cas === 'doublon') return { chiffres, verdict: 'CORRIGÉ', sur: true, note: 'Doublon retiré : le chiffre est de nouveau exact.' };
		const note = replay.cas === 'conflit' ? "Première ligne gardée : c'est la règle du musée, pas une preuve. Le chiffre corrigé est une estimation." : "Chiffre rétabli d'après le compteur : une estimation, tant que la ligne perdue n'est pas retrouvée.";
		return { chiffres, verdict: 'ESTIMÉ', sur: true, note };
	}
	return { chiffres: trouve ? [avant, avec, apres, ...autre] : [avant, avec], verdict: 'DOUTEUX', sur: false, note: `Copie d'exercice : ${EXERCICE[replay.cas]}.` };
}
const EXERCICE: Record<Cas, string> = { doublon: 'un jeton y est compté deux fois', conflit: 'un même jeton y est posé sur deux souvenirs', manquant: 'une ligne y manque' };

/**
 * Whether a reading of the replay puts another memory in the lead: with the anomaly, or in a conflict if the second row was the right one.
 * Null when the lead holds in every reading: the error moves the figure, not the result.
 */
export function bascule(replay: ReplayResult): { si: 'anomalie' | 'seconde'; memory: string } | null {
	const lead = replay.avant.leading;
	if (replay.double.leading && replay.double.leading !== lead) return { si: 'anomalie', memory: replay.double.leading };
	if (replay.autre?.leading && replay.autre.leading !== lead) return { si: 'seconde', memory: replay.autre.leading };
	return null;
}

/** Tickets numbered in the order they first posed a jeton: a number a visitor can say, where the id is 36 characters of hexadecimal. */
export function numeros(mises: Mise[]): Map<string, number> {
	const map = new Map<string, number>();
	for (const m of mises) if (!map.has(m.ticket)) map.set(m.ticket, map.size + 1);
	return map;
}

/** « 11111111:2 » from « <uuid>:2 » (refs are validated server side). */
export const shortMiseRef = (ref: string) => ref.slice(0, 8) + ref.slice(36);

/** Latest decision wins per mise_ref: a contra-entry can clear or re-open an earlier flag. */
export function countAVerifier(journal: Pick<JournalEntry, 'mise_ref' | 'decision'>[]): number {
	const latest = new Map<string, JournalEntry['decision']>();
	for (const row of journal) latest.set(row.mise_ref, row.decision);
	return [...latest.values()].filter((d) => d === 'a_verifier').length;
}

/**
 * Replays one anomaly on a copy, never mutating the ledger. The leading memory's first mise comes a second time,
 * as it was (`doublon`) or posed on another memory (`conflit`, the runner-up when there is one), or it is lost (`manquant`).
 */
export function replayAnomaly(mises: Mise[], memoryIds: string[], cas: Cas = 'doublon'): ReplayResult | null {
	const avant = tally(countsOf(mises), memoryIds);
	if (!avant.leading) return null;
	const idx = mises.findIndex((m) => m.memory === avant.leading);
	if (idx < 0) return null;
	const mise = mises[idx];
	const ailleurs = marge(avant)?.second;
	if (cas === 'conflit' && !ailleurs) return null;
	const intrus: Mise = cas === 'conflit' ? { ...mise, memory: ailleurs! } : { ...mise };
	const copie = cas === 'manquant' ? mises.filter((_, i) => i !== idx) : [...mises, intrus];
	const double = tally(countsOf(copie), memoryIds);
	// A lost row cannot be rebuilt from the rows: the counter, which saw it pass, gives the figure back.
	const corrige = cas === 'manquant' ? avant : tally(countsOf(dedupe(copie)), memoryIds);
	const autre = cas === 'conflit' ? tally(countsOf(mises.map((m, i) => (i === idx ? intrus : m))), memoryIds) : null;
	const moved = memoryIds
		.filter((id) => {
			const [b, d] = [avant.lines[id], double.lines[id]];
			return b.count !== d.count || b.share !== d.share;
		})
		.map((memory) => ({
			memory,
			avant: avant.lines[memory],
			double: double.lines[memory],
			corrige: corrige.lines[memory],
			autre: autre?.lines[memory] ?? null
		}));
	return { cas, mise, intrus, miseRef: `${mise.ticket}:${mise.jeton}`, avant, double, corrige, autre, moved };
}

function shuffle<T>(items: T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** n ledger rows containing the target mise and its `intrus` (a plain copy by default) at random positions, never duplicating any other row. */
export function suspects(mises: Mise[], miseRef: string, n = 8, random = Math.random, intrus?: Mise): Mise[] {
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
	return shuffle([{ ...target }, { ...(intrus ?? target) }, ...others], random);
}
