<script lang="ts">
	import { tick } from 'svelte';
	import { memories, memoryById } from '#lib/collection.ts';
	import { CARD_MS, ROUND, anchors, choices, deal, fits, insert, type Card } from '#lib/inventory.ts';
	import type { GalleryState } from '#lib/gallery3d.ts';
	import type { Visit } from '#lib/visit.svelte.ts';
	import Cartel from './Cartel.svelte';
	import Gallery3D from './Gallery3D.svelte';

	let { visit }: { visit: Visit } = $props();

	type Outcome = { cardId: string; title: string; year: number; ok: boolean; erasedTitle: string | null };

	const fmt = new Intl.NumberFormat('fr-FR');
	const FEEDBACK_MS = 1200;

	let dealId = $state(0);
	let hand = $state<Card[]>(deal());
	let timeline = $state<Card[]>([...anchors]);
	let step = $state(0);
	let streak = $state(0);
	let pending = $state(false);
	let outcomes = $state<Record<string, boolean>>({});
	let lastOutcome = $state<Outcome | null>(null);
	let chosenGap = $state<number | null>(null);
	let inkLeft = $state(1);
	let active = $state(false);
	let registreOpen = $state(true);

	$effect(() => {
		registreOpen = !active;
	});

	let rootEl = $state<HTMLElement | null>(null);
	let timelineEl = $state<HTMLOListElement | null>(null);
	let passBtn = $state<HTMLButtonElement | null>(null);
	let inView = $state(typeof IntersectionObserver === 'undefined');

	const currentCard = $derived<Card | undefined>(hand[step]);
	const score = $derived(visit.results.filter(Boolean).length);
	const paused = $derived(visit.frozen || !inView || visit.phase !== 'expo');

	let feedbackTimer: ReturnType<typeof setTimeout> | null = null;
	const clearFeedback = () => {
		if (feedbackTimer !== null) clearTimeout(feedbackTimer);
		feedbackTimer = null;
	};
	$effect(() => () => clearFeedback());

	// Pause ink while off-screen so cards never expire unseen before the visitor reaches the room.
	$effect(() => {
		if (!rootEl || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting));
		io.observe(rootEl);
		return () => io.disconnect();
	});

	let seenResults = 0;
	$effect(() => {
		const len = visit.results.length;
		if (len === 0 && seenResults > 0) {
			clearFeedback();
			dealId += 1;
			hand = deal();
			timeline = [...anchors];
			step = 0;
			streak = 0;
			pending = false;
			outcomes = {};
			lastOutcome = null;
			chosenGap = null;
			inkLeft = 1;
		}
		seenResults = len;
	});

	let activeKey = '';
	let remaining = CARD_MS;
	$effect(() => {
		const key = `${dealId}-${step}`;
		if (activeKey !== key) {
			activeKey = key;
			remaining = CARD_MS;
			inkLeft = 1;
		}
		if (visit.inventoryDone || pending || paused) return;
		const startRem = remaining;
		const t0 = performance.now();
		const id = setTimeout(() => place(null), startRem);
		const meter = active ? setInterval(() => (inkLeft = Math.max(0, (startRem - (performance.now() - t0)) / CARD_MS)), 100) : null;
		return () => {
			clearTimeout(id);
			if (meter !== null) clearInterval(meter);
			if (activeKey === key && !pending && !visit.inventoryDone) {
				remaining = Math.max(0, startRem - (performance.now() - t0));
				inkLeft = remaining / CARD_MS;
			}
		};
	});

	// Three gaps to choose from (the right one and two decoys), drawn once per card: a long frise stays playable.
	const open = $derived(currentCard && !visit.inventoryDone ? choices(timeline, currentCard) : []);

	const galleryState = $derived<GalleryState>({
		timeline: timeline.map((c) => ({ id: c.id, year: c.year, title: c.title, kind: c.kind, verdict: outcomes[c.id] })),
		current: currentCard && (!visit.inventoryDone || pending) ? { id: currentCard.id, title: currentCard.title, kind: currentCard.kind } : null,
		remaining: inkLeft,
		alive: visit.alive.length,
		pending,
		lastId: lastOutcome?.cardId ?? null,
		lastOk: lastOutcome?.ok ?? null,
		chosenGap,
		open,
		done: visit.inventoryDone
	});

	const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	function place(gap: number | null) {
		const card = hand[step];
		if (visit.inventoryDone || pending || !card) return;
		const hadFocus = gap !== null && Boolean(timelineEl?.contains(document.activeElement));
		const ok = gap !== null && fits(timeline, gap, card);
		const before = [...visit.alive];
		visit.inventoried(ok);
		const erasedId = before.find((id) => !visit.alive.includes(id));

		outcomes = { ...outcomes, [card.id]: ok };
		chosenGap = gap;
		timeline = insert(timeline, card);
		streak = ok ? streak + 1 : 0;
		lastOutcome = { cardId: card.id, title: card.title, year: card.year, ok, erasedTitle: erasedId ? memoryById(erasedId).title : null };

		const done = visit.inventoryDone;
		if (done && hadFocus) tick().then(() => passBtn?.focus({ preventScroll: true }));
		if (reducedMotion()) {
			if (!done) step += 1;
			return;
		}
		pending = true;
		feedbackTimer = setTimeout(() => {
			feedbackTimer = null;
			if (!done) step += 1;
			pending = false;
		}, FEEDBACK_MS);
	}

	function scrollToLine() {
		const el = document.getElementById('ligne');
		if (!el) throw new Error('Section #ligne introuvable.');
		el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
	}
</script>

<div class="inventory" bind:this={rootEl} style="--card-ms: {CARD_MS}ms">
	<div class="hud" role="region" aria-label="État de l'inventaire">
		<p class="mono">Objet {Math.min(step + 1, ROUND)} / {ROUND}</p>
		<p class="hud-memories">
			<span class="sr-only">Souvenirs du futur : {visit.alive.length} sur {memories.length}</span>
			<span class="mono muted" aria-hidden="true">2046</span>
			{#each memories as m (m.id)}<span class="mark" class:lost={!visit.alive.includes(m.id)} aria-hidden="true"></span>{/each}
		</p>
		<p class="mono">Série : {streak}</p>
		<button type="button" class="label-btn compact-btn" aria-pressed={visit.frozen} onclick={() => (visit.frozen = !visit.frozen)}>Figer le temps</button>
	</div>

	<p class="sr-only" aria-live="polite">
		{#if lastOutcome}
			{#if lastOutcome.ok}Bien inventorié : {lastOutcome.title}, {lastOutcome.year}. Série : {streak}.{:else}Mal inventorié : {lastOutcome.title} — c'était en {lastOutcome.year}.{lastOutcome.erasedTitle ? ` Un souvenir de 2046 s'efface : ${lastOutcome.erasedTitle}.` : ''}{/if}
		{/if}
		{#if visit.inventoryDone}Inventaire terminé : {score} / {ROUND} bien placés. Souvenirs du futur : {visit.alive.length} sur {memories.length}.{/if}
	</p>

	<div class="arena" class:with-3d={active}>
		<Gallery3D bind:active state={galleryState} ongap={place} />

		<div class="workbench">
			<div class="desk" class:is-done={visit.inventoryDone}>
			{#if visit.results.length === 0 && !visit.inventoryDone}
				<div class="howto" aria-label="Règle de l'inventaire">
					{#if active}
						<p>Placez chaque objet à sa date avant la fin de l'encre — une erreur efface un souvenir de 2046.</p>
					{:else}
						<p>Placez chaque objet à sa date sur la frise avant que son encre ne s'épuise.</p>
						<p>Mauvaise date ou encre vide : un souvenir de 2046 s'efface.</p>
						<p>Vos souvenirs survivants seront ceux que vous sauverez après la ligne.</p>
					{/if}
				</div>
			{/if}

			{#if currentCard && (!visit.inventoryDone || pending)}
				{#key `${dealId}-${step}`}
					<article class="tag-card appear" class:sr-only={active} class:paused class:wrong={pending && lastOutcome !== null && !lastOutcome.ok} aria-label="Objet à inventorier">
						<div class="tag-meta mono">
							<span>{currentCard.kind === 'reussite' ? "Réussite de l'Humanité" : "Sujet d'une Nuit de l'Info"}</span>
							<span>{pending && lastOutcome ? lastOutcome.year : 'À dater'}</span>
						</div>
						<h3 class="tag-title">{currentCard.title}</h3>
						{#if pending && lastOutcome}
							<p class="stamp mono" class:ok={lastOutcome.ok} class:ko={!lastOutcome.ok}>
								{lastOutcome.ok ? 'Bien inventorié' : `Mal inventorié — c'était en ${lastOutcome.year}`}
							</p>
						{:else}
							<div class="ink-meter" aria-hidden="true">
								<span class="mono ink-caption muted">{visit.frozen ? 'Temps figé' : "Encre d'inventaire"}</span>
								<div class="ink-track"><span class="ink-bar"></span></div>
							</div>
						{/if}
					</article>
				{/key}
			{/if}

			{#if lastOutcome && (!pending || active || (!lastOutcome.ok && lastOutcome.erasedTitle))}
				{#key lastOutcome.cardId}
					<div class="feedback">
						{#if !pending || active}
							<p class="last-verdict">
								<span class="stamp static mono" class:ok={lastOutcome.ok} class:ko={!lastOutcome.ok}>
									{lastOutcome.ok ? 'Bien inventorié' : `Mal inventorié — c'était en ${lastOutcome.year}`}
								</span>
								<span class="muted">{lastOutcome.title}{lastOutcome.ok ? ` (${lastOutcome.year})` : ''}</span>
							</p>
						{/if}
						{#if !lastOutcome.ok && lastOutcome.erasedTitle}
							<p class="erased-line">
								<span class="blot" aria-hidden="true"></span>
								Un souvenir de 2046 s'efface : <strong>{lastOutcome.erasedTitle}</strong>
							</p>
						{/if}
					</div>
				{/key}
			{/if}

			{#if visit.inventoryDone}
				<div class="done appear" role="region" aria-label="Bilan de l'inventaire">
					<p class="mono kicker">Registre clôturé</p>
					<h3 class="done-title">Inventaire terminé : {score} / {ROUND} bien placés</h3>
					<p class="muted">Souvenirs du futur encore intacts : <strong>{visit.alive.length} sur {memories.length}</strong>.</p>
					<button bind:this={passBtn} type="button" class="label-btn accent" onclick={scrollToLine}>Passer la ligne du 3 décembre 2026 ↓</button>
				</div>
			{/if}
		</div>

			<details class="registre" bind:open={registreOpen}>
				<summary class="mono">Registre écrit — jouer au clavier ou au lecteur d'écran</summary>
				<ol class="timeline" class:done={visit.inventoryDone} bind:this={timelineEl} aria-label="Frise chronologique de l'inventaire">
					{#each timeline as item, i (item.id)}
						{@const verdict = outcomes[item.id]}
						<li>
							<div
								class="placed"
								class:tonight={item.year === 2026 && verdict === undefined}
								class:flash-ok={lastOutcome?.ok === true && lastOutcome.cardId === item.id}
								class:placed-ko={verdict === false}
							>
								<div class="placed-head">
									<span class="year mono">{item.year}</span>
									{#if verdict === true}
										<span class="stamp ok mono">Bien inventorié</span>
									{:else if verdict === false}
										<span class="stamp ko mono">Mal inventorié — c'était en {item.year}</span>
									{:else}
										<span class="mono who">{item.year === 2026 ? 'Ce soir' : 'Première Nuit'}</span>
									{/if}
								</div>

								{#if item.kind === 'reussite'}
									<Cartel exhibit={item.exhibit} />
								{:else}
									<p class="nuit-title">{item.title}</p>
									<p class="mono who">
										{item.plaque.participants !== null && item.plaque.teams !== null
											? `${fmt.format(item.plaque.participants)} participants, ${fmt.format(item.plaque.teams)} équipes`
											: 'cette nuit'}
									</p>
								{/if}
							</div>

							{#if !visit.inventoryDone && open.includes(i + 1)}
								<div class="gap">
									<button
										type="button"
										class="label-btn compact-btn"
										aria-disabled={pending}
										aria-label="Placer entre {item.year} et {timeline[i + 1].year}"
										onclick={() => place(i + 1)}
									>Placer ici</button>
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			</details>
		</div>
	</div>
</div>

<style>
	.inventory { display: grid; gap: 1.25rem; }
	.muted { color: var(--ink-soft); }
	.kicker { color: var(--vermilion); }
	.hud {
		position: sticky;
		top: 0;
		z-index: 5;
		background: var(--paper);
		border-top: 2px solid var(--ink);
		border-bottom: var(--rule);
		padding: 0.4rem 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem 0.9rem;
	}
	.hud-memories { display: inline-flex; align-items: center; gap: 0.3rem; }
	.mark {
		width: 0.68rem;
		height: 0.68rem;
		border: 1.5px solid var(--ink);
		background: var(--ink);
		position: relative;
	}
	.mark.lost { background: transparent; border-color: var(--vermilion); }
	.mark.lost::after {
		content: '';
		position: absolute;
		inset: 50% -2px auto;
		height: 1.5px;
		background: var(--vermilion);
		transform: rotate(-45deg);
	}
	.compact-btn { padding: 0.38em 0.8em; font-size: 0.72rem; }
	.compact-btn[aria-disabled='true'] { opacity: 0.45; cursor: not-allowed; }
	.arena { display: grid; gap: 1rem; }
	.workbench { display: grid; gap: 1.5rem; align-items: start; }
	.registre > summary {
		cursor: pointer;
		padding: 0.65rem 0.85rem;
		border: var(--rule);
		background: var(--paper);
	}
	.registre[open] > summary { margin-bottom: 0.85rem; }
	@media (min-width: 900px) {
		.workbench { grid-template-columns: minmax(18rem, 23rem) minmax(0, 1fr); gap: 2.5rem; }
		.desk { position: sticky; top: 4.2rem; }
		.arena.with-3d { grid-template-columns: minmax(0, 1fr); }
		.with-3d .workbench { display: contents; }
		/* Bottom-left, over the floor: never on the frames' row nor on the held card at the bottom centre. */
		.with-3d .desk {
			grid-area: 1 / 1;
			position: relative;
			top: auto;
			z-index: 2;
			align-self: end;
			justify-self: start;
			max-width: min(22rem, calc(50% - 9.5rem));
			margin: 0 0 0.85rem;
			gap: 0.4rem;
		}
		.with-3d .desk.is-done {
			position: relative;
			top: auto;
			align-self: end;
			justify-self: center;
			max-width: 26rem;
			margin: 0 0 0.85rem;
		}
		.with-3d .howto, .with-3d .feedback {
			background: var(--paper);
			border: var(--rule);
			padding: 0.4rem 0.65rem;
		}
		.with-3d .howto { border-left: 3px solid var(--brass); font-size: 0.78rem; }
		.with-3d .feedback { font-size: 0.82rem; gap: 0.35rem; }
		.with-3d .erased-line { padding: 0.38rem 0.55rem; font-size: 0.82rem; }
		.with-3d .registre { grid-row: 2; }
	}
	.desk { display: grid; gap: 0.85rem; }
	.howto {
		border-left: 2px solid var(--brass);
		padding-left: 0.75rem;
		display: grid;
		gap: 0.2rem;
		font-size: 0.9rem;
		line-height: 1.3;
		color: var(--ink-soft);
	}
	.tag-card {
		border: var(--rule);
		border-top: 3px solid var(--ink);
		padding: 0.85rem 1rem 0.95rem;
		background: var(--paper);
		display: grid;
		gap: 0.75rem;
	}
	.tag-card.wrong { border-color: var(--vermilion); animation: card-shake 0.42s ease-in-out; }
	.tag-meta {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		color: var(--ink-soft);
		padding-bottom: 0.45rem;
		border-bottom: 1px solid var(--brass);
	}
	.tag-title { font-size: clamp(1.25rem, 2.5vw, 1.65rem); line-height: 1.2; }
	.ink-meter { display: grid; gap: 0.25rem; }
	.ink-caption { font-size: 0.64rem; }
	.ink-track { height: 6px; border: 1px solid var(--ink); overflow: hidden; }
	.ink-bar {
		display: block;
		width: 100%;
		height: 100%;
		background: var(--ink);
		transform-origin: left center;
		animation: ink-drain var(--card-ms) linear forwards;
	}
	.paused .ink-bar { animation-play-state: paused; }
	.feedback { display: grid; gap: 0.5rem; justify-items: start; }
	.last-verdict { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.55rem; font-size: 0.9rem; }
	.stamp {
		display: inline-block;
		padding: 0.1rem 0.45rem;
		border: 3px double currentColor;
		font-size: 0.68rem;
		animation: stamp-in 0.38s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	.stamp.static { animation: none; }
	.stamp.ok { color: var(--ink); transform: rotate(-1.5deg); }
	.stamp.ko { color: var(--vermilion); transform: rotate(1.5deg); }
	.erased-line {
		position: relative;
		overflow: hidden;
		width: 100%;
		border: 1px solid var(--vermilion);
		padding: 0.55rem 0.75rem;
		color: var(--vermilion);
		font-size: 0.92rem;
	}
	.blot {
		position: absolute;
		inset: 50% auto auto 2.5rem;
		width: 6rem;
		aspect-ratio: 1;
		margin: -3rem 0 0 -3rem;
		border-radius: 46% 54% 41% 59% / 55% 43% 57% 45%;
		background: var(--ink);
		animation: blot 1.3s ease-out forwards;
		pointer-events: none;
	}
	.done { border: 2px solid var(--ink); background: var(--paper); padding: 1rem; display: grid; gap: 0.6rem; justify-items: start; }
	.done-title { font-size: clamp(1.25rem, 2.4vw, 1.55rem); }
	.timeline { list-style: none; margin: 0; padding: 0 0 0 0.85rem; border-left: 2px solid var(--brass); display: grid; }
	.timeline.done { gap: 0.5rem; }
	.placed { border: var(--rule); padding: 0.65rem 0.85rem; background: var(--paper); display: grid; gap: 0.35rem; }
	.placed.placed-ko { border-left: 3px solid var(--vermilion); }
	.placed.flash-ok { animation: ink-to-paper 0.8s cubic-bezier(0.16, 1, 0.3, 1); }
	.placed-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.4rem; }
	.year { font-size: 0.88rem; font-weight: 600; }
	.who { color: var(--ink-soft); font-size: 0.66rem; }
	.tonight .year, .tonight .who { color: var(--vermilion); }
	.nuit-title { font-size: 1rem; line-height: 1.3; }
	.gap { padding: 0.45rem 0; display: flex; align-items: center; gap: 0.5rem; }
	.gap::before { content: ''; width: 0.85rem; margin-left: -0.85rem; border-top: 1px dashed var(--brass); }
	@keyframes ink-drain {
		0% { transform: scaleX(1); background: var(--ink); }
		70% { background: var(--ink); }
		75% { background: var(--vermilion); }
		100% { transform: scaleX(0); background: var(--vermilion); }
	}
	@keyframes card-shake {
		0%, 100% { transform: translateX(0); }
		20% { transform: translateX(-8px); }
		40% { transform: translateX(7px); }
		60% { transform: translateX(-5px); }
		80% { transform: translateX(4px); }
	}
	@keyframes stamp-in {
		from { transform: scale(2) rotate(-8deg); opacity: 0; }
	}
	@keyframes ink-to-paper {
		from { background: var(--ink); color: var(--paper); }
		to { background: var(--paper); color: var(--ink); }
	}
	@keyframes blot {
		from { transform: scale(0.12) rotate(-20deg); opacity: 0.8; }
		to { transform: scale(2.2) rotate(10deg); opacity: 0.05; }
	}
	@media (prefers-reduced-motion: reduce) {
		.ink-bar, .blot, .stamp, .tag-card.wrong, .placed.flash-ok { animation: none; }
	}
</style>
