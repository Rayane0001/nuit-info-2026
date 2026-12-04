<script lang="ts">
	import { touche } from '#lib/casino/touches.ts';
	import { CAS, CAS_LABELS, type Cas } from '#lib/recoleur.ts';
	import { memoryById } from '#lib/collection.ts';
	import { DECISION_LABELS, MOTIFS_DU_CAS, MOTIF_LABELS, bascule } from '#lib/recolement.ts';
	import Cartes from './Cartes.svelte';
	import Dominos from './Dominos.svelte';
	import type { Enquete } from './enquete.svelte.ts';
	import Tapis from './Tapis.svelte';
	import './pieces.css';

	/**
	 * One of the Récoleur's three tables. Each has its own game, and all three go the same way: find the piece in cause,
	 * compare the figure before and after, decide. `ontable`, `onjournal`: on to another table, or to the decision on the wall.
	 */
	let { enquete, cas, ontable, onjournal }: { enquete: Enquete; cas: Cas; ontable: (cas: Cas) => void; onjournal: () => void } = $props();

	const JEUX = { doublon: Cartes, conflit: Tapis, manquant: Dominos };
	/** What to look for: a few words, the ones that matter set strong, and under them how to read a piece. */
	const REGLE: Record<Cas, { debut: string; fort: string; fin: string; lire: string }> = {
		doublon: { debut: 'Deux cartes sont ', fort: 'identiques', fin: '. Touchez-en une.', lire: 'Une carte = un jeton posé · symbole = le billet · chiffre = n° du jeton' },
		conflit: { debut: 'Un même jeton est posé sur ', fort: 'deux souvenirs', fin: '. Touchez-le.', lire: 'Un jeton ne se pose qu’une fois, sur un seul souvenir' },
		manquant: { debut: 'Un domino porte ', fort: 'deux nombres différents', fin: '. Touchez-le.', lire: 'À gauche le compteur du musée · à droite les lignes du registre' }
	};
	/** The find, named as loudly as the pieces show it. */
	const TROUVE: Record<Cas, string> = { doublon: 'Compté deux fois', conflit: 'Posé sur deux souvenirs', manquant: 'Une ligne a disparu' };
	const CORRIGER: Record<Cas, string> = { doublon: 'Retirer la copie', conflit: 'Garder le premier', manquant: 'Rétablir d’après le compteur' };
	const Jeu = $derived(JEUX[cas]);
	const pret = $derived(enquete.replay?.cas === cas);
	/** The first table this visitor has not decided at yet. */
	const suivante = $derived(CAS.find((c) => !enquete.faits.includes(c)) ?? null);
	const total = $derived(CAS.reduce((n, c) => n + (enquete.notes[c] ?? 0), 0));
	const change = $derived(enquete.replay && bascule(enquete.replay));

	// Sitting down is asking for the game: the pieces are laid at once, nothing to press first.
	$effect(() => {
		if (!enquete.loading && enquete.tete && enquete.replay?.cas !== cas) enquete.donner(cas);
	});

	function key(e: KeyboardEvent) {
		const n = Number(touche(e, false));
		if (n >= 1) enquete.choisir(n - 1);
	}
</script>

<svelte:window onkeydown={key} />

{#if enquete.loading}
	<p class="etat mono">Lecture du registre…</p>
{:else if enquete.erreur}
	<p class="etat" role="alert">Registre injoignable : {enquete.erreur}</p>
{:else if !enquete.tete}
	<p class="avis">Personne n'a encore misé dans le couloir : il n'y a pas de chiffre à vérifier pour l'instant.</p>
{:else if pret && enquete.replay}
	{@const regle = REGLE[cas]}
	<div class="table" class:resolue={enquete.trouve}>
		<div class="gauche">
			<h2 class="mono">Table {CAS.indexOf(cas) + 1} sur 3 · {CAS_LABELS[cas]}</h2>
			{#if !enquete.trouve}
				<p class="etat consigne" role="status">{regle.debut}<strong>{regle.fort}</strong>{regle.fin}</p>
				<p class="mono lire">{regle.lire}</p>
			{:else}
				<!-- The find, in three words and a score: the pieces under it show it, the sentence after them proves it. -->
				<p class="trouve" role="status">
					<strong class="mono">{TROUVE[cas]}</strong>
					<span class="etoiles" role="img" aria-label="{enquete.etoiles} étoile{enquete.etoiles > 1 ? 's' : ''} sur 3">{'★'.repeat(enquete.etoiles)}{'☆'.repeat(3 - enquete.etoiles)}</span>
					<span class="mono comment">{enquete.parIA ? "montré par l'IA" : `trouvé en ${enquete.secondes} s`}</span>
				</p>
			{/if}
			{#key enquete.donnes}<Jeu {enquete} />{/key}
			{#if !enquete.trouve}
				<div class="barre"><button class="label-btn" onclick={() => enquete.demander()}>Montre-moi (IA)</button></div>
			{:else if enquete.constat}
				<p class="preuve">{enquete.constat.pourquoi}</p>
			{/if}
		</div>

		{#if enquete.trouve && enquete.constat}
			{@const avis = enquete.constat.avis}
			<div class="droite">
				<!-- The effect, before any word: what the anomaly does to the figure, and what the correction gives back. -->
				<div class="compare" role="region" aria-label="Comparaison avant et après correction">
					<table>
						<thead>
							<tr>{#each enquete.comparaison as c (c.label)}<th scope="col" class="mono">{c.label}</th>{/each}</tr>
						</thead>
						<tbody>
							<tr>{#each enquete.comparaison as c (c.label)}<td class:rouge={c.ton === 'vermillon'} class:pale={c.ton === 'pale'}>{c.valeur}</td>{/each}</tr>
							<tr class="mono jetons">{#each enquete.comparaison as c (c.label)}<td>{c.detail}</td>{/each}</tr>
						</tbody>
					</table>
					<!-- What a visitor asks of an error that small: does it change the result? -->
					<p class="tete">
						{#if !change}Le souvenir en tête reste le même.
						{:else if change.si === 'anomalie'}Avec l'anomalie, <strong>« {memoryById(change.memory).title} »</strong> passe en tête.
						{:else}Si la seconde ligne était la bonne, <strong>« {memoryById(change.memory).title} »</strong> passerait en tête.{/if}
					</p>
				</div>
				{#if !enquete.decision}
					<p class="avis"><strong class="mono">L'IA propose</strong> {enquete.constat.conseil}</p>
					<fieldset class="motifs">
						<legend class="mono">La cause, selon vous ?</legend>
						{#each MOTIFS_DU_CAS[cas] as m (m)}
							<label><input type="radio" name="motif" value={m} bind:group={enquete.motif} /> {MOTIF_LABELS[m]}</label>
						{/each}
					</fieldset>
					<div class="barre choix">
						<button class="label-btn" class:accent={avis === 'acceptee'} disabled={enquete.envoi} onclick={() => enquete.decider('acceptee')}>
							{CORRIGER[cas]}{#if avis === 'acceptee'}{' '}<span class="propose">· proposé par l'IA</span>{/if}
						</button>
						<button class="label-btn" class:accent={avis === 'a_verifier'} disabled={enquete.envoi} onclick={() => enquete.decider('a_verifier')}>
							Laisser à vérifier{#if avis === 'a_verifier'}{' '}<span class="propose">· proposé par l'IA</span>{/if}
						</button>
					</div>
					{#if enquete.refus}<p class="etat" role="alert">Décision non enregistrée : {enquete.refus}</p>{/if}
				{:else}
					<p class="etat" role="status">
						<strong>Tamponné : {DECISION_LABELS[enquete.decision]}.</strong>
						{enquete.decision === avis ? 'L’IA proposait la même chose.' : 'L’IA proposait l’inverse : c’est noté.'}
						{#if !suivante}Enquête bouclée : {total} ★ sur 9.{/if}
					</p>
					<div class="barre choix">
						{#if suivante}
							<button class="label-btn accent" onclick={() => ontable(suivante)}>Table suivante : {CAS_LABELS[suivante]} →</button>
						{/if}
						<button class="label-btn" class:accent={!suivante} onclick={onjournal}>Voir le mur du journal</button>
						<button class="label-btn" onclick={() => enquete.donner(cas)}>Rejouer</button>
					</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.table {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.gauche,
	.droite {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
	}
	/* The anomaly found: the pieces in cause on one side, what they change and what to do about it on the other. */
	@media (min-width: 56rem) {
		.table.resolue {
			flex-direction: row;
			justify-content: center;
			align-items: center;
			gap: 2rem;
		}
		.resolue .gauche {
			max-width: 26rem;
		}
		.resolue .droite {
			max-width: 36rem;
		}
	}
	h2 {
		align-self: center;
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--brass);
	}
	.consigne {
		font-size: clamp(1.15rem, 4.4vw, 1.6rem);
	}
	.consigne strong {
		font-weight: 500;
		color: var(--vermilion);
	}
	.lire {
		align-self: center;
		padding: 0 0.6rem;
		color: var(--ink-soft);
		text-align: center;
		text-transform: none;
	}
	.trouve {
		align-self: center;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.2rem 0.7rem;
		animation: trouve 0.4s cubic-bezier(0.3, 1.5, 0.5, 1);
	}
	@keyframes trouve {
		from {
			transform: scale(0.7);
			opacity: 0;
		}
	}
	/* Stamped, like the verdict on the wall. */
	.trouve strong {
		padding: 0.15rem 0.6rem;
		border: 2px solid var(--vermilion);
		color: var(--vermilion);
		font-size: clamp(0.95rem, 3.6vw, 1.2rem);
		transform: rotate(-2deg);
	}
	.etoiles {
		color: var(--brass);
		font-size: 1.3rem;
		letter-spacing: 0.1em;
	}
	.comment {
		color: var(--ink-soft);
		text-transform: none;
	}
	.preuve {
		align-self: center;
		max-width: 30rem;
		padding: 0.3rem 0.8rem;
		background: rgb(20 20 19 / 0.9);
		text-align: center;
	}
	.avis strong {
		margin-right: 0.4rem;
		font-style: normal;
		color: var(--brass);
	}
	.compare {
		align-self: center;
		padding: 0.5rem 1rem;
		background: rgb(20 20 19 / 0.9);
		border: var(--rule);
	}
	table {
		border-collapse: collapse;
	}
	th {
		padding: 0 1.2rem 0.1rem 0;
		font-size: 0.62rem;
		font-weight: 400;
		text-align: left;
		vertical-align: bottom;
		color: var(--ink-soft);
	}
	td {
		padding-right: 1.2rem;
		font-size: clamp(1.5rem, 5.4vw, 2.5rem);
		line-height: 1.1;
		white-space: nowrap;
	}
	:is(th, td):last-child {
		padding-right: 0;
	}
	td.pale,
	.jetons td,
	.tete {
		color: var(--ink-soft);
	}
	.jetons td {
		font-size: 0.72rem;
		letter-spacing: 0;
		text-transform: none;
	}
	.tete {
		margin-top: 0.3rem;
		font-size: 0.9rem;
	}
	.tete strong {
		font-weight: 500;
		color: var(--vermilion);
	}
	td.rouge {
		color: var(--vermilion);
		text-decoration: underline wavy;
		text-decoration-thickness: 1px;
	}
	/* The causes as tabs to pick from: the one chosen is framed and filled, not only coloured. */
	.motifs {
		align-self: center;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.35rem;
		border: 0;
		font-size: 0.86rem;
	}
	.motifs legend {
		padding: 0 0 0.2rem;
		font-size: 0.68rem;
		color: var(--ink-soft);
		text-align: center;
	}
	.motifs label {
		padding: 0.2rem 0.6rem;
		border: 1px solid color-mix(in srgb, var(--ink) 45%, transparent);
		background: rgb(20 20 19 / 0.9);
		cursor: pointer;
	}
	.motifs label:has(:checked) {
		border: 1px solid var(--brass);
		outline: 1px solid var(--brass);
		color: var(--brass);
	}
	.motifs label:has(:focus-visible) {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}
	.motifs input {
		accent-color: var(--brass);
	}
	.propose {
		opacity: 0.85;
	}
	.etat strong {
		font-weight: 500;
	}
	/* What to do next never scrolls out of reach: on a small screen the rest slides under it. */
	.choix {
		position: sticky;
		bottom: -0.9rem;
		padding: 0.4rem 0 0.9rem;
		background: linear-gradient(transparent, var(--paper) 0.4rem);
	}
	@media (max-width: 30rem) {
		.compare {
			padding: 0.4rem 0.6rem;
		}
		:is(th, td):not(:last-child) {
			padding-right: 0.6rem;
		}
		.jetons td {
			font-size: 0.62rem;
		}
		.avis,
		.preuve {
			font-size: 0.9rem;
		}
		.motifs {
			font-size: 0.8rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.trouve {
			animation: none;
		}
	}
</style>
