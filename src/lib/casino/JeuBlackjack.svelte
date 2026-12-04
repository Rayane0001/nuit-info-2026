<script lang="ts">
	import { sound } from '#lib/sound.svelte.ts';
	import { COUPS, banqueTire, conseil, gardienTire, lire, naturel, rend, sabot, saute, valeur, type Carte } from './blackjack.ts';
	import Mise from './Mise.svelte';
	import { PEAGE, PRIX, type Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { touche } from './touches.ts';

	/** `duel`: the same game against the Gardien, for the memory itself, first to two hands. */
	let { partie, duel = false }: { partie: Partie; duel?: boolean } = $props();
	const lui = $derived(duel ? 'Le Gardien' : 'La banque');
	let shoe: Carte[] = [];
	let joueur = $state<Carte[]>([]);
	let banque = $state<Carte[]>([]);
	/** `donne`: the four cards are still coming, nobody plays yet. */
	let phase = $state<'mise' | 'donne' | 'joueur' | 'banque'>('mise');
	const cachee = () => phase === 'donne' || phase === 'joueur';
	let staked = 0;
	let manches = $state({ moi: 0, lui: 0 });
	let avis = $state('');
	let etat = $state('');
	/** Advice asked and advice followed: what listening to the AI was worth is told at the end of each hand. */
	let suivi = $state({ demandes: 0, suivis: 0 });
	let dernier: string | null = null;
	const ferme = $derived(duel && !partie.pret && phase === 'mise' && !partie.rachete);
	const peutDoubler = $derived(!duel && phase === 'joueur' && joueur.length === 2 && staked <= partie.pile);

	const pioche = () => {
		if (shoe.length < 20) shoe = sabot(partie.random);
		return shoe.pop()!;
	};
	const attendre = (ms: number) => new Promise((done) => setTimeout(done, partie.calme ? 0 : ms));
	const mains = () => `Vous : ${joueur.map(lire).join(' ')} (${valeur(joueur).total}). ${lui} : ${cachee() ? `${lire(banque[0])} et une carte cachée` : `${banque.map(lire).join(' ')} (${valeur(banque).total})`}.`;
	function montrer() {
		partie.salle?.cards(joueur, banque, cachee());
		sound.play('carte');
	}

	async function distribuer() {
		if (phase !== 'mise' || partie.busy || ferme || partie.rachete) return;
		if (duel) partie.busy = true;
		else {
			if (partie.mise > partie.pile) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
			partie.open((staked = partie.mise));
		}
		[joueur, banque, avis, dernier] = [[], [], '', null];
		phase = 'donne';
		for (const mine of [true, false, true, false]) {
			if (mine) joueur = [...joueur, pioche()];
			else banque = [...banque, pioche()];
			montrer();
			await attendre(260);
		}
		if (naturel(joueur) || naturel(banque)) return finir();
		phase = 'joueur';
		etat = mains();
	}

	function jouer(coup: keyof typeof COUPS) {
		if (phase !== 'joueur' || (coup === 'doubler' && !peutDoubler)) return;
		if (dernier) suivi.suivis += Number(dernier === coup);
		dernier = null;
		avis = '';
		if (coup === 'rester') return void tourBanque();
		if (coup === 'doubler') {
			partie.open(staked);
			staked *= 2;
		}
		joueur = [...joueur, pioche()];
		montrer();
		if (saute(joueur)) finir();
		else if (coup === 'doubler' || valeur(joueur).total === 21) tourBanque();
		else etat = mains();
	}

	async function tourBanque() {
		phase = 'banque';
		montrer();
		etat = mains();
		await attendre(550);
		while (duel ? gardienTire(banque, joueur) : banqueTire(banque)) {
			banque = [...banque, pioche()];
			montrer();
			etat = mains();
			await attendre(650);
		}
		finir();
	}

	/** The AI says the play that wins most often, and why; it never plays in the visitor's place. */
	function demander() {
		if (phase !== 'joueur' || duel) return;
		const c = conseil(joueur, banque[0], peutDoubler);
		if (!dernier) suivi.demandes++;
		dernier = c.coup;
		avis = `L'IA conseille : ${COUPS[c.coup]}. ${c.pourquoi}`;
	}

	function finir() {
		phase = 'mise';
		montrer();
		const fois = rend(joueur, banque);
		const issue = saute(joueur) ? 'Vous sautez.' : naturel(joueur) && fois > 1 ? 'Blackjack !' : saute(banque) ? `${lui} saute.` : fois > 1 ? 'Vous gagnez la main.' : fois === 1 ? 'Égalité.' : `${lui} gagne la main.`;
		if (!duel) {
			const back = Math.round(staked * fois);
			etat = `${mains()} ${issue} ${back > staked ? `+${back - staked} jetons.` : back ? 'Mise rendue.' : `−${staked} jetons.`}`;
			return partie.close(staked, back);
		}
		partie.busy = false;
		if (fois > 1) manches.moi++;
		else if (fois < 1) manches.lui++;
		etat = `${mains()} ${issue} ${fois === 1 ? 'La manche est rejouée.' : `Manches : vous ${manches.moi}, le Gardien ${manches.lui}.`}`;
		if (manches.moi === 2) {
			etat += ' Le Gardien rend le souvenir.';
			partie.rachete = true;
			partie.salle?.celebrate(true);
			sound.play('gros');
		} else if (manches.lui === 2) {
			etat += ` Le Gardien garde le souvenir et prend ${PEAGE} jetons.`;
			manches = { moi: 0, lui: 0 };
			partie.open(Math.min(PEAGE, partie.pile));
			partie.close(PEAGE, 0);
		}
	}

	const onpart = (part: Part) => part.kind === 'sabot' && (phase === 'mise' ? distribuer() : jouer('tirer'));
	$effect(() => {
		partie.onpart = onpart;
		partie.salle?.cards([], [], false);
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});

	function key(e: KeyboardEvent) {
		const k = touche(e, partie.pause);
		if (k === 'go') void (phase === 'mise' ? distribuer() : jouer('tirer'));
		else if (k === 't') jouer('tirer');
		else if (k === 's') jouer('rester');
		else if (k === 'd') jouer('doubler');
		else if (k === 'c') demander();
		else if (!duel && phase === 'mise' && (k === 'arrowleft' || k === 'arrowright')) partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">
	{#if ferme}Le guichet du Gardien n'ouvre qu'à {PRIX} jetons : il vous en manque {PRIX - partie.pile}.
	{:else}{etat || (duel ? `Le premier à 2 manches gagne. Le Gardien joue le souvenir ; vous, ${PEAGE} jetons.` : 'Approchez de 21 sans dépasser. Distribuez pour commencer.')}{/if}
</p>
{#if avis}<p class="avis" aria-live="polite">{avis}</p>{/if}
{#if !duel && suivi.demandes && phase === 'mise'}<p class="mono suivi">Conseils de l'IA suivis : {suivi.suivis} sur {suivi.demandes}</p>{/if}
<!-- Every button keeps its place from the deal to the last card: only what can be pressed changes. -->
<div class="barre">
	{#if !duel}<Mise {partie} fige={phase !== 'mise' || partie.busy} />{/if}
	<button class="label-btn" class:accent={phase === 'mise'} disabled={phase !== 'mise' || partie.busy || ferme || partie.rachete} onclick={distribuer}><kbd>Espace</kbd> {duel ? (manches.moi || manches.lui ? 'Manche suivante' : 'Défier le Gardien') : 'Distribuer'}</button>
	<button class="label-btn" class:accent={phase === 'joueur'} disabled={phase !== 'joueur'} onclick={() => jouer('tirer')}><kbd>T</kbd> Tirer</button>
	<button class="label-btn" disabled={phase !== 'joueur'} onclick={() => jouer('rester')}><kbd>S</kbd> Rester</button>
	{#if !duel}
		<button class="label-btn" disabled={!peutDoubler} onclick={() => jouer('doubler')}><kbd>D</kbd> Doubler</button>
		<button class="label-btn" disabled={phase !== 'joueur'} onclick={demander}><kbd>C</kbd> Conseil de l'IA</button>
	{/if}
</div>

<style>
	.avis {
		max-width: 38rem;
		margin-inline: auto;
		padding: 0.4rem 0.8rem;
		border-left: 3px solid var(--brass);
		background: rgb(20 20 19 / 0.85);
		font-style: italic;
	}
	.suivi {
		text-align: center;
		color: var(--ink-soft);
	}
</style>
