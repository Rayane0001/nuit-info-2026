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
