<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { goto } from '$app/navigation';
	import Manette from '#lib/casino/Manette.svelte';
	import type { Vue } from '#lib/casino/plan.ts';
	import type { SceneProps } from '#lib/casino/Scene.svelte';
	import { relache } from '#lib/casino/touches.ts';
	import { memoryById, memoryIds } from '#lib/collection.ts';
	import { firstBroken } from '#lib/ledger.ts';
	import { CAS, CAS_LABELS, type Cas } from '#lib/recoleur.ts';
	import { actuel, countAVerifier } from '#lib/recolement.ts';
	import type { Chambre, createChambre } from '#lib/recolement/chambre.ts';
	import { Enquete } from '#lib/recolement/enquete.svelte.ts';
	import Journal from '#lib/recolement/Journal.svelte';
	import type { Endroit, Poste, Touche } from '#lib/recolement/plan.ts';
	import Registre from '#lib/recolement/Registre.svelte';
	import Table from '#lib/recolement/Table.svelte';
	import { sound } from '#lib/sound.svelte.ts';
	import '#lib/casino/salle.css';
	import Accueil from '#lib/recolement/Accueil.svelte';

	type Lieu = Exclude<Poste, 'entree'>;
	const table = (cas: Cas) => `Table ${CAS.indexOf(cas) + 1} · ${CAS_LABELS[cas]}`;
	const LIEUX: Record<Endroit, string> = { doublon: table('doublon'), conflit: table('conflit'), manquant: table('manquant'), journal: 'Le mur du journal', registre: 'Le registre', porte: 'Retour au musée' };
	/** The same five places, always in the same order: the three tables, then what keeps the decision and what the figure comes from. */
	const POSTES: { lieu: Lieu; mot: string }[] = [
		{ lieu: 'doublon', mot: 'En double' },
		{ lieu: 'conflit', mot: 'Incohérente' },
		{ lieu: 'manquant', mot: 'Manquante' },
		{ lieu: 'journal', mot: 'Journal' },
		{ lieu: 'registre', mot: 'Registre' }
	];
	const ALLER: Record<Endroit, string> = { doublon: `S'asseoir : ${table('doublon')}`, conflit: `S'asseoir : ${table('conflit')}`, manquant: `S'asseoir : ${table('manquant')}`, journal: 'Lire le mur du journal', registre: 'Ouvrir le registre', porte: 'Retour au musée' };
	const estTable = (lieu: Poste): lieu is Cas => (CAS as readonly string[]).includes(lieu);
	const VUES: Record<Vue, string> = { premiere: '1re personne', troisieme: '3e personne', ensemble: "Vue d'ensemble" };
	const LABEL = 'Salle du Récolement en 3D. Z, Q, S, D ou les flèches pour marcher, E pour agir, V pour changer de vue, Échap pour reculer. Tout se fait aussi avec les boutons de la page.';
	const enquete = new Enquete();

	let Scene = $state.raw<Component<SceneProps<Chambre, Touche, Endroit>> | null>(null);
	let fabrique = $state.raw<typeof createChambre | null>(null);
	let chambre = $state.raw<Chambre | null>(null);
	let webgl = $state<'attente' | 'ok' | 'absent'>('attente');
	let reduced = $state(false);
	let tactile = $state(false);
	let spot = $state<Poste>('entree');
	let entered = $state(false);
	let near = $state<Endroit | null>(null);
	let vue = $state<Vue>('troisieme');
	let locked = $state(false);
	let said = $state('');
	/** Heights of the picture and of what covers its foot. */
	let haut = $state(0);
	let large = $state(0);
	let pied = $state(0);
	let keys = $state('ZQSD / WASD');
	const roaming = $derived(spot === 'entree');
	const carton = $derived(roaming && !entered);
	/** Walking in first or third person: the room takes the mouse, so looking around needs no click. */
	const libre = $derived(roaming && !carton && webgl === 'ok' && vue !== 'ensemble');
	const chiffre = $derived(actuel(enquete.affiche, enquete.decision));

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		tactile = matchMedia('(pointer: coarse)').matches;
		// Nothing moves by itself in the overview: the calm way to see the room.
		if (reduced) vue = 'ensemble';
		enquete.charger();
		(navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard
			?.getLayoutMap()
			.then((map) => (keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((code) => map.get(code) ?? '').join('').toUpperCase() || keys))
			.catch(() => {});
		if (!document.createElement('canvas').getContext('webgl2')) return void (webgl = 'absent');
		// The 3D engine is its own chunk: the inquiry, its cards and its buttons never wait for it.
		Promise.all([import('#lib/casino/Scene.svelte'), import('#lib/recolement/chambre.ts')]).then(([scene, room]) => {
			fabrique = room.createChambre;
			Scene = scene.default;
			webgl = 'ok';
		});
	});

	$effect(() => {
		const snap = enquete.journal;
		let off = false;
		firstBroken(snap).then((index) => off || (enquete.broken = index));
		return () => void (off = true);
	});

	// The room shows what the inquiry knows: the figure and its verdict on the north wall, the ledger as piles under it, the journal on the west wall.
	$effect(() => chambre?.afficher(enquete.affiche, enquete.tete ? `Souvenir en tête · ${enquete.tete.inv} · ${enquete.tete.title}` : 'Le chiffre du musée'));
	$effect(() => {
		const at = enquete.replay ? memoryIds.indexOf(enquete.replay.intrus.memory) : -1;
		chambre?.piles(
			memoryIds.map((id) => ({ count: enquete.base.lines[id].count, ia: enquete.base.lines[id].ia, inv: memoryById(id).inv.slice(-3) })),
			at < 0 ? null : at,
			enquete.decision === 'acceptee' ? 'corrige' : enquete.decision === 'a_verifier' ? 'averifier' : 'pose',
			enquete.replay?.cas === 'manquant'
		);
	});
	$effect(() => {
		const fiches = enquete.journal.map((row, i) => ({ n: i + 1, cas: row.cas ? CAS_LABELS[row.cas as Cas] : 'Décision', decision: row.decision, sceau: row.hash.slice(0, 10), suivie: row.avis ? row.decision === row.avis : null }));
		chambre?.journal(fiches, fiches.length, enquete.broken);
	});
	$effect(() => chambre?.donner(enquete.replay && !enquete.decision ? (enquete.trouve ? (enquete.replay.cas === 'manquant' ? 1 : 2) : enquete.pieces) : 0));
	$effect(() => {
		if (enquete.decision) chambre?.tamponner(enquete.decision);
	});
	// The camera is told how much of the picture the cards cover, and keeps the table above them.
	// Held upright, a phone gives the pieces most of the picture: the figure on the wall is slid further up to stay in sight.
	$effect(() => chambre?.covered(roaming || !haut ? 0 : Math.min(large < haut ? 0.65 : 0.5, pied / haut)));

	function enter() {
		entered = true;
		// Arrows walk only from the room itself, so they keep scrolling the page everywhere else.
		document.querySelector<HTMLCanvasElement>('.scene canvas')?.focus();
	}

	function go(next: Lieu) {
		entered = true;
		spot = next;
		chambre?.goTo(next);
		said = `Vous êtes devant : ${LIEUX[next]}.`;
	}

	function leave() {
		if (roaming) return;
		spot = 'entree';
		chambre?.leave();
		said = 'Vous reculez.';
	}

	function use() {
		if (!roaming || carton || !near) return;
		if (near === 'porte') goto('/');
		else go(near);
	}

	function cycle() {
		const all = Object.keys(VUES) as Vue[];
		vue = all[(all.indexOf(vue) + 1) % all.length];
		chambre?.setVue(vue);
		said = `Vue : ${VUES[vue]}.`;
	}

	/** A click in the room walks to what was clicked. */
	function picked(hit: Touche | null, aimed: boolean) {
		// Mouse taken, something within reach: the click is the « E » key.
		if (aimed && near) return use();
		if (!hit || hit.lieu === spot) return;
		if (hit.lieu === 'porte') return void (near === 'porte' && use());
		go(hit.lieu);
	}

	function ready(room: Chambre) {
		chambre = room;
		room.setVue(vue);
		if (spot !== 'entree') room.goTo(spot);
	}

	function lost() {
		webgl = 'absent';
		Scene = chambre = null;
	}
</script>

<svelte:head><title>Récolement — Inventaire avant oubli</title></svelte:head>
<svelte:window onclick={relache} />

<main class="salle">
	<div class="plateau" bind:clientHeight={haut} bind:clientWidth={large}>
		<div class="scene">
			{#if Scene && fabrique}
				<Scene {fabrique} label={LABEL} {reduced} {libre} onson={(kind) => sound.play(kind)} onready={ready} onpick={picked} onnear={(lieu) => (near = lieu)} onuse={use} onview={cycle} onleave={leave} onlock={(on) => (locked = on)} onlost={lost} />
			{:else if entered}
				<p class="veille">{webgl === 'absent' ? "Votre appareil n'affiche pas la salle en 3D : l'enquête se joue quand même, avec les boutons ci-dessous." : 'On allume la salle…'}</p>
			{/if}
		</div>

		<div class="hud">
			<!-- The one thing to read at a glance: the figure, and whether it can be trusted. The same is written on the north wall. -->
			<p class="chiffre" aria-live="polite">
				<strong>{chiffre}</strong>
				<span class="mono verdict" class:sur={enquete.affiche.sur}>{enquete.affiche.verdict}</span>
				{#if enquete.tete}<span class="mono quoi">des jetons pour « {enquete.tete.title} »</span>{/if}
			</p>
			<p class="mono outils" class:assis={!roaming}>
				{#if !roaming}
					<button class="label-btn" onclick={leave}>{#if !tactile}<kbd>Échap</kbd>{/if} Reculer</button>
				{/if}
				<a class="label-btn marche" href="/">← Musée</a>
				<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son</button>
				{#if webgl === 'ok'}
					<button class="label-btn marche" onclick={cycle} aria-label="Changer de vue, touche V. Vue actuelle : {VUES[vue]}">{#if !tactile}<kbd>V</kbd>{/if} {VUES[vue]}</button>
				{/if}
			</p>
		</div>

		<div class="calque" class:voile={carton}>
			{#if carton}
				<Accueil {chiffre} titre={enquete.tete?.title ?? null} {webgl} {tactile} {keys} oncommencer={() => go('doublon')} onvisiter={enter} />
			{:else if roaming}
				<h1 class="sr-only">Récolement : la salle d'enquête</h1>
				{#if locked}<span class="viseur" class:cible={near} aria-hidden="true"></span>{/if}
				<div class="bas">
					{#if tactile && webgl === 'ok'}<Manette onsteer={(strafe, forward) => chambre?.steer(strafe, forward)} />{/if}
					<div class="centre">
						{#if near}
							<button class="label-btn accent invite" onclick={use}>{#if !tactile}<kbd>E</kbd>{/if} {ALLER[near]}</button>
						{:else if webgl === 'ok' && !tactile && !locked && vue !== 'ensemble'}
							<p class="mono aide">Cliquez dans la salle pour reprendre la souris. Sans elle : glissez pour regarder.</p>
						{:else if webgl === 'ok'}
							<p class="mono aide">{tactile ? 'Marchez vers une table, ou touchez-la.' : `Marchez vers une table : ${keys} ou flèches.`}</p>
						{/if}
						{@render parcours()}
					</div>
				</div>
			{:else}
				<section class="jeu" class:lecture={!estTable(spot)} class:registre={spot === 'registre'} aria-label={LIEUX[spot as Lieu]} bind:clientHeight={pied}>
					<!-- From one place to another without letting go of the inquiry: the pawn walks there by itself. -->
					{@render parcours()}
					{#if estTable(spot)}
						<Table {enquete} cas={spot} ontable={go} onjournal={() => go('journal')} />
					{:else if spot === 'journal'}
						<Journal journal={enquete.journal} broken={enquete.broken} toVerify={countAVerifier(enquete.journal)} billet={enquete.numero} />
					{:else if spot === 'registre'}
						<Registre {enquete} />
					{/if}
				</section>
			{/if}
		</div>
	</div>
	<p class="sr-only" aria-live="polite">{said}</p>
</main>

{#snippet parcours()}
	<nav class="tables parcours" aria-label="Aller à">
		{#each POSTES as { lieu, mot }, i (lieu)}
			{@const fait = estTable(lieu) && enquete.faits.includes(lieu)}
			<button class="label-btn" class:fait aria-current={spot === lieu ? 'step' : undefined} aria-label="{LIEUX[lieu]}{fait ? ' (décidé)' : ''}" onclick={() => go(lieu)}>
				{#if estTable(lieu)}{i + 1}<span class="mot">{' '}· {mot}</span>{fait ? ' ✓' : ''}{:else}{mot}{/if}
			</button>
		{/each}
	</nav>
{/snippet}

<style>
	/* « Nuit d'encre », as in the casino: the corridor's tokens, inverted for everything inside the room. */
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
		background: linear-gradient(rgb(20 20 19 / 0.96) 55%, transparent);
		pointer-events: none;
	}
	.hud :is(a, button),
	.calque :global(:is(a, button, input, label, [tabindex])),
	.calque :global(.carton) {
		pointer-events: auto;
	}
	.chiffre {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.7rem;
		min-width: 0;
	}
	.chiffre strong {
		font-size: clamp(1.5rem, 5vw, 2.1rem);
		font-weight: 500;
		line-height: 1;
	}
	/* A stamp, in words and in its frame: brass when the figure holds, vermilion with a dashed frame when it does not. */
	.verdict {
		padding: 0.1rem 0.5rem;
		border: 2px dashed var(--vermilion);
		color: var(--vermilion);
		font-weight: 600;
		transform: rotate(-2deg);
	}
	.verdict.sur {
		border: 2px solid var(--brass);
		color: var(--brass);
	}
	.quoi {
		flex-basis: 100%;
		max-width: 26rem;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--ink-soft);
		text-transform: none;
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
		background: rgb(20 20 19 / 0.45);
		pointer-events: auto;
		overflow-y: auto;
	}
	/* Where the visitor is among the five places, and which tables are behind them: said by a frame and a tick, not by colour alone. */
	.parcours {
		gap: 0.35rem;
	}
	.parcours .label-btn {
		padding: 0.4em 0.7em;
		font-size: 0.7rem;
	}
	.parcours [aria-current] {
		outline: 2px solid var(--brass);
		outline-offset: 1px;
		color: var(--brass);
	}
	.parcours .fait {
		border-style: dashed;
	}
	/* On a phone the three tables are their numbers: the five places stay on one line. */
	@media (max-width: 44rem) {
		.parcours .mot {
			display: none;
		}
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
	/* What the visitor stands in front of: its few lines and buttons over the foot of the picture, never more than the picture can spare. */
	.jeu {
		grid-area: 1 / 1;
		align-self: end;
		max-height: 74svh;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 2rem clamp(0.75rem, 3vw, 1.5rem) 0.9rem;
		background: linear-gradient(transparent, rgb(20 20 19 / 0.92) 2rem);
		pointer-events: auto;
	}
	/* The journal and the ledger are on the walls: the page only gives them to read, under the picture. */
	.jeu.lecture {
		max-height: 46svh;
	}
	/* The ledger is read at length: it takes the height of a table, and its rows scroll inside it. */
	.jeu.registre {
		max-height: none;
		height: 74svh;
	}
</style>
