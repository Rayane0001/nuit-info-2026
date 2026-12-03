<script lang="ts">
	import Tapis from '#lib/components/Tapis.svelte';
	import { MAX_PER_TOUR, aiZone, colourOf, draw, label, pays, place, settle, staked, take, type Bets, type Card, type Guess } from '#lib/roulette.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import Bilan from './Bilan.svelte';
	import { ask, plural, signature, type Answer, type Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';

	let { partie }: { partie: Partie } = $props();
	const SAYS = { plein: 'un plein : une seule année', quinte: 'une rangée : cinq années', dizaine: 'une dizaine : dix années', couleur: 'une couleur : vingt années' };
	type Result = { card: Card; guess: Guess; bets: Bets; ai: string | null; back: number; total: number };

	let bets = $state<Bets>({});
	let withAI = $state(true);
	let guess = $state<Answer | null>(null);
	let failure = $state<string | null>(null);
	let result = $state<Result | null>(null);

	const card = $derived(draw(partie.seed)[partie.played]);
	const open = $derived(!result && !partie.busy);
	const sealed = $derived(guess && aiZone(guess));
	const aiBet = $derived(withAI && sealed && partie.pile - staked(bets) >= 1 ? sealed : null);

	$effect(() => {
		if (!card || result || partie.busy) return;
		const { id } = card;
		guess = null;
		failure = null;
		ask(id)
			.then((g) => card?.id === id && (guess = g))
			.catch((e) => (failure = e.message));
	});

	$effect(() => {
		partie.salle?.talk(open && !!guess);
	});

	const saysAI = (g: Guess) => {
		const zone = aiZone(g);
		return zone ? `Je mets un jeton sur ${SAYS[zone.split(':')[0] as keyof typeof SAYS]}. Sûre à ${g.confiance} %.` : 'Je passe : je ne sais pas dater cela.';
	};

	function put(zone: string) {
		const next = place(bets, zone, partie.pile);
		if (next === bets) return (partie.said = `Pas plus de ${plural(Math.min(MAX_PER_TOUR, partie.pile))} par carte.`);
		bets = next;
		sound.play('jeton');
		partie.said = `${label(zone)} : ${plural(bets[zone])}.`;
	}

	async function spin() {
		if (!card || !guess || !open) return;
		const [c, g, ai] = [card, guess, aiBet];
		const total = staked(bets) + (ai ? 1 : 0);
		if (!total) return (partie.said = "Posez un jeton, ou laissez l'IA miser.");
		partie.open(total);
		partie.said = 'Rien ne va plus.';
		await partie.shows(partie.salle?.spinTo(c.year), 6);
		const back = settle(bets, c.year, null) + (ai ? settle({ [ai]: 1 }, c.year, null) : 0);
		result = { card: c, guess: g, bets, ai, back, total };
		bets = {};
		partie.said = `La bille s'arrête sur ${c.year}. ${back ? `${plural(back)} reviennent dans la pile commune.` : 'Mise perdue.'}`;
		await partie.close(total, back);
	}

	function onpart(part: Part) {
		if (!open) return;
		if (part.kind === 'case') put(`plein:${part.year}`);
		else if (part.kind === 'lancer') spin();
	}
	// The same moves, made on the machine itself in the room.
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});
</script>

{#if result}
	{@const r = result}
	<article class="cartel" aria-labelledby="carte-title">
		<p class="annee {colourOf(r.card.year) ?? 'zero'}"><span class="mono">La bille s'arrête sur</span> {r.card.year}</p>
		<h1 id="carte-title">{r.card.title}</h1>
		<p>{r.card.text}</p>
		{#if r.card.deja}<p class="deja">Déjà en cours en 2026 : {r.card.deja}</p>{/if}
		<a class="mono" href={r.card.source} target="_blank" rel="noopener">Source ↗</a>
		<ul class="comptes">
			{#each Object.entries(r.bets) as [zone, n] (zone)}
				{@const back = settle({ [zone]: n }, r.card.year, null)}
				<li class:win={back > 0}><span>Vous · {label(zone)} · {plural(n)}</span> <span class="mono">{back ? `×${pays(zone)} → ${back}` : 'perdu'}</span></li>
			{/each}
			<li class:win={r.ai && settle({ [r.ai]: 1 }, r.card.year, null) > 0}>
				<span>L'IA avait écrit <strong>{r.guess.annee ?? 'aucune année'}</strong>{r.ai ? ` · ${label(r.ai)}` : ''}</span>
				<span class="mono">{r.ai ? (settle({ [r.ai]: 1 }, r.card.year, null) ? `×${pays(r.ai)} → ${pays(r.ai)}` : 'perdu') : "n'a pas misé"}</span>
			</li>
		</ul>
		<Bilan {partie} back={r.back} total={r.total} onnext={() => (result = null)} />
	</article>
{:else if card}
	<p class="mono">Carte tirée · sans sa date</p>
	<h1 id="carte-title">{card.title}</h1>
	<section class="ia" aria-label="La proposition de l'IA">
		{#if guess}
			<blockquote>« {saysAI(guess)} »</blockquote>
			<p class="mono by">{signature([guess])}</p>
			{#if sealed}
				<button class="label-btn" aria-pressed={withAI} disabled={!open} onclick={() => (withAI = !withAI)}>{withAI ? "L'IA mise 1 jeton de la pile" : "L'IA ne mise pas"}</button>
			{/if}
		{:else if failure}
			<p class="todo" role="alert">La table est fermée : {failure}</p>
		{:else}
			<p class="mono">L'IA regarde la carte…</p>
		{/if}
	</section>
	{#if partie.salle}<p class="mono note">Dans la salle : cliquez une case de la roue pour un plein, son moyeu pour lancer la bille.</p>{/if}
	<Tapis {bets} {open} ball={null} hit={null} ai={null} onput={put} ontake={(zone) => (bets = take(bets, zone))} />
	<div class="actions">
		<p class="mono">Vos mises · {staked(bets)} / {Math.min(MAX_PER_TOUR, partie.pile)}</p>
		{#each Object.entries(bets) as [zone, n] (zone)}
			<button class="label-btn" disabled={!open} onclick={() => (bets = take(bets, zone))} aria-label="Reprendre un jeton sur {label(zone)}">{label(zone)} × {n} <span aria-hidden="true">✕</span></button>
		{/each}
		<button class="label-btn accent" disabled={!guess || !open} onclick={spin}>Rien ne va plus</button>
	</div>
{/if}
