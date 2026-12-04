<script lang="ts">
	import { ANIMAUX, courir, rend } from './course.ts';
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	let choix = $state<number | null>(null);
	let etat = $state('Sur quel animal pariez-vous ? Le premier arrivé paie sa cote.');
	const cote = (c: number) => `×${String(c).replace('.', ',')}`;
	/** The favourite and the long shot are named: odds alone do not say which is which to a first-timer. */
	const ROLES = ['Favori', '', '', 'Outsider'];

	function choisir(n: number) {
		if (partie.busy || !ANIMAUX[n]) return;
		choix = n;
		partie.salle?.lineUp();
		partie.salle?.choisir(n);
		partie.salle?.zoom(true);
		etat = `Votre pari : n° ${n + 1}, ${ANIMAUX[n].nom}. S'il gagne : ${cote(ANIMAUX[n].cote)}.`;
	}

	async function depart() {
		if (partie.busy) return;
		if (choix === null) return void (etat = "Choisissez d'abord un animal.");
		const staked = partie.mise;
		if (staked > partie.pile) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		const pick = choix;
		partie.open(staked);
		partie.salle?.lineUp();
		// The whole track for the race; the close shot of the line comes back with the next bet.
		partie.salle?.zoom(false);
		etat = `Ils sont partis ! Votre ${ANIMAUX[pick].nom} porte le n° ${pick + 1}.`;
		const ordre = courir(partie.random);
		await partie.shows(partie.salle?.race(ordre), 7);
		const back = Math.round(staked * rend(pick, ordre));
		etat = `${ANIMAUX[ordre[0]].nom} gagne, devant ${ANIMAUX[ordre[1]].nom}. ${back ? `Gagné : +${back - staked} jetons.` : `Perdu : −${staked} jetons.`}`;
		partie.close(staked, back);
	}

	const onpart = (part: Part) => (part.kind === 'coureur' ? choisir(part.n) : part.kind === 'depart' && depart());
	$effect(() => {
		partie.onpart = onpart;
		partie.salle?.zoom(true);
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
			partie.salle?.zoom(false);
			partie.salle?.montrer(null);
			partie.salle?.choisir(null);
		};
	});

	function key(e: KeyboardEvent) {
		const k = touche(e, partie.pause);
		if (ANIMAUX[Number(k) - 1]) choisir(Number(k) - 1);
		else if (k === 'go') depart();
		else if (k === 'c' && !partie.busy) partie.demander('course');
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
<div class="animaux" role="group" aria-label="Votre animal">
	{#each ANIMAUX as a, i (a.id)}
		<!-- Pointing at a card lights its animal on the track, and the other way round. -->
		<button class="animal {a.id}" aria-pressed={choix === i} disabled={partie.busy} onclick={() => choisir(i)} onpointerenter={() => partie.salle?.montrer(i)} onpointerleave={() => partie.salle?.montrer(null)} onfocus={() => partie.salle?.montrer(i)} onblur={() => partie.salle?.montrer(null)}>
			<span class="dossard mono">{i + 1}</span>
			<span class="nom">{a.nom}{#if ROLES[i]}<span class="mono role">{ROLES[i]}</span>{/if}</span>
			<span class="mono cote">{cote(a.cote)}</span>
			<span class="mono gain">{partie.mise} → {Math.round(partie.mise * a.cote)}</span>
		</button>
	{/each}
</div>
<div class="barre">
	<Mise {partie} />
	<button class="label-btn" disabled={partie.busy} onclick={() => partie.demander('course')}><kbd>C</kbd> Conseil de l'IA</button>
	<button class="label-btn accent depart" disabled={partie.busy || choix === null} onclick={depart}><kbd>Espace</kbd> Départ</button>
</div>

<style>
	.animaux {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 11rem));
		justify-content: center;
		gap: 0.5rem;
	}
	/* A betting slip per animal: its number as on its back, its name, what it pays, and what this stake would become. */
	.animal {
		--robe: #8a4f26;
		appearance: none;
		display: grid;
		grid-template: auto auto / auto 1fr;
		align-items: center;
		gap: 0.1rem 0.6rem;
		padding: 0.5rem 0.7rem;
		background: var(--paper);
		color: var(--ink);
		border: 1px solid var(--ink);
		border-top: 6px solid var(--robe);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition: transform 0.12s;
	}
	.levrier {
		--robe: #9b9995;
	}
	.lievre {
		--robe: #c49a5e;
	}
	.tortue {
		--robe: #4f8a4a;
	}
	.dossard {
		grid-row: 1 / 3;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		background: #f5f0e6;
		color: #141413;
		font-size: 1.35rem;
	}
	.nom {
		font-size: 1.15rem;
		line-height: 1.1;
	}
	.role {
		display: block;
		font-size: 0.62rem;
		color: var(--ink-soft);
	}
	.cote {
		grid-column: 2;
		font-size: 1.15rem;
		color: var(--brass);
	}
	.gain {
		grid-column: 1 / 3;
		font-size: 0.72rem;
		color: var(--ink-soft);
	}
	.animal:hover:not(:disabled),
	.animal:focus-visible {
		transform: translateY(-3px);
		border-color: var(--brass);
		border-top-color: var(--robe);
	}
	/* The animal bet on: its slip lifts, thickens its frame and says so in words. */
	.animal[aria-pressed='true'] {
		transform: translateY(-6px);
		outline: 3px solid var(--vermilion);
		outline-offset: 1px;
	}
	.animal[aria-pressed='true'] .gain::before {
		content: 'Votre pari · ';
		color: var(--vermilion);
	}
	.animal:disabled {
		cursor: default;
		opacity: 0.75;
	}
	.depart {
		font-size: 0.95rem;
		padding: 0.75rem 1.4rem;
	}
	@media (max-width: 44rem) {
		.animaux {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.animal {
			padding: 0.35rem 0.5rem;
		}
		.gain {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.animal {
			transition: none;
		}
	}
</style>
