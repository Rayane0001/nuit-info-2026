<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { PASTILLE_KEY } from '#lib/bluff.ts';
	import type { SceneProps } from '#lib/casino/Acteurs.svelte';
	import Manette from '#lib/casino/Manette.svelte';
	import { COUPS, DEBT, Partie, plural } from '#lib/casino/partie.svelte.ts';
	import type { Hit, Lieu, Spot, Vue } from '#lib/casino/plan.ts';
	import type { Salle } from '#lib/casino/salle.ts';
	import TableCourse from '#lib/casino/TableCourse.svelte';
	import TableMachine from '#lib/casino/TableMachine.svelte';
	import TableRoulette from '#lib/casino/TableRoulette.svelte';
	import { START } from '#lib/roulette.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import '#lib/casino/salle.css';

	type Table = Exclude<Spot, 'entree'>;
	const LIEUX: Record<Lieu, string> = { roulette: 'Roulette des dates', machine: 'Machine à sous', course: 'Course des paris', porte: 'Retour au couloir' };
	const TABLES: Table[] = ['roulette', 'machine', 'course'];
	const VUES: Record<Vue, string> = { premiere: '1re personne', troisieme: '3e personne', ensemble: "Vue d'ensemble" };
	const asked = Number(page.url.searchParams.get('donne'));
	const partie = new Partie();

	let Scene = $state.raw<Component<SceneProps> | null>(null);
	let webgl = $state<'attente' | 'ok' | 'absent'>('attente');
	let reduced = $state(false);
	let tactile = $state(false);
	let spot = $state<Spot>('entree');
	/** The visitor has left the welcome card and walks the room. */
	let entered = $state(false);
	let near = $state<Lieu | null>(null);
	let vue = $state<Vue>('premiere');
	let locked = $state(false);
	/** The four walking keys as this keyboard prints them. */
	let keys = $state('ZQSD / WASD');
	const roaming = $derived(spot === 'entree');
	const carton = $derived(roaming && (!entered || webgl !== 'ok' || partie.over));
	/** Walking in first or third person: the room takes the mouse, so looking around needs no click. */
	const libre = $derived(roaming && !carton && vue !== 'ensemble');

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		tactile = matchMedia('(pointer: coarse)').matches;
		// Nothing moves by itself in the overview: the calm way to see the room.
		if (reduced) vue = 'ensemble';
		partie.deal(Number.isInteger(asked) && asked > 0 ? asked : undefined);
		// Only some browsers tell which letters sit on the four walking keys; elsewhere both spellings are shown.
		(navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard
			?.getLayoutMap()
			.then((map) => (keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((code) => map.get(code) ?? '').join('').toUpperCase() || keys))
			.catch(() => {});
		if (!document.createElement('canvas').getContext('webgl2')) return void (webgl = 'absent');
		// The 3D engine is its own chunk: the page, its rules and the simple view never wait for it.
		import('#lib/casino/Scene.svelte').then((m) => {
			Scene = m.default;
			webgl = 'ok';
		});
	});

	$effect(() => {
		if (partie.over && partie.cleared) localStorage.setItem(PASTILLE_KEY, '1');
	});

	function enter() {
		entered = true;
		// Arrows walk only from the room itself, so they keep scrolling the page everywhere else.
		document.querySelector<HTMLCanvasElement>('.scene canvas')?.focus();
	}

	function go(next: Table) {
		if (partie.busy) return;
		entered = true;
		spot = next;
		partie.salle?.goTo(next);
		partie.said = `Vous êtes à la table : ${LIEUX[next]}.`;
	}

	function leave() {
		if (partie.busy || roaming) return;
		spot = 'entree';
		partie.salle?.leave();
		partie.said = 'Vous quittez la table.';
	}

	function use() {
		if (!roaming || carton || !near) return;
		if (near === 'porte') goto('/');
		else go(near);
	}

	function cycle() {
		const all = Object.keys(VUES) as Vue[];
		vue = all[(all.indexOf(vue) + 1) % all.length];
		partie.salle?.setVue(vue);
		partie.said = `Vue : ${VUES[vue]}.`;
	}

	/** A click in the room: on the table in play it works its machine, on another it walks there. */
	function picked(hit: Hit | null, aimed: boolean) {
		// Mouse taken, something within reach: the click is the « E » key.
		if (aimed && near) return use();
		if (!hit) return;
		if (hit.lieu === 'porte') return void (near === 'porte' && use());
		if (hit.lieu !== spot) return go(hit.lieu);
		if (hit.part) partie.onpart?.(hit.part);
	}

	function lost() {
		webgl = 'absent';
		Scene = null;
		partie.salle = null;
	}

	function ready(s: Salle) {
		partie.salle = s;
		s.setBank(partie.pile);
		s.setVue(vue);
		if (spot !== 'entree') s.goTo(spot);
	}
</script>

<svelte:head><title>Salle des hasards heureux — Inventaire avant oubli</title></svelte:head>

{#snippet fin()}
	<section class="fin" aria-labelledby="fin-title">
		<h2 id="fin-title">{partie.cleared ? 'Dette réglée.' : 'Les jeux sont faits.'}</h2>
		{#if partie.cleared}
			<p><span class="dot"></span> Un souvenir de 2046 est racheté, et une pastille d'honneur est épinglée à votre billet, dans le couloir.</p>
		{:else}
			<p>Il manquait {plural(DEBT - partie.pile)}. Rien n'est perdu : la salle rouvre quand vous voulez.</p>
		{/if}
		<div class="actions">
			<button class="label-btn accent" onclick={() => partie.deal()}>Nouvelle donne</button>
			<a class="label-btn" href="/">Retour au couloir</a>
		</div>
	</section>
{/snippet}

<main class="salle" class:assis={!roaming}>
	<div class="plateau">
		<div class="scene">
			{#if Scene}
				<Scene {reduced} {libre} onchip={partie.chip} onready={ready} onpick={picked} onnear={(lieu) => (near = lieu)} onuse={use} onview={cycle} onleave={leave} onlock={(on) => (locked = on)} onlost={lost} />
			{:else if !roaming}
				<p class="veille">{webgl === 'absent' ? "Votre appareil n'affiche pas la salle en 3D : la table se joue quand même, ci-dessous." : 'On allume les néons…'}</p>
			{/if}
		</div>

		<div class="hud">
			<p class="compteur">
				<span class="mono">Pile commune</span>
				<span class="total">
					{#key Math.round(partie.shown)}<strong>{Math.round(partie.shown)}</strong>{/key}
					<span class="mono">/ {DEBT}</span>
					{#if partie.gain}{#key partie.played}<em class="gain">+{partie.gain}</em>{/key}{/if}
				</span>
			</p>
			<p class="mono outils">
				<span>Coup {Math.min(partie.played + 1, COUPS)} / {COUPS}</span>
				<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son</button>
				{#if webgl === 'ok'}
					<button class="label-btn" onclick={cycle} aria-label="Changer de vue, touche V. Vue actuelle : {VUES[vue]}">{VUES[vue]}</button>
				{/if}
				{#if roaming}<a class="label-btn" href="#tables">Tables</a>{/if}
			</p>
		</div>

		<div class="calque" class:voile={carton}>
			{#if carton && partie.over}
				<div class="carton">{@render fin()}</div>
			{:else if carton}
				<section class="carton" aria-labelledby="accueil-title">
					<p class="mono kicker">Salle des hasards heureux</p>
					<h1 id="accueil-title">Rachetez un souvenir</h1>
					<p>L'IA qui vous a projeté en 2046 vous doit bien ça : elle partage sa pile de jetons avec vous. Vous avez {COUPS} coups, à la table de votre choix, pour passer de {START} à {DEBT} jetons et racheter un souvenir avant qu'il ne s'efface.</p>
					<p class="mono note">Aucun argent : les jetons ne s'achètent pas et ne quittent pas cette salle.</p>
					{#if webgl === 'ok'}
						<ul class="touches mono">
							{#if tactile}
								<li><kbd>Manette</kbd> marcher</li>
								<li><kbd>Glisser</kbd> regarder</li>
								<li><kbd>Toucher une table</kbd> y aller</li>
							{:else}
								<li><kbd>{keys}</kbd> ou flèches : marcher</li>
								<li><kbd>Souris</kbd> regarder, sans cliquer</li>
								<li><kbd>Maj</kbd> courir</li>
								<li><kbd>E</kbd> ou clic : jouer</li>
								<li><kbd>V</kbd> changer de vue</li>
								<li><kbd>Échap</kbd> libérer la souris</li>
							{/if}
						</ul>
					{:else if webgl === 'absent'}
						<p class="note">Votre appareil n'affiche pas la salle en 3D : les trois tables se jouent quand même. La roulette existe aussi en <a href="/hasards/dates">vue simple</a>.</p>
					{:else}
						<p class="mono note">On allume les néons…</p>
					{/if}
					<div class="actions">
						{#if webgl === 'ok'}<button class="label-btn accent" onclick={enter}>Entrer dans la salle</button>{/if}
						<button class="label-btn" class:accent={webgl !== 'ok'} onclick={() => go('roulette')}>Aller à la roulette</button>
					</div>
				</section>
			{:else if roaming}
				<h1 class="sr-only">Salle des hasards heureux</h1>
				{#if locked}<span class="viseur" class:cible={near} aria-hidden="true"></span>{/if}
				<div class="bas">
					{#if tactile}<Manette onsteer={(strafe, forward) => partie.salle?.steer(strafe, forward)} />{/if}
					{#if near}
						<button class="label-btn accent invite" onclick={use}>{#if !tactile}<kbd>E</kbd>{/if} {near === 'porte' ? LIEUX.porte : `Jouer : ${LIEUX[near]}`}</button>
					{:else if tactile}
						<p class="mono aide">Approchez d'une table, ou touchez-la.</p>
					{:else}
						<p class="mono aide">{keys} ou flèches : marcher · Maj : courir · {vue === 'ensemble' ? 'V : changer de vue' : locked ? 'Échap : libérer la souris' : 'souris libre : une touche ou un clic la reprend'}</p>
					{/if}
				</div>
			{:else}
				<div class="bas">
					<button class="label-btn" disabled={partie.busy} onclick={leave}>Quitter la table{#if !tactile}&nbsp;<kbd>Échap</kbd>{/if}</button>
				</div>
			{/if}
		</div>
	</div>
	<p class="sr-only" aria-live="polite">{partie.said}</p>

	<aside class="panneau" aria-label="Tables de jeu">
		<p class="mono kicker"><a href="/">← Couloir</a> · Salle des hasards heureux · <a href="/hasards/dates">Vue simple</a></p>
		<nav class="tables" id="tables" aria-label="Tables">
			{#each TABLES as t (t)}
				<button class="label-btn" aria-pressed={spot === t} disabled={partie.busy} onclick={() => go(t)}>{LIEUX[t]}</button>
			{/each}
		</nav>

		{#if !roaming && partie.seed}
			{#key partie.seed}
				{#if spot === 'roulette'}
					<TableRoulette {partie} />
				{:else if spot === 'machine'}
					<TableMachine {partie} />
				{:else}
					<TableCourse {partie} />
				{/if}
			{/key}
			{#if partie.over}{@render fin()}{/if}
		{/if}
	</aside>
</main>

<style>
	/* « Nuit d'encre » : the corridor's tokens, inverted for everything inside the room. */
	.salle {
		--paper: #141413;
		--ink: #f5f0e6;
		--ink-soft: #b9b4a8;
		--vermilion: #f0564a;
		--rule: 1px solid var(--ink);
		background: var(--paper);
		color: var(--ink);
		min-height: 100svh;
	}
	/* Walking, the room takes the whole screen; at a table it shares it with the table's panel. */
	.plateau {
		position: relative;
		height: 100svh;
		overflow: hidden;
		background: var(--paper);
	}
	.assis .plateau {
		position: sticky;
		top: 0;
		height: 44svh;
		z-index: 1;
		border-bottom: var(--rule);
	}
	.scene {
		position: absolute;
		inset: 0;
	}
	.scene :global(canvas) {
		cursor: grab;
		/* A finger dragged across the room turns the head, it does not scroll the page. */
		touch-action: none;
	}
	.assis .scene :global(canvas) {
		cursor: pointer;
		touch-action: manipulation;
	}
	.scene :global(canvas:focus-visible) {
		outline: 2px solid var(--ink);
		outline-offset: -2px;
	}
	.veille {
		height: 100%;
		display: grid;
		place-items: center;
		padding: 1rem;
		text-align: center;
		color: var(--ink-soft);
	}
	.hud {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		padding: 0.6rem clamp(0.75rem, 3vw, 1.5rem) 2.2rem;
		/* The counter stays readable when a neon sign passes behind it. */
		background: linear-gradient(rgb(20 20 19 / 0.96) 55%, transparent);
		pointer-events: none;
	}
	.hud :is(a, button),
	.calque :is(a, button),
	.carton {
		pointer-events: auto;
	}
	.compteur {
		display: flex;
		flex-direction: column;
		white-space: nowrap;
	}
	.total {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}
	.compteur strong {
		font-family: var(--mono);
		font-size: clamp(2.2rem, 7vw, 3.4rem);
		font-weight: 400;
		line-height: 1;
		color: var(--brass);
		text-shadow: 0 0 1.2rem rgb(201 168 90 / 0.55);
		display: inline-block;
		animation: tic 0.18s ease-out;
	}
	.gain {
		font-family: var(--mono);
		font-style: normal;
		font-size: 1.3rem;
		color: var(--vermilion);
		animation: monte 1.6s ease-out both;
	}
	@keyframes tic {
		from {
			transform: scale(1.22);
		}
	}
	@keyframes monte {
		from {
			transform: translateY(0.8rem);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
	}
	.outils {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	/* Opaque over the room, without taking the hover and pressed colours away. */
	:is(.outils, .bas) .label-btn:not(:hover, .accent, [aria-pressed='true']) {
		background: var(--paper);
	}
	.calque {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		pointer-events: none;
	}
	.calque.voile {
		place-items: center;
		padding: 5.5rem clamp(0.75rem, 3vw, 1.5rem) 1rem;
		background: rgb(20 20 19 / 0.6);
		pointer-events: auto;
		overflow-y: auto;
	}
	.carton {
		max-width: 36rem;
		padding: clamp(1rem, 4vw, 1.75rem);
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		background: rgb(20 20 19 / 0.92);
		border: var(--rule);
	}
	.touches {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		color: var(--ink-soft);
	}
	kbd {
		font-family: var(--mono);
		font-size: 0.85em;
		padding: 0.05rem 0.4rem;
		border: 1px solid currentColor;
		color: var(--ink);
	}
	.invite kbd {
		color: inherit;
	}
	.viseur {
		grid-area: 1 / 1;
		place-self: center;
		width: 0.35rem;
		height: 0.35rem;
		border-radius: 50%;
		background: var(--ink);
		outline: 1px solid rgb(20 20 19 / 0.6);
		transition: transform 0.15s;
	}
	/* Something is within reach: the dot opens into a ring, a change of shape and not only of colour. */
	.viseur.cible {
		background: none;
		border: 2px solid var(--vermilion);
		transform: scale(3);
	}
	/* The corners of the room fall into the dark: the eye stays on the tables. */
	.plateau::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: radial-gradient(ellipse at center, transparent 55%, rgb(0 0 0 / 0.5));
		pointer-events: none;
	}
	.bas {
		grid-area: 1 / 1;
		align-self: end;
		display: flex;
		align-items: flex-end;
		gap: 1rem;
		padding: 1rem clamp(0.75rem, 3vw, 1.5rem);
	}
	.invite {
		font-size: clamp(0.85rem, 3.4vw, 1.05rem);
		padding: 0.7rem 1.1rem;
		margin-inline: auto;
	}
	.aide {
		margin-inline: auto;
		padding: 0.3rem 0.7rem;
		background: rgb(20 20 19 / 0.8);
		color: var(--ink-soft);
		text-transform: none;
		text-align: center;
	}
	.panneau {
		padding: 1rem clamp(0.75rem, 3vw, 1.5rem) 3rem;
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		min-width: 0;
	}
	@media (min-width: 60rem) {
		.assis {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 27rem;
		}
		.assis .plateau {
			height: 100svh;
			border-bottom: none;
			border-right: var(--rule);
		}
		.assis .panneau {
			max-height: 100svh;
			overflow-y: auto;
		}
	}
	.kicker {
		color: var(--ink-soft);
	}
	.fin {
		border-top: 3px solid var(--vermilion);
		padding-top: 0.9rem;
	}
	.fin h2 {
		font-size: 1.8rem;
		font-weight: 400;
	}
</style>
