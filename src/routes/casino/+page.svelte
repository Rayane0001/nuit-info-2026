<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { PASTILLE_KEY } from '#lib/bluff.ts';
	import Accueil from '#lib/casino/Accueil.svelte';
	import Compteur from '#lib/casino/Compteur.svelte';
	import Fete from '#lib/casino/Fete.svelte';
	import JeuBlackjack from '#lib/casino/JeuBlackjack.svelte';
	import JeuCourse from '#lib/casino/JeuCourse.svelte';
	import JeuMachine from '#lib/casino/JeuMachine.svelte';
	import JeuRoulette from '#lib/casino/JeuRoulette.svelte';
	import Manette from '#lib/casino/Manette.svelte';
	import { DEFIS, Partie, START } from '#lib/casino/partie.svelte.ts';
	import type { Hit, Lieu, Spot, Vue } from '#lib/casino/plan.ts';
	import { RACHAT_KEY, souvenir } from '#lib/casino/rachat.ts';
	import Regles, { type Jeu } from '#lib/casino/Regles.svelte';
	import type { Salle } from '#lib/casino/salle.ts';
	import type { SceneProps } from '#lib/casino/Scene.svelte';
	import { relache, touche } from '#lib/casino/touches.ts';
	import { passport } from '#lib/passport.svelte.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import '#lib/casino/salle.css';

	const LIEUX: Record<Lieu, string> = { roulette: 'Roulette', machine: 'Machine à sous', course: 'Course', blackjack: 'Blackjack', coffre: 'Le Gardien', porte: 'Retour au couloir' };
	const TABLES: Jeu[] = ['roulette', 'machine', 'course', 'blackjack', 'coffre'];
	const VUES: Record<Vue, string> = { premiere: '1re personne', troisieme: '3e personne', ensemble: "Vue d'ensemble" };
	const asked = Number(page.url.searchParams.get('donne'));
	const partie = new Partie();
	/** The memory of the museum the next duel plays for, and the one the last duel bought back. */
	const but = $derived(souvenir(partie.seed, Math.min(partie.gagnes, DEFIS.length - 1)));
	const acquis = $derived(souvenir(partie.seed, Math.max(0, partie.gagnes - 1)));

	let Scene = $state.raw<Component<SceneProps> | null>(null);
	let webgl = $state<'attente' | 'ok' | 'absent'>('attente');
	let reduced = $state(false);
	let tactile = $state(false);
	let spot = $state<Spot>('entree');
	/** The visitor has left the welcome card. */
	let entered = $state(false);
	let near = $state<Lieu | null>(null);
	let vue = $state<Vue>('premiere');
	let locked = $state(false);
	/** The visitor has found a table once: the room stops telling them how to walk. */
	let guided = $state(false);
	/** The rules on screen, and the games whose rules were already shown once. */
	let regles = $state<Jeu | null>(null);
	const lues = new Set<Jeu>();
	/** Memories bought back whose card the visitor has already read: they chose to keep playing. */
	let vus = $state(0);
	/** Heights of the picture and of the table's buttons over its foot. */
	let haut = $state(0);
	let pied = $state(0);
	/** The four walking keys as this keyboard prints them. */
	let keys = $state('ZQSD / WASD');
	const roaming = $derived(spot === 'entree');
	const fin = $derived(partie.gagnes > vus);
	const carton = $derived((roaming && !entered) || fin || partie.ruine);
	/** Walking in first or third person: the room takes the mouse, so looking around needs no click. */
	const libre = $derived(roaming && !carton && webgl === 'ok' && vue !== 'ensemble');

	onMount(() => {
		partie.calme = reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
		// The 3D engine is its own chunk: the page, its rules and its buttons never wait for it.
		import('#lib/casino/Scene.svelte').then((m) => {
			Scene = m.default;
			webgl = 'ok';
		});
	});

	// What the room gives back to the museum: a stamp for having played, and on the ticket the memory bought back.
	$effect(() => {
		if (partie.coups) passport.stamp('hasards');
		if (!partie.gagnes) return;
		localStorage.setItem(PASTILLE_KEY, '1');
		// The ticket of the corridor carries the first memory bought back; the others hang in the room.
		localStorage.setItem(RACHAT_KEY, souvenir(partie.seed).id);
	});
	// Five frames on the walls: the three memories the Gardien keeps, with their price, and two that never left the museum.
	$effect(() => partie.salle?.souvenirs([0, 1, 2, 3, 4].map((rang) => ({ ...souvenir(partie.seed, rang), prix: DEFIS[rang]?.prix })), partie.gagnes));
	// The Gardien is always at its desk: the grille lifts when the visitor can pay the price written on its front.
	$effect(() => partie.salle?.guichet(partie.pret, partie.fini ? 'MERCI' : `${partie.defi.prix} JETONS`));
	$effect(() => void (partie.pause = regles !== null));
	// The orb pulses while the AI has something to say.
	$effect(() => void partie.salle?.talk(partie.avis !== ''));
	// The camera is told how much of the picture the table's buttons cover, and keeps the table above them.
	$effect(() => partie.salle?.covered(roaming || carton || !haut ? 0 : pied / haut));

	function enter() {
		entered = true;
		// Arrows walk only from the room itself, so they keep scrolling the page everywhere else.
		document.querySelector<HTMLCanvasElement>('.scene canvas')?.focus();
	}

	function go(next: Jeu) {
		if (partie.busy) return;
		entered = guided = true;
		spot = next;
		partie.salle?.goTo(next);
		partie.said = `Vous êtes à la table : ${LIEUX[next]}.`;
		// The first time at a table its rules come up by themselves, with one coup played out as an example.
		if (!lues.has(next)) regles = next;
		lues.add(next);
	}

	function leave() {
		if (partie.busy || roaming || regles) return;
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

	function again() {
		vus = 0;
		partie.deal();
	}

	function key(e: KeyboardEvent) {
		if (roaming || touche(e, false) !== 'r') return;
		regles = regles ? null : (spot as Jeu);
	}
</script>

<svelte:head><title>Salle des hasards heureux — Inventaire avant oubli</title></svelte:head>
<svelte:window onkeydown={key} onclick={relache} />

<main class="salle">
	<div class="plateau" bind:clientHeight={haut}>
		<div class="scene">
			{#if Scene}
				<Scene {reduced} {libre} onson={(kind) => sound.play(kind)} onready={ready} onpick={picked} onnear={(lieu) => (near = lieu)} onuse={use} onview={cycle} onleave={leave} onlock={(on) => (locked = on)} onlost={lost} />
			{:else if entered}
				<p class="veille">{webgl === 'absent' ? "Votre appareil n'affiche pas la salle en 3D : tout se joue quand même, avec les boutons ci-dessous." : 'On allume les néons…'}</p>
			{/if}
		</div>

		<div class="hud">
			<Compteur {partie} />
			<p class="mono outils" class:assis={!roaming && !carton}>
				{#if !roaming && !carton}
					<!-- Leaving and the rules sit with the way out, at the top: the foot of the picture is left to the game. -->
					<button class="label-btn" disabled={partie.busy} onclick={leave}>{#if !tactile}<kbd>Échap</kbd>{/if} Quitter <span class="long">la table</span></button>
					<!-- Clicked with the mouse, the button lets the focus go first: the window of rules, once closed, must not hand it back, or Espace would open the rules again instead of playing. -->
					<button
						class="label-btn"
						onclick={(e) => {
							if (e.detail) e.currentTarget.blur();
							regles = spot as Jeu;
						}}>{#if !tactile}<kbd>R</kbd>{/if} Règles</button>
				{/if}
				<a class="label-btn marche" href="/">← Couloir</a>
				<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son</button>
				{#if webgl === 'ok'}
					<button class="label-btn marche" onclick={cycle} aria-label="Changer de vue, touche V. Vue actuelle : {VUES[vue]}">{#if !tactile}<kbd>V</kbd>{/if} {VUES[vue]}</button>
				{/if}
			</p>
		</div>

		<Fete {partie} />

		<div class="calque" class:voile={carton}>
			{#if fin}
				<section class="carton" aria-labelledby="fin-title">
					<p class="mono kicker">{acquis.inv} · {acquis.year}</p>
					<h2 id="fin-title">Souvenir racheté.</h2>
					<p><span class="dot"></span> « {acquis.title} » est à vous. {partie.gagnes === 1 ? "Il est inscrit sur votre billet, dans le couloir, avec une pastille d'honneur." : 'Son cadre est tamponné « racheté » au mur de la salle.'}</p>
					{#if partie.fini}
						<p>Les {DEFIS.length} souvenirs sont rachetés : le Gardien n'a plus rien à garder.</p>
					{:else}
						<p>Le Gardien en garde encore {DEFIS.length - partie.gagnes}. Le suivant, « {but.title} », se joue à {partie.defi.prix} jetons, en {partie.defi.manches} manches gagnantes.</p>
					{/if}
					<div class="actions">
						<a class="label-btn accent" href="/">Retour au couloir</a>
						<button class="label-btn" onclick={() => (vus = partie.gagnes)}>{partie.fini ? 'Continuer à jouer' : `Viser ${partie.defi.prix} jetons`}</button>
						<button class="label-btn" onclick={again}>Nouvelle donne</button>
					</div>
				</section>
			{:else if partie.ruine}
				<section class="carton" aria-labelledby="ruine-title">
					<h2 id="ruine-title">Plus un jeton.</h2>
					<p>Rien n'est perdu : ici les jetons ne coûtent rien. La maison vous en redonne {START}.</p>
					<div class="actions"><button class="label-btn accent" onclick={again}>Reprendre {START} jetons</button></div>
				</section>
			{:else if carton}
				<section class="carton" aria-labelledby="accueil-title">
					<Accueil {but} {webgl} {tactile} {keys} onenter={enter} onskip={() => go('roulette')} />
				</section>
			{:else if roaming}
				<h1 class="sr-only">Salle des hasards heureux</h1>
				{#if locked}<span class="viseur" class:cible={near} aria-hidden="true"></span>{/if}
				<div class="bas">
					{#if tactile && webgl === 'ok'}<Manette onsteer={(strafe, forward) => partie.salle?.steer(strafe, forward)} />{/if}
					<div class="centre">
						{#if near}
							<button class="label-btn accent invite" onclick={use}>{#if !tactile}<kbd>E</kbd>{/if} {near === 'porte' ? LIEUX.porte : near === 'coffre' ? (partie.pret ? 'Défier le Gardien' : partie.fini ? 'Saluer le Gardien' : `Parler au Gardien : ${partie.defi.prix} jetons`) : `Jouer : ${LIEUX[near]}`}</button>
						{:else if webgl === 'ok' && !tactile && !locked && vue !== 'ensemble'}
							<p class="mono aide">Cliquez dans la salle pour reprendre la souris. Sans elle : glissez pour regarder.</p>
						{:else if webgl === 'ok' && !guided}
							<p class="mono aide">{tactile ? 'Marchez vers une table, ou touchez-la.' : `Marchez vers une table : ${keys} ou flèches.`}</p>
						{:else if locked}
							<p class="mono aide">Échap libère la souris · V change de vue</p>
						{/if}
						<nav class="tables" aria-label="Aller à une table">
							{#each TABLES as t (t)}
								<button class="label-btn" onclick={() => go(t)}>{LIEUX[t]}{#if t === 'coffre' && !partie.fini}<span class="sr-only"> : duel à {partie.defi.prix} jetons</span>{/if}</button>
							{/each}
						</nav>
					</div>
				</div>
			{:else}
				<section class="jeu" aria-label={LIEUX[spot as Jeu]} bind:clientHeight={pied}>
					<p class="avis" aria-live="polite" hidden={!partie.avis}>{partie.avis}</p>
					{#key partie.seed}
						{#if spot === 'roulette'}
							<JeuRoulette {partie} />
						{:else if spot === 'machine'}
							<JeuMachine {partie} />
						{:else if spot === 'course'}
							<JeuCourse {partie} />
						{:else}
							{#key spot}<JeuBlackjack {partie} duel={spot === 'coffre'} />{/key}
						{/if}
					{/key}
				</section>
			{/if}
		</div>
	</div>
	<p class="sr-only" aria-live="polite">{partie.said}</p>
	<Regles jeu={regles} onclose={() => (regles = null)} />
</main>

<style>
	/* « Nuit d'encre » : the corridor's tokens, inverted for everything inside the room. */
	.salle {
		--paper: #141413;
		--ink: #f5f0e6;
		--ink-soft: #b9b4a8;
		--vermilion: #f0564a;
		--brass: #c9a85a;
		--rule: 1px solid var(--ink);
		background: var(--paper);
		color: var(--ink);
	}
	.plateau {
		position: relative;
		height: 100svh;
		overflow: hidden;
		background: var(--paper);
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
	.calque :global(:is(a, button, input, label)),
	.carton {
		pointer-events: auto;
	}
	.outils {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	/* Opaque over the room, without taking the hover and pressed colours away. */
	:is(.outils, .bas, .jeu) :global(.label-btn:not(:hover, .accent, [aria-pressed='true'])) {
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
	.carton h2 {
		font-size: 1.8rem;
		font-weight: 400;
	}
	.kicker {
		color: var(--ink-soft);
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
	.centre {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
		min-width: 0;
	}
	.invite {
		font-size: clamp(0.85rem, 3.4vw, 1.05rem);
		padding: 0.7rem 1.1rem;
	}
	.aide {
		padding: 0.3rem 0.7rem;
		background: rgb(20 20 19 / 0.8);
		color: var(--ink-soft);
		text-transform: none;
		text-align: center;
	}
	/* The table in play: what is happening, then the few buttons that play it, over the foot of the picture. */
	.jeu {
		grid-area: 1 / 1;
		align-self: end;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 2rem clamp(0.75rem, 3vw, 1.5rem) 0.9rem;
		background: linear-gradient(transparent, rgb(20 20 19 / 0.92) 2rem);
	}
</style>
