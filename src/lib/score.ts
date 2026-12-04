import type { Tally } from '#lib/ledger.ts';

export type Verdict = { title: string; why: string };

/** What the visitor's jetons would pay if their futures arrive: Σ jetons × cote; null while cotes are not established. */
export function gain(jetons: Record<string, number>, tally: Tally): number | null {
	if (!tally.established) return null;
	return Object.entries(jetons).reduce((sum, [id, n]) => sum + n * (tally.lines[id].cote ?? 0), 0);
}

/** A title read from where the jetons went, against what the other visitors chose. */
export function verdict(jetons: Record<string, number>, tally: Tally): Verdict {
	const backed = Object.entries(jetons);
	const placed = backed.reduce((s, [, n]) => s + n, 0);
	if (!placed) return { title: 'Spectateur', why: 'Aucun jeton : vous avez regardé le futur s’effacer.' };
	if (backed.length === 1 && placed === 3) return { title: 'Tapis', why: 'Trois jetons sur un seul futur. Tout ou rien.' };
	const fair = 1 / Object.keys(tally.lines).length;
	const share = backed.reduce((s, [id, n]) => s + n * tally.lines[id].share, 0) / placed;
	if (share < fair) return { title: 'Visionnaire', why: 'Vos futurs sont ceux que les autres visiteurs délaissent.' };
	if (backed.length === 3) return { title: 'Prudent', why: 'Un jeton par futur : vous ne laissez rien au hasard.' };
	return { title: 'Dans le courant', why: 'Vous misez avec la foule sur les futurs les plus attendus.' };
}

/** The inventory's rank, read from how many objects found their date. */
export function rank(results: boolean[]): Verdict {
	const ok = results.filter(Boolean).length;
	if (ok === results.length) return { title: 'Conservateur en chef', why: 'Tous les objets à leur date : rien ne vous échappe.' };
	if (ok >= results.length * 0.75) return { title: 'Archiviste', why: 'Presque tout l’inventaire est sauvé de l’oubli.' };
	if (ok >= results.length * 0.4) return { title: 'Apprenti du musée', why: 'L’encre a pris quelques objets. Le musée vous attend pour un autre tour.' };
	return { title: 'Visiteur distrait', why: 'L’encre a gagné cette fois. Revenez au 3 décembre 2026 pour la rattraper.' };
}
