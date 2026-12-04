import { api } from '#lib/api.ts';
import { memoryById, memoryIds } from '#lib/collection.ts';
import { countsOf, tally, type Count, type Decision, type Mise } from '#lib/ledger.ts';
import { passport } from '#lib/passport.svelte.ts';
import { controler, examiner, manque, type Avis, type Cas, type Ecart } from '#lib/recoleur.ts';
import { MOTIFS_DU_CAS, affiche, numeros, replayAnomaly, suspects, type Motif, type ReplayResult, type StoredJournalEntry } from '#lib/recolement.ts';
import { sound } from '#lib/sound.svelte.ts';

const titre = (id: string) => memoryById(id).title;
/** A ticket is long to read and to compare: on the table each one wears a figure of its own. */
export const FIGURES = [
	{ signe: '♠', nom: 'pique', rouge: false },
	{ signe: '♥', nom: 'cœur', rouge: true },
	{ signe: '♦', nom: 'carreau', rouge: true },
	{ signe: '♣', nom: 'trèfle', rouge: false },
	{ signe: '★', nom: 'étoile', rouge: true },
	{ signe: '▲', nom: 'triangle', rouge: false },
	{ signe: '●', nom: 'rond', rouge: true },
	{ signe: '■', nom: 'carré', rouge: false }
	// U+FE0E: the figure is drawn as text, never swapped for a colour emoji.
].map((f) => ({ ...f, signe: `${f.signe}︎` }));

/**
 * One inquiry in the Récolement room. The real ledger, its counter and the journal are read once; an anomaly is then replayed on a copy
 * and laid on a table as pieces: the visitor finds the piece in cause (or asks the Récoleur), compares, and stamps a decision that goes to the journal.
 */
export class Enquete {
	loading = $state(true);
	erreur = $state<string | null>(null);
	mises = $state.raw<Mise[]>([]);
	/** The museum's counter, kept beside the rows. */
	compteur = $state.raw<Count[]>([]);
	journal = $state.raw<StoredJournalEntry[]>([]);
	/** The first decision whose seal no longer holds, -1 when none, nothing while the seals are being checked. */
	broken = $state<number | null>(null);

	replay = $state.raw<ReplayResult | null>(null);
	/** Rows of the copy, two of them in cause: the pieces of a duplicate or of a conflict. */
	main = $state.raw<Mise[]>([]);
	/** One piece per memory, the counter against the rows: the pieces of a missing row. */
	dominos = $state.raw<Ecart[]>([]);
	fausses = $state<number[]>([]);
	trouve = $state(false);
	/** The Récoleur was asked to show the anomaly instead of the visitor finding it. */
	parIA = $state(false);
	secondes = $state(0);
	motif = $state<Motif>(MOTIFS_DU_CAS.doublon[0]);
	envoi = $state(false);
	refus = $state<string | null>(null);
	decision = $state<Decision | null>(null);
	/** How many times pieces were laid: a new game is laid afresh. */
	donnes = $state(0);
	/** The kinds of anomaly this visitor has decided on, and the stars each find earned. */
	faits = $state<Cas[]>([]);
	notes = $state<Partial<Record<Cas, number>>>({});
	#depuis = 0;

	base = $derived(tally(countsOf(this.mises), memoryIds));
	tete = $derived(this.base.leading ? memoryById(this.base.leading) : null);
	/** What the two controls find in the real ledger, by kind of anomaly. */
	controles = $derived(controler(this.mises, this.compteur, memoryIds));
	anomalies = $derived(this.controles.doublon + this.controles.conflit + this.controles.manquant);
	#numero = $derived(numeros(this.mises));
	/** A ticket as the room names it: its number in the ledger, where its id is 36 characters nobody can read. */
	numero = (ticket: string) => `n° ${this.#numero.get(ticket) ?? '?'}`;
	/** What the room's AI finds in the copy, and its proposal. */
	constat = $derived.by((): Avis | null => {
		if (!this.replay) return null;
		// On the table a ticket also wears its figure: the Récoleur points at the card as the visitor sees it.
		const billet = (ticket: string) => `${this.figures.get(ticket)?.signe ?? ''} ${this.numero(ticket)}`.trim();
		if (this.replay.cas !== 'manquant') return examiner([...this.mises, this.replay.intrus], billet)[0] ?? null;
		const ecart = this.dominos.find((d) => d.compteur !== d.lignes);
		return ecart ? manque(ecart, titre) : null;
	});
	affiche = $derived(affiche(this.base, this.anomalies, this.replay, this.trouve, this.decision));
	/** Before, with the anomaly, after correction: every figure of the replay, whatever was decided. */
	comparaison = $derived(this.replay ? affiche(this.base, 0, this.replay, true, null).chiffres : []);
	/** Three stars for a find at the first touch, one less per wrong piece, one when the Récoleur had to show it. */
	etoiles = $derived(this.parIA ? 1 : Math.max(1, 3 - this.fausses.length));
	/** How many pieces lie on the table. */
	pieces = $derived(this.replay?.cas === 'manquant' ? this.dominos.length : this.main.length);
	/** The figure each ticket of the hand wears. */
	figures = $derived(new Map([...new Set(this.main.map((m) => m.ticket))].map((ticket, i) => [ticket, FIGURES[i % FIGURES.length]])));

	async charger() {
		try {
			const data = await api<{ mises: Mise[]; compteur: Count[]; journal: StoredJournalEntry[] }>('/api/registre');
			[this.mises, this.compteur, this.journal] = [data.mises, data.compteur, data.journal];
		} catch (e) {
			this.erreur = (e as Error).message;
		} finally {
			this.loading = false;
		}
	}

	donner(cas: Cas) {
		const next = replayAnomaly(this.mises, memoryIds, cas);
		if (!next) throw new Error('Aucune mise à rejouer : le registre est vide.');
		this.replay = next;
		this.main = cas === 'manquant' ? [] : suspects(this.mises, next.miseRef, 8, Math.random, next.intrus);
		// In the copy the counter still holds what it counted; only the rows lost one.
		// Laid from a memory picked at random, so the domino in cause is not always the first.
		const debut = Math.floor(Math.random() * memoryIds.length);
		this.dominos = cas === 'manquant' ? [...memoryIds.slice(debut), ...memoryIds.slice(0, debut)].map((memory) => ({ memory, compteur: next.avant.lines[memory].count, lignes: next.double.lines[memory].count })) : [];
		this.fausses = [];
		this.trouve = this.parIA = false;
		this.decision = this.refus = null;
		this.motif = MOTIFS_DU_CAS[cas][0];
		this.donnes++;
		this.#depuis = Date.now();
		sound.play('carte');
	}

	/** Is piece `i` one of those the anomaly sits on. */
	enCause = (i: number) => {
		if (!this.replay) return false;
		if (this.replay.cas === 'manquant') return this.dominos[i]?.memory === this.replay.mise.memory;
		const m = this.main[i];
		return !!m && `${m.ticket}:${m.jeton}` === this.replay.miseRef;
	};

	choisir(i: number) {
		if (!this.replay || this.trouve || this.fausses.includes(i) || i < 0 || i >= this.pieces) return;
		if (!this.enCause(i)) {
			sound.play('perdu');
			return void (this.fausses = [...this.fausses, i]);
		}
		this.secondes = Math.floor((Date.now() - this.#depuis) / 1000);
		this.trouve = true;
		sound.play('gagne');
	}

	demander() {
		if (this.replay && !this.trouve) this.trouve = this.parIA = true;
	}

	async decider(decision: Decision) {
		if (!this.replay || !this.trouve || this.envoi || this.decision) return;
		this.envoi = true;
		this.refus = null;
		const { cas, miseRef } = this.replay;
		try {
			this.journal = await api<StoredJournalEntry[]>('/api/registre', 'POST', { mise_ref: miseRef, decision, motif: this.motif, cas });
			this.decision = decision;
			if (!this.faits.includes(cas)) this.faits = [...this.faits, cas];
			this.notes = { ...this.notes, [cas]: this.etoiles };
			passport.stamp('recolement');
		} catch (e) {
			this.refus = (e as Error).message;
		} finally {
			this.envoi = false;
		}
	}
}
