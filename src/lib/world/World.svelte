<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { memories, memoryById, plaquesSource } from '#lib/collection.ts';
	import { IDLE_MS } from '#lib/clock.ts';
	import { ROUND } from '#lib/inventory.ts';
	import { STAMPS } from '#lib/passport.svelte.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import { Visit } from '#lib/visit.svelte.ts';
	import Cartel from '#lib/components/Cartel.svelte';
	import Ending from '#lib/components/Ending.svelte';
	import Registre from '#lib/components/Registre.svelte';
	import Manette from '#lib/casino/Manette.svelte';
	import { Inventaire } from './inventaire.svelte.ts';
	import { DOORS, HALL_X, SPAWN, type Reach, type Zone } from './plan.ts';
	import type { World } from './world3d.ts';
	import Souvenirs from './Souvenirs.svelte';

	let { behind, beat, onready, onreplay }: { behind: boolean; beat: number; onready: () => void; onreplay: () => void } = $props();

	const visit = new Visit();
	const VISIT_KEY = 'visite';
	const POLL_MS = 5000;
	let reduced = $state(false);
	const inv = new Inventaire(visit, () => reduced);
	let canvas = $state<HTMLCanvasElement | null>(null);
	let world = $state.raw<World | null>(null);
	let webgl = $state<'attente' | 'ok' | 'absent'>('attente');
	let tactile = $state(false);
	let here = $state<Reach>(null);
	let registre = $state(false);
	let coached = $state(false);
	let showEnding = $state(false);
	let zone = $state<Zone>('hall');
	let eye = $state(false);
	let lucarne = $state<{ x: number; y: number; w: number; h: number } | null>(null);
	/** The frame on the wall whose cartel is being read. */
	let reading = $state<number | null>(null);
	let lastInput = Date.now();
	// The clock waits for the visitor: no ink runs until they say they have understood, place the object, or show they will touch nothing.
	let briefed = $state(false), enteredAt = Date.now();
	const briefing = $derived(!briefed && visit.phase === 'expo' && !visit.inventoryDone && inv.step === 0);

	const score = $derived(visit.results.filter(Boolean).length);
	const corridorOpen = $derived(visit.phase === 'souvenirs');
	const cards = $derived(memories.map((m) => ({ id: m.id, inv: m.inv, title: m.title, year: m.year, wall: m.wall, hardship: m.hardship, alive: visit.alive.includes(m.id), jetons: visit.jetons[m.id] ?? 0 })));
	const prompt = $derived.by(() => {
		if (!here) return null;
		if (here.kind === 'gap') {
			const g = here.gap;
			return `Poser ici · entre ${inv.timeline[g - 1]?.year} et ${inv.timeline[g]?.year}`;
		}
		if (here.kind === 'frame') return `Lire le cartel · ${inv.timeline[here.index]?.year}`;
		if (here.kind === 'door') {
			const { id } = here;
			return `Entrer · ${STAMPS[id]} — ${DOORS.find((d) => d.id === id)!.what}`;
		}
		return corridorOpen && visit.unplaced ? `Miser un jeton · ${memoryById(here.id).title}` : null;
	});
	/** What to do now, in one sentence: the visitor is never left to guess. */
	const objectif = $derived.by(() => {
		if (visit.phase === 'fin') return 'Visite libre : relisez les cadres du mur (E) ou poussez une des trois portes.';
		if (corridorOpen) return visit.unplaced ? `Posez vos jetons sur les souvenirs de 2046 que vous voulez voir arriver. Il vous en reste ${visit.unplaced}.` : 'Jetons posés : « Rien ne va plus » termine la visite.';
		if (visit.inventoryDone) return 'Le couloir vers 2046 est ouvert : suivez les flèches rouges.';
		return 'Posez cet objet au mur, entre les deux bonnes années.';
	});
	$effect(() => {
		if (here?.kind !== 'frame') reading = null;
	});

	$effect(() => {
		world?.update({
			timeline: inv.timeline.map((c) => ({ id: c.id, year: c.year, title: c.title, kind: c.kind, verdict: inv.outcomes[c.id] })),
			open: inv.open,
			current: inv.current && !visit.inventoryDone ? { id: inv.current.id, title: inv.current.title, kind: inv.current.kind } : null,
			ink: inv.ink,
			lineOpen: visit.inventoryDone,
			read: visit.inventoryDone,
			guide: inv.current && !visit.inventoryDone ? 'gaps' : visit.inventoryDone && visit.phase === 'expo' ? 'line' : corridorOpen && visit.unplaced ? 'memories' : null,
			memories: cards
		});
	});
	$effect(() => {
		// Behind the trailer the hall is its film set: the camera plays the shot of the line on screen.
		world?.film(behind && !reduced ? beat : null);
		world?.setPaused((behind && reduced) || showEnding);
	});

	function use(r: NonNullable<Reach>) {
		lastInput = Date.now();
		if (r.kind === 'gap') place(r.gap);
		else if (r.kind === 'frame') reading = reading === r.index ? null : r.index;
		else if (r.kind === 'door') goto(DOORS.find((d) => d.id === r.id)!.href);
		else visit.place(r.id);
	}

	function place(gap: number) {
		briefed = true;
		inv.place(gap);
	}

	// Crossing the line is twenty years in a second: the picture goes to ink and the year runs from 2026 to 2046.
	let an = $state(0);
	function jump() {
		if (reduced || visit.phase !== 'expo') return;
		an = 2026;
		const tick = setInterval(() => ++an === 2046 && clearInterval(tick), 55);
	}

	/** Over the line: the pawn walks itself there; without the 3D world the visit simply moves on. */
	function passLine() {
		lastInput = Date.now();
		if (world) world.walkToPoint(HALL_X + 2.5, 0);
		else visit.crossLine();
	}

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		tactile = matchMedia('(pointer: coarse)').matches;
		visit.start();
		visit.resume(sessionStorage.getItem(VISIT_KEY));
		const onInput = (e: Event) => {
			lastInput = Date.now();
			if (!behind && e instanceof KeyboardEvent && e.key === 'Enter') briefed = true;
		};
		const events = ['keydown', 'pointerdown', 'touchstart'] as const;
		for (const ev of events) addEventListener(ev, onInput, { passive: true });

		let disposed = false;
		if (document.createElement('canvas').getContext('webgl2')) {
			webgl = 'ok';
			// The 3D engine is its own chunk: the overlay and the written registre never wait for it.
			Promise.all([import('./world3d.ts'), tick()]).then(([{ createWorld }]) => {
				if (disposed || !canvas) return;
				world = createWorld(canvas, {
					reduced,
					on: {
						reach: (r) => (here = r),
						glance: (b) => (lucarne = b),
						view: () => world?.eye((eye = !eye)),
						use,
						zone: (z) => ((zone = z), z === 'couloir' && visit.inventoryDone && (jump(), visit.crossLine()))
					}
				});
				onready();
			});
		} else ((webgl = 'absent'), (registre = true));

		const drip = setInterval(() => {
			if (behind) return void (enteredAt = Date.now());
			if (briefing && Date.now() - Math.max(enteredAt, lastInput) < 2 * IDLE_MS) return;
			briefed = true;
			if (!visit.frozen && visit.phase === 'expo') inv.drain(100);
		}, 100);
		// The guided visit: a judge who does nothing is walked over the line, then the house closes the bets.
		const heartbeat = setInterval(() => {
			if (behind || visit.frozen || !visit.inventoryDone || visit.phase === 'fin') return;
			if (Date.now() - lastInput < (visit.phase === 'souvenirs' ? 2 * IDLE_MS : IDLE_MS)) return;
			lastInput = Date.now();
			if (visit.phase === 'souvenirs') visit.rienNeVaPlus();
			else (passLine(), visit.crossLine());
		}, 1000);
		return () => {
			disposed = true;
			for (const ev of events) removeEventListener(ev, onInput);
			clearInterval(drip);
			clearInterval(heartbeat);
			world?.dispose();
		};
	});

	// Sounds, opt-in: a jeton placed, a memory erased, the bets closed.
	let heard: { placed: number; alive: number } | null = null;
	$effect(() => {
		const now = { placed: visit.placed, alive: visit.alive.length };
		if (heard && now.placed > heard.placed) sound.play('jeton');
		else if (heard && now.alive < heard.alive) sound.play('efface');
		heard = now;
	});

	// The ending: the corridor reacts first, then the page turns to the ticket; the registry stays live.
	function turn(fn: () => void | Promise<void>) {
		if (!reduced && document.startViewTransition) document.startViewTransition(fn).ready.catch(() => {});
		else fn();
	}

	function openEnding() {
		turn(async () => {
			showEnding = true;
			registre = false;
			await tick();
			document.getElementById('fin')?.focus({ preventScroll: true });
		});
	}

	$effect(() => {
		if (visit.phase !== 'fin') return;
		sessionStorage.setItem(VISIT_KEY, visit.snapshot());
		sound.play('fin');
		const show = setTimeout(openEnding, reduced || !world ? 0 : 1400);
		const poll = setInterval(() => visit.refresh(), POLL_MS);
		return () => (clearTimeout(show), clearInterval(poll));
	});

	function closeEnding() {
		turn(() => {
			showEnding = false;
			// The free visit starts in the hall, by the frames and the doors, not at the dead end of the corridor.
			if (zone === 'couloir') world?.respawn();
			canvas?.focus();
		});
	}

	function restart() {
		sessionStorage.removeItem(VISIT_KEY);
		showEnding = false;
		visit.restart();
		inv.reset();
		world?.respawn();
		coached = false;
	}
</script>

<main class="monde" class:derriere={behind} inert={behind}>
	{#if webgl === 'ok'}
		<canvas
			id="commencer"
			bind:this={canvas}
			tabindex="0"
			aria-label="Le musée en 3D. Z, Q, S, D pour marcher, flèches gauche et droite ou glisser pour tourner la vue, E pour agir, V pour voir par les yeux du visiteur, ou touchez un endroit pour y aller. Tout se joue aussi au clavier avec le bouton « Version texte »."
		></canvas>
	{:else}
		<p class="veille">Votre appareil n'affiche pas le musée en 3D : tout se joue ici, en version texte.</p>
	{/if}

	<h1 class="sr-only" id={webgl === 'ok' ? undefined : 'commencer'} tabindex="-1">Inventaire avant oubli</h1>
	<p class="sr-only">Souvenirs du futur : {visit.alive.length} sur {memories.length}</p>
	<div class="outils">
		<p class="marks" aria-hidden="true">
			<span class="mono">Souvenirs de 2046</span>
			{#each memories as m (m.id)}<span class="mark" class:lost={!visit.alive.includes(m.id)} class:kept={visit.jetons[m.id]}></span>{/each}
		</p>
		{#if visit.phase === 'expo' && !visit.inventoryDone}
			<button class="label-btn" aria-pressed={visit.frozen} onclick={() => (visit.frozen = !visit.frozen)}>Figer <span class="long">le temps</span></button>
		{/if}
		{#if visit.phase === 'fin' && !showEnding}<button class="label-btn accent" onclick={openEnding}>Billet</button>{/if}
		{#if world}<button class="label-btn" aria-pressed={eye} title="Voir par les yeux du visiteur (V)" onclick={() => world?.eye((eye = !eye))}>Vue</button>{/if}
		<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son</button>
		<button class="label-btn" aria-expanded={registre} aria-controls="tiroir" onclick={() => (registre = !registre)}>Version texte</button>
	</div>

	{#if inv.pending && inv.last && !showEnding}
		{#key inv.last.cardId}<p class="verdict stamp" class:ok={inv.last.ok} class:ko={!inv.last.ok} aria-hidden="true">{inv.last.ok ? 'Bien placé' : 'Raté'}<span class="mono">{inv.last.year}{inv.last.erasedTitle ? ' · −1 souvenir de 2046' : ''}</span></p>{/key}
	{/if}
	{#if lucarne}<p class="lucarne mono" style:left="{lucarne.x}px" style:top="{lucarne.y}px" style:width="{lucarne.w}px" style:height="{lucarne.h}px" aria-hidden="true"><span>2046 s'efface</span></p>{/if}
	{#if an}<p class="saut mono" class:arrive={an === 2046} aria-hidden="true" onanimationend={() => (an = 0)}>{an}</p>{/if}
	<p class="sr-only" aria-live="polite">
		{#if inv.last}{inv.last.ok ? `Bien inventorié : ${inv.last.title}, ${inv.last.year}.` : `Mal inventorié : ${inv.last.title} — c'était en ${inv.last.year}.${inv.last.erasedTitle ? ` Un souvenir de 2046 s'efface : ${inv.last.erasedTitle}.` : ''}`}{/if}
		{#if visit.inventoryDone}Inventaire terminé : {score} / {ROUND} bien placés.{/if}
	</p>

	{#if reading !== null && inv.timeline[reading]}
		{@const c = inv.timeline[reading]}
		<section class="objet lecture" aria-label="Cartel">
			{#if c.kind === 'reussite'}
				<Cartel exhibit={c.exhibit} />
			{:else}
				<p class="mono kind">Nuit de l'Info · {c.year}</p>
				<h2>{c.title}</h2>
				<p>{c.plaque.participants ? `${c.plaque.participants} participants, ${c.plaque.teams} équipes : une nuit entière, du coucher au lever du soleil, pour y répondre.` : 'La 20ᵉ édition : celle de cette nuit.'}</p>
				<a class="mono" href={plaquesSource} target="_blank" rel="noopener">Source : nuitdelinfo.com ↗</a>
			{/if}
			<button class="label-btn" onclick={() => (reading = null)}>Fermer</button>
		</section>
	{:else if !showEnding}
		<!-- One panel says where the visit stands and what to do next: the visitor is never left to guess. -->
		<section class="objet" aria-label="Votre visite">
			{#if visit.phase !== 'expo'}{:else if !visit.inventoryDone && inv.current}
				<p class="mono meta"><span>Objet {inv.step + 1} / {ROUND}</span>{#if inv.streak > 1}<span>{inv.streak} bien placés de suite</span>{/if}</p>
				<p class="mono kind">{inv.current.kind === 'reussite' ? "Réussite de l'Humanité" : "Sujet d'une Nuit de l'Info"}</p>
				<h2>{inv.current.title}</h2>
				{#if inv.pending && inv.last}
					<p class="stamp mono" class:ok={inv.last.ok} class:ko={!inv.last.ok}>{inv.last.ok ? 'Bien inventorié' : `Mal inventorié — c'était en ${inv.last.year}`}</p>
				{:else}
					<div class="encre" aria-hidden="true"><span style:transform="scaleX({inv.ink})" class:bas={inv.ink < 0.3}></span></div>
				{/if}
			{:else if visit.inventoryDone}
				<h2>Inventaire terminé&nbsp;: {score}&nbsp;/&nbsp;{ROUND} bien placés</h2>
				<p>Souvenirs du futur encore intacts : <strong>{visit.alive.length} sur {memories.length}</strong>.</p>
			{/if}
			{#if (reduced || !world) && visit.phase === 'expo' && inv.last && !inv.last.ok && inv.last.erasedTitle && (inv.pending || visit.inventoryDone)}
				<p class="efface">Un souvenir de 2046 s'efface : <strong>{inv.last.erasedTitle}</strong></p>
			{/if}
			{#if briefing}
				<!-- The clock waits here: the rule in two lines, then the visitor starts it. -->
				<ol class="regle" aria-label="Règle du jeu">
					<li>Cet objet a perdu sa date : {world ? 'posez-le au mur, entre les deux bonnes années.' : 'dans la liste, rangez-le entre les deux bonnes années.'}</li>
					<li>Faites vite : son encre s'efface, et une erreur efface un souvenir de 2046.</li>
				</ol>
				{#if world}
					<p class="mono touches">
						{#if tactile}Joystick pour marcher · glissez pour tourner la vue
						{:else}<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> marcher · <kbd>←</kbd><kbd>→</kbd> ou glisser : tourner la vue · <kbd>E</kbd> poser · <kbd>V</kbd> voir par ses yeux{/if}
					</p>
				{/if}
				<button class="label-btn accent" onclick={() => (briefed = true)}>Compris, lancer le chrono{#if !tactile} <kbd>Entrée</kbd>{/if}</button>
			{:else}
				<p class="objectif"><span class="mono">Objectif</span> {objectif}</p>
			{/if}
			{#if visit.phase === 'fin'}<button class="label-btn" onclick={restart}>Rejouer l'inventaire</button>{/if}
		</section>
	{/if}

	<div class="bas">
		{#if tactile && world}<Manette onsteer={(x, y) => world?.steer(x, y)} />{/if}
		<div class="centre">
			{#if here && prompt}
				<button class="label-btn accent invite" onclick={() => here && use(here)}>{#if !tactile}<kbd>E</kbd>{/if} {prompt}</button>
			{:else if visit.phase === 'expo' && visit.inventoryDone}
				<button class="label-btn accent invite" onclick={passLine}>Passer la ligne du 3 décembre 2026 →</button>
			{/if}
			{#if corridorOpen}
				<Souvenirs {visit} {coached} oncoached={() => (coached = true)} />
			{/if}
		</div>
	</div>

	{#if world && !showEnding && !briefing && zone === 'hall'}
		<button class="panneau gauche" onclick={() => world?.walkToPoint(-HALL_X + 2.4, 1.3)}><span class="mono">← 3 portes · Salles</span>Casino · Enquête · Boutique</button>
		<button class="panneau droite" disabled={!visit.inventoryDone} onclick={passLine}><span class="mono">{visit.inventoryDone ? 'Porte ouverte →' : "Porte fermée · finir l'inventaire"}</span>Couloir 2046 →</button>
	{:else if world && !showEnding && zone === 'portes'}
		<button class="panneau droite sortie" onclick={() => world?.walkToPoint(...SPAWN)}><span class="mono">Revenir →</span>Hall de l'inventaire</button>
	{/if}

	<aside id="tiroir" class="tiroir" hidden={!registre} aria-label="Version texte du jeu">
		{#if visit.phase === 'expo'}
			<Registre open={true} timeline={inv.timeline} outcomes={inv.outcomes} flashId={inv.last?.ok ? inv.last.cardId : null} gaps={inv.open} pending={inv.pending} done={visit.inventoryDone} onplace={place} />
		{:else}
			<ul class="liste">
				{#each cards as m (m.id)}
					<li>
						{#if m.alive}
							<p><span class="mono">{m.inv} · {m.year}</span> {m.title}</p>
							{#if corridorOpen}<button class="label-btn" disabled={!visit.unplaced} onclick={() => visit.place(m.id)} aria-label="Miser un jeton sur « {m.title} »">Miser un jeton</button>{/if}
							{#if m.jetons}<button class="label-btn" disabled={!corridorOpen} onclick={() => visit.take(m.id)}>Reprendre ({m.jetons})</button>{/if}
						{:else}<p class="mono">{m.inv} · souvenir effacé</p>{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<nav class="portes" aria-label="Portes du musée">
			{#each DOORS as d (d.id)}<a href={d.href}>{STAMPS[d.id]}</a>{/each}
		</nav>
		<button class="mono replay" onclick={onreplay}>▶ Revoir la bande-annonce</button>
	</aside>

	{#if showEnding}
		<!-- The ending is a full museum page, like the side rooms, not a modal popup over the 3D hall. -->
		<div class="feuille">
			<div class="billet">
				<header class="billet-barre">
					<p class="mono">Musée des réussites de l'Humanité · Billet de visite</p>
					<button class="label-btn" onclick={closeEnding}>← Continuer la visite</button>
				</header>
				<Ending {visit} onrestart={restart} />
			</div>
		</div>
	{/if}
</main>

<style>
	.monde { position: fixed; inset: 0; overflow: hidden; background: var(--ink); }
	/* Behind the trailer's title card only the hall shows, not its panels. */
	.monde.derriere > :global(:not(canvas)) { visibility: hidden; }
	canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; outline: none; }
	/* The room darkens towards the edges of the picture, like an old print. */
	.monde::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; box-shadow: inset 0 0 18vmin rgb(20 20 19 / 0.55); }
	.veille { position: absolute; inset: 0; display: grid; place-items: center; padding: 2rem; color: var(--paper); text-align: center; }
	.marks { display: inline-flex; align-items: center; gap: 0.28rem; }
	.mark { width: 0.65rem; height: 0.65rem; background: var(--ink); border: 1.5px solid var(--ink); }
	.mark.kept { background: var(--vermilion); border-color: var(--vermilion); }
	.mark.lost { background: transparent; border-color: var(--vermilion); opacity: 0.6; }
	.outils { position: absolute; z-index: 3; top: 0.7rem; right: clamp(0.6rem, 2.5vw, 1.25rem); display: flex; align-items: stretch; gap: 0.4rem; }
	.outils .label-btn { min-height: 36px; padding: 0.3em 0.7em; font-size: 0.68rem; }
	/* Paper only at rest: hovered or pressed, the global ink and vermilion grounds keep the label readable. */
	.outils .label-btn:not(.accent, :hover, [aria-pressed='true']) { background: var(--paper); }
	.marks { background: var(--paper); border: 2px solid var(--ink); padding: 0 0.6rem; }
	.objet {
		/* A gilt fillet inside the ink edge: the panel is a cartel of this gallery. */
		box-shadow: inset 0 0 0 4px var(--paper), inset 0 0 0 6px #c9a24b;
		position: absolute; z-index: 2; top: 0.7rem; left: clamp(0.6rem, 2.5vw, 1.25rem);
		width: min(23rem, calc(100% - 1.2rem));
		background: var(--paper); border: 2px solid var(--ink); padding: 0.7rem 0.9rem;
		display: grid; gap: 0.4rem;
	}
	.meta { display: flex; justify-content: space-between; color: var(--ink-soft); border-bottom: 1px solid var(--brass); padding-bottom: 0.3rem; }
	.kind { color: var(--ink-soft); font-size: 0.62rem; }
	.objet h2 { font-size: clamp(1.15rem, 2.6vw, 1.5rem); line-height: 1.15; }
	.encre { height: 7px; border: 1px solid var(--ink); }
	.encre span { display: block; height: 100%; background: var(--ink); transform-origin: left; transition: transform 0.1s linear; }
	.encre span.bas { background: var(--vermilion); }
	.efface { border: 1px solid var(--vermilion); color: var(--vermilion); padding: 0.35rem 0.55rem; font-size: 0.88rem; }
	.stamp { justify-self: start; font-size: 0.7rem; }
	.verdict {
		position: absolute; z-index: 2; inset: auto 0 15%; margin-inline: auto; width: fit-content; pointer-events: none;
		display: grid; justify-items: center; padding: 0.35rem 1.4rem 0.5rem; border-width: 6px; background: var(--paper);
		font: 600 clamp(1.8rem, 6vw, 3rem) / 1 var(--serif); text-transform: uppercase; letter-spacing: 0.04em;
	}
	.lucarne { position: absolute; z-index: 2; margin: 0; box-sizing: border-box; display: grid; align-items: end; justify-items: start; pointer-events: none; border: 3px solid var(--vermilion); box-shadow: 6px 6px 0 rgb(20 20 19 / 0.8); }
	.lucarne span { background: var(--vermilion); color: var(--paper); padding: 0.2rem 0.5rem; font-size: 0.62rem; }
	.saut {
		position: absolute; z-index: 5; inset: 0; margin: 0; display: grid; place-items: center; pointer-events: none;
		background: var(--ink); color: var(--paper); font-size: clamp(4rem, 22vw, 15rem); font-weight: 600; letter-spacing: -0.02em;
		animation: saut 2.1s ease-in-out both;
	}
	.saut.arrive { color: var(--vermilion); }
	@keyframes saut { 0% { opacity: 0; } 12%, 78% { opacity: 1; } 100% { opacity: 0; } }
	.verdict.ok { transform: rotate(-4deg); }
	.verdict.ko { transform: rotate(3deg); }
	.verdict span { font-size: 0.42em; letter-spacing: 0.2em; }
	.bas {
		position: absolute; z-index: 2; inset: auto 0 0; pointer-events: none;
		display: flex; align-items: flex-end; gap: 1rem; padding: 0.9rem clamp(0.6rem, 2.5vw, 1.25rem);
	}
	.bas :global(:is(button, a, .manette, .coach)) { pointer-events: auto; }
	.centre { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 0.6rem; }
	.invite { font-size: clamp(0.8rem, 3.2vw, 1rem); padding: 0.7rem 1.1rem; max-width: 100%; }
	kbd { font-family: var(--mono); border: 1px solid currentColor; padding: 0 0.35em; margin-right: 0.3em; }
	.objectif { font-size: 0.98rem; line-height: 1.3; border-left: 0.3rem solid var(--vermilion); padding-left: 0.55rem; }
	.objectif .mono { color: var(--vermilion); margin-right: 0.3em; }
	.objet .label-btn { justify-self: start; }
	.regle { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.2rem; font-size: 0.98rem; line-height: 1.3; }
	.objet .label-btn kbd { margin: 0 0 0 0.5em; }
	.touches { color: var(--ink-soft); text-transform: none; font-size: 0.7rem; }
	.touches kbd { color: var(--ink); background: #fff; border-radius: 3px; border-bottom-width: 2px; margin-right: 0.15em; }
	.lecture { z-index: 3; max-height: calc(100% - 9rem); overflow-y: auto; }
	.panneau {
		position: absolute; z-index: 2; top: 46%; padding: 0.5rem 0.85rem; cursor: pointer; text-align: left;
		background: var(--vermilion); color: var(--paper); border: 2px solid var(--ink); font: 500 1.05rem var(--serif);
		box-shadow: 0 3px 12px rgb(20 20 19 / 0.35);
	}
	.panneau .mono { display: block; font-size: 0.62rem; opacity: 0.92; }
	/* Low on the left: the visit panel above grows with the title of the object and must never sit under it. */
	.panneau.gauche { top: auto; bottom: 5.5rem; left: 0; border-left: 0; background: var(--ink); color: var(--paper); border-color: #c9a24b; }
	.panneau.gauche .mono { color: #f0cf73; }
	.panneau.droite { right: 0; border-right: 0; text-align: right; }
	.panneau.sortie { top: auto; bottom: 5.5rem; }
	.panneau:disabled { background: var(--paper); color: var(--ink); border-color: var(--ink); cursor: default; }
	.panneau:disabled .mono { color: var(--vermilion); }
	.tiroir {
		position: absolute; z-index: 4; top: 3.4rem; right: 0; bottom: 0;
		width: min(26rem, 100%); overflow-y: auto; background: var(--paper);
		border-left: 2px solid var(--ink); padding: 0.9rem; display: grid; align-content: start; gap: 1rem;
	}
	.tiroir[hidden] { display: none; }
	.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
	.liste li { border: var(--rule); padding: 0.55rem 0.7rem; display: grid; gap: 0.4rem; justify-items: start; }
	.portes { display: grid; gap: 0.3rem; border-top: var(--rule); padding-top: 0.6rem; }
	.replay { justify-self: start; background: none; border: none; padding: 0; text-decoration: underline; cursor: pointer; color: inherit; }
	.portes a::before { content: '→ '; color: var(--vermilion); }
	.feuille { position: fixed; inset: 0; z-index: 5; overflow-y: auto; overflow-x: clip; background: var(--paper); border-top: 3px solid var(--vermilion); }
	.billet { max-width: 70rem; margin: 0 auto; }
	.billet-barre { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 1.1rem clamp(1rem, 4vw, 3rem); border-bottom: var(--rule); color: var(--ink-soft); }
	.billet-barre .label-btn { color: var(--ink); }
	@media (max-width: 599px) {
		.long { display: none; }
		.marks { display: none; }
		.outils { gap: 0.25rem; }
		.outils .label-btn { padding: 0.3em 0.5em; font-size: 0.6rem; letter-spacing: 0.04em; }
		.objet { top: 3.2rem; padding: 0.55rem 0.7rem; }
		.kind { display: none; }
		.objet h2 { font-size: 1.05rem; }
		.objectif { font-size: 0.85rem; }
		.panneau { top: auto; bottom: 10.2rem; font-size: 0.82rem; padding: 0.35rem 0.55rem; max-width: 9.5rem; }
		.panneau .mono { font-size: 0.52rem; }
		.panneau.gauche { bottom: 10.2rem; }
	}
</style>
