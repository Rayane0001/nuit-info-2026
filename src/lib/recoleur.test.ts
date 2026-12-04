import { describe, expect, it } from 'vitest';
import { countsOf, tally, type Mise } from '#lib/ledger.ts';
import { AVIS, controler, examiner, manque, rapprocher, suivi } from '#lib/recoleur.ts';
import { actuel, affiche, bascule, marge, numeros, replayAnomaly, suspects } from '#lib/recolement.ts';

const ids = ['glacier', 'plastique', 'toit'];
const t1 = '11111111-1111-1111-1111-111111111111';
const t2 = '22222222-2222-2222-2222-222222222222';
const mise = (ticket: string, jeton: number, memory: string, source: Mise['source'] = 'humain'): Mise => ({ ticket, jeton, memory, source });
const titre = (id: string) => id.toUpperCase();
const ledger = [mise(t1, 1, 'glacier'), mise(t1, 2, 'glacier'), mise(t1, 3, 'plastique'), mise(t2, 1, 'glacier', 'ia'), mise(t2, 2, 'plastique')];

describe('the Récoleur', () => {
	it('finds nothing in a ledger that follows the rule', () => {
		expect(examiner(ledger)).toEqual([]);
	});

	it('proposes to remove an exact duplicate, with the two rows as evidence', () => {
		const replay = replayAnomaly(ledger, ids)!;
		const [constat, ...rest] = examiner([...ledger, replay.intrus]);
		expect(rest).toEqual([]);
		expect(constat).toMatchObject({ cas: 'doublon', ref: `${t1}:1`, avis: 'acceptee', premier: ledger[0], second: replay.intrus });
		expect(constat.pourquoi).toBe('Le billet 11111111 a posé son jeton 1 deux fois sur le même souvenir : il est compté deux fois.');
		expect(constat.conseil).toContain('le chiffre redevient exact');
		// The room names a ticket by its number in the ledger, not by its id.
		const n = numeros(ledger);
		expect([n.get(t1), n.get(t2)]).toEqual([1, 2]);
		expect(examiner([...ledger, replay.intrus], (ticket) => `n° ${n.get(ticket)}`)[0].pourquoi).toContain('Le billet n° 1 a posé son jeton 1 deux fois');
	});

	it('does not pretend to know which of two contradicting rows is right: it proposes to leave them to be checked', () => {
		const replay = replayAnomaly(ledger, ids, 'conflit')!;
		expect(replay.intrus).toEqual({ ...ledger[0], memory: 'plastique' });
		const [constat] = examiner([...ledger, replay.intrus]);
		expect(constat).toMatchObject({ cas: 'conflit', avis: 'a_verifier', premier: { memory: 'glacier' }, second: { memory: 'plastique' } });
		expect(constat.pourquoi).toContain('sur deux souvenirs : rien ne dit lequel est le bon');
		expect(constat.conseil).toContain('estimation');
		expect(AVIS).toEqual({ doublon: 'acceptee', conflit: 'a_verifier', manquant: 'acceptee' });
	});

	it('reconciles the counter with the rows: a row the counter saw and the ledger lost is found, and put back as an estimate', () => {
		const compteur = countsOf(ledger);
		expect(rapprocher(ledger, compteur, ids)).toEqual([]);
		const replay = replayAnomaly(ledger, ids, 'manquant')!;
		const copie = ledger.filter((m) => m !== replay.mise);
		const ecarts = rapprocher(copie, compteur, ids);
		expect(ecarts).toEqual([{ memory: 'glacier', compteur: 3, lignes: 2 }]);
		const avis = manque(ecarts[0], titre);
		expect(avis).toMatchObject({ cas: 'manquant', avis: 'acceptee' });
		expect(avis.pourquoi).toBe("Le compteur a vu passer 3 jetons pour « GLACIER », le registre n'en garde que 2 lignes : il en manque 1.");
		expect(avis.conseil).toContain('estimation');
	});

	it('is itself kept count of: how often the visitors decided as it proposed', () => {
		expect(suivi([])).toEqual({ suivis: 0, total: 0 });
		const journal = [
			{ decision: 'acceptee' as const, avis: 'acceptee' as const },
			{ decision: 'acceptee' as const, avis: 'a_verifier' as const },
			// A row from before the AI: neither followed nor contradicted.
			{ decision: 'a_verifier' as const, avis: null }
		];
		expect(suivi(journal)).toEqual({ suivis: 1, total: 2 });
	});
});

describe('a jeton in conflict', () => {
	it('gives two possible corrected results: the first row kept (the rule), or the second', () => {
		const replay = replayAnomaly(ledger, ids, 'conflit')!;
		expect([replay.avant.total, replay.double.total, replay.corrige.total, replay.autre!.total]).toEqual([5, 6, 5, 5]);
		expect(replay.corrige.lines).toEqual(replay.avant.lines);
		expect([replay.autre!.lines.glacier.count, replay.autre!.lines.plastique.count]).toEqual([2, 3]);
		// Here the anomaly is not a detail: the other reading changes which memory leads.
		expect([replay.corrige.leading, replay.autre!.leading]).toEqual(['glacier', 'plastique']);
		expect(replay.moved.find((row) => row.memory === 'plastique')).toMatchObject({ avant: { count: 2 }, double: { count: 3 }, corrige: { count: 2 }, autre: { count: 3 } });
		expect(replayAnomaly(ledger, ids)!.autre).toBeNull();
	});

	it('cannot be replayed with a single memory, and its two rows are both among the suspects', () => {
		expect(replayAnomaly([mise(t1, 1, 'glacier')], ['glacier'], 'conflit')).toBeNull();
		const replay = replayAnomaly(ledger, ids, 'conflit')!;
		const pair = suspects(ledger, replay.miseRef, 4, () => 0.5, replay.intrus).filter((m) => `${m.ticket}:${m.jeton}` === replay.miseRef);
		expect(pair.map((m) => m.memory).sort()).toEqual(['glacier', 'plastique']);
	});
});

describe('marge', () => {
	it('says how many jetons too many on the runner-up would change the leader', () => {
		const replay = replayAnomaly(ledger, ids)!;
		expect(marge(replay.avant)).toEqual({ second: 'plastique', ecart: 2 });
		expect(marge(replayAnomaly([mise(t1, 1, 'glacier')], ['glacier'])!.avant)).toBeNull();
	});
});

describe('what the wall says of the figure', () => {
	it('trusts a figure the control finds nothing in, doubts it while an anomaly is replayed, then says what was decided', () => {
		const doublon = replayAnomaly(ledger, ids)!;
		const base = doublon.avant;
		expect(affiche(base, 0, null, false, null)).toMatchObject({ verdict: 'FIABLE', sur: true, chiffres: [{ label: '3 jetons sur 5', valeur: '60 %' }] });
		expect(affiche(base, 1, null, false, null)).toMatchObject({ verdict: 'À VÉRIFIER', sur: false });
		expect(affiche(tally([], ids), 0, null, false, null)).toMatchObject({ verdict: 'EN ATTENTE', sur: false });

		const doute = affiche(base, 0, doublon, false, null);
		expect(doute).toMatchObject({ verdict: 'DOUTEUX', sur: false });
		expect(doute.chiffres.map((c) => c.valeur)).toEqual(['60 %', '66,7 %']);
		expect(actuel(doute, null)).toBe('66,7 %');
		expect(affiche(base, 0, doublon, true, null).chiffres.map((c) => c.label)).toEqual(['Avant', "Avec l'anomalie", 'Après correction']);

		const corrige = affiche(base, 0, doublon, true, 'acceptee');
		expect(corrige).toMatchObject({ verdict: 'CORRIGÉ', sur: true });
		expect(actuel(corrige, 'acceptee')).toBe('60 %');
		const laisse = affiche(base, 0, doublon, true, 'a_verifier');
		expect(laisse).toMatchObject({ verdict: 'À VÉRIFIER', sur: false });
		expect(actuel(laisse, 'a_verifier')).toBe('66,7 %');
	});

	it('calls the correction of a conflict an estimate, and shows the other reading beside it', () => {
		const conflit = replayAnomaly(ledger, ids, 'conflit')!;
		const estime = affiche(conflit.avant, 0, conflit, true, 'acceptee');
		expect(estime.verdict).toBe('ESTIMÉ');
		expect(estime.chiffres.map((c) => c.valeur)).toEqual(['60 %', '50 %', '60 %', '40 %']);
		expect(estime.chiffres.at(-1)!.label).toBe('Si la seconde ligne était la bonne');
		// The jetons behind each share, and the one reading that changes which memory leads.
		expect(estime.chiffres.map((c) => c.detail)).toEqual(['3 sur 5', '3 sur 6', '3 sur 5', '2 sur 5']);
		expect(bascule(conflit)).toEqual({ si: 'seconde', memory: 'plastique' });
		expect(bascule(replayAnomaly(ledger, ids)!)).toBeNull();
	});

	it('counts what both controls find in a ledger, by kind of anomaly', () => {
		const compteur = countsOf(ledger);
		expect(controler(ledger, compteur, ids)).toEqual({ doublon: 0, conflit: 0, manquant: 0 });
		const faux = [...ledger, replayAnomaly(ledger, ids)!.intrus, replayAnomaly(ledger, ids, 'conflit')!.intrus];
		expect(controler(faux, countsOf(faux), ids)).toEqual({ doublon: 1, conflit: 1, manquant: 0 });
		expect(controler(ledger.slice(1), compteur, ids)).toEqual({ doublon: 0, conflit: 0, manquant: 1 });
	});

	it('shows what a missing row takes from the figure, and calls the figure put back from the counter an estimate', () => {
		const manquant = replayAnomaly(ledger, ids, 'manquant')!;
		expect([manquant.avant.total, manquant.double.total, manquant.corrige.total, manquant.autre]).toEqual([5, 4, 5, null]);
		expect(manquant.miseRef).toBe(`${t1}:1`);
		const doute = affiche(manquant.avant, 0, manquant, true, null);
		expect(doute).toMatchObject({ verdict: 'DOUTEUX', note: "Copie d'exercice : une ligne y manque." });
		expect(doute.chiffres.map((c) => c.valeur)).toEqual(['60 %', '50 %', '60 %']);
		expect(affiche(manquant.avant, 0, manquant, true, 'acceptee')).toMatchObject({ verdict: 'ESTIMÉ', sur: true });
		expect(actuel(affiche(manquant.avant, 0, manquant, true, 'a_verifier'), 'a_verifier')).toBe('50 %');
	});
});
