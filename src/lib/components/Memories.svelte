<script lang="ts">
	import { exhibits, line, memories } from '#lib/collection.ts';
	import { TICK_MS } from '#lib/clock.ts';
	import type { Visit } from '#lib/visit.svelte.ts';
	import { sound } from '#lib/sound.svelte.ts';

	let { visit }: { visit: Visit } = $props();

	const mirrorTitle = (id?: string) => (id === 'line' ? line.title : exhibits.find((e) => e.id === id)?.title);
	const choosing = $derived(visit.phase === 'souvenirs');
	const nextTitle = $derived(memories.find((m) => m.id === visit.nextOut)?.title);

	let heard: { placed: number; alive: number; fin: boolean } | null = null;
	$effect(() => {
		const now = { placed: visit.placed, alive: visit.alive.length, fin: visit.phase === 'fin' };
		if (!heard) heard = now;
		else if (now.fin && !heard.fin) sound.play('fin');
		else if (now.placed > heard.placed) sound.play('jeton');
		else if (now.alive < heard.alive) sound.play('efface');
		heard = now;
	});
</script>

<section class="ephemere" id="souvenirs" tabindex="-1" aria-labelledby="eph-title">
	<header class="room">
		<p class="mono">Exposition éphémère · souvenirs du futur, en train de s'effacer</p>
		<h2 id="eph-title">2026 — 2046</h2>
		<p class="rule-text">Trois jetons. Misez sur les futurs que vous vous engagez à ramener. Ce que vous ne choisissez pas s'efface.</p>
	</header>

	<p class="sr-only" aria-live="polite">Souvenirs restants : {visit.alive.length}</p>

	<ul class="frames" style="--tick: {TICK_MS}ms">
		{#each memories as m (m.id)}
			{@const alive = visit.alive.includes(m.id)}
			{@const n = visit.jetons[m.id] ?? 0}
			<li class={m.wall} class:fading={visit.nextOut === m.id} class:frozen={visit.frozen || visit.briefing} class:staked={n > 0}>
				{#if alive}
					<article aria-labelledby="m-{m.id}">
						{#if n}<p class="protege mono" aria-hidden="true">Protégé{n > 1 ? ` × ${n}` : ''}</p>{/if}
						<p class="mono inv">{m.inv} · souvenir · {m.wall === 'premiere' ? 'Première fois' : 'Dernière fois'}</p>
						<h3 id="m-{m.id}">{m.title}</h3>
						<p class="year mono">{m.year} · plaque de la Nuit {m.year}</p>
						<p class="hardship">{m.hardship}</p>
						{#if m.nuits.length || m.mirror}
							<p class="echo mono">
								{#if m.nuits.length}Écho des Nuits {m.nuits.join(', ')}{/if}{#if m.nuits.length && m.mirror} · {/if}{#if m.mirror}En face : {mirrorTitle(m.mirror)}{/if}
							</p>
						{/if}
						{#if choosing}
							<div class="stake">
								<button class="label-btn" disabled={!visit.unplaced} onclick={() => visit.place(m.id)} aria-label="Miser un jeton sur « {m.title} »">Miser un jeton</button>
								{#each { length: n }, i (i)}
									<button class="jeton" onclick={() => visit.take(m.id)} aria-label="Reprendre un jeton de « {m.title} »"><span class="dot"></span></button>
								{/each}
							</div>
						{:else if n}
							<p class="mono kept">{n} jeton{n > 1 ? 's' : ''} · gardé</p>
						{/if}
					</article>
					{#if visit.nextOut === m.id}<span class="sablier" aria-hidden="true"></span>{/if}
				{:else}
					<p class="erased mono">{m.inv}<br /><span>Souvenir effacé</span></p>
				{/if}
			</li>
		{/each}
	</ul>

	{#if choosing}
		<div class="tray" role="group" aria-label="Vos jetons">
			{#if visit.briefing}
				<div class="coach appear" role="region" aria-label="Comment jouer">
					<p class="mono">Le temps est suspendu · comment jouer</p>
					<ol>
						<li><strong>Ces sept souvenirs de 2046 s'effacent</strong>, un toutes les {TICK_MS / 1000} secondes. Le sablier rouge montre le prochain.</li>
						<li><strong>Un jeton protège un souvenir</strong> : celui-là ne s'effacera plus. Vous en avez trois ; les trois sur le même, c'est « tapis ».</li>
						<li><strong>« Rien ne va plus »</strong> : vos souvenirs protégés sont gravés sur les plaques des Nuits 2027 — 2046, et vos mises rejoignent celles des autres visiteurs, humains ou IA.</li>
					</ol>
					<button class="label-btn accent" onclick={() => (visit.briefing = false)}>Compris, le temps reprend</button>
				</div>
			{/if}
			<p class="mono next" class:frozen={visit.frozen}>
				{#if visit.briefing}Le temps est suspendu le temps de lire les règles.{:else if visit.frozen}Le temps est figé : rien ne s'efface.{:else if nextTitle}S'efface maintenant : <strong>{nextTitle}</strong>{:else}Vos souvenirs misés sont à l'abri.{/if}
			</p>
			<p class="mono">
				Vos jetons
				{#each { length: 3 }, i (i)}<span class="dot" class:empty={i >= visit.unplaced}></span>{/each}
			</p>
			<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son<span class="hint">{sound.on ? 'Activé · cliquer pour couper' : 'Coupé · bruitages des jetons'}</span></button>
			<button class="label-btn" aria-pressed={visit.frozen} onclick={() => (visit.frozen = !visit.frozen)}>{visit.frozen ? 'Le temps est figé' : 'Figer le temps'}<span class="hint">{visit.frozen ? 'Cliquer pour reprendre' : 'Pause : plus rien ne s’efface'}</span></button>
			<button class="label-btn" disabled={!visit.unplaced} onclick={() => visit.mainDuHasard()}>Main du hasard<span class="hint">Le hasard pose vos jetons restants</span></button>
			<button class="label-btn accent" onclick={() => visit.rienNeVaPlus()}>Rien ne va plus<span class="hint">Valider mes mises et finir</span></button>
		</div>
	{/if}
</section>

<style>
	.ephemere {
		padding: 3rem clamp(1rem, 4vw, 3rem) 6rem;
	}
	.room {
		border-top: var(--rule);
		padding-top: 0.5rem;
		margin-bottom: 2rem;
		max-width: 46rem;
	}
	.room h2 {
		font-size: clamp(2rem, 5vw, 3.4rem);
		font-weight: 400;
	}
	.rule-text {
		margin-top: 0.4rem;
		font-style: italic;
	}
	.frames {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 1.5rem clamp(1rem, 3vw, 2.5rem);
	}
	li {
		border: 1px solid var(--ink);
		padding: 1rem;
		min-height: 15rem;
		position: relative;
	}
	/* On a wide screen each frame opens towards its wall; on a phone that reads as clipped. */
	@media (min-width: 761px) {
		li.derniere {
			border-style: solid none solid solid;
		}
		li.premiere {
			border-style: solid solid solid none;
		}
	}
	li.staked {
		border-color: var(--vermilion);
		border-style: solid;
	}
	.inv,
	.year,
	.echo {
		color: var(--ink-soft);
	}
	h3 {
		font-size: 1.3rem;
		margin: 0.4rem 0 0.2rem;
	}
	.hardship {
		font-style: italic;
		margin: 0.5rem 0;
	}
	.echo {
		font-size: 0.62rem;
		text-transform: none;
		letter-spacing: 0.02em;
	}
	.stake {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.9rem;
	}
	.jeton {
		background: none;
		border: none;
		padding: 0;
		width: 44px;
		height: 44px;
		cursor: pointer;
		font-size: 1.4rem;
	}
	/* Instant payoff of a jeton: the frame is stamped safe from the clock. */
	.protege {
		position: absolute;
		bottom: 0.9rem;
		right: 0.7rem;
		color: var(--vermilion);
		border: 3px double var(--vermilion);
		padding: 0.1rem 0.5rem;
		transform: rotate(6deg);
		animation: stamp-in 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	.kept {
		color: var(--vermilion);
		margin-top: 0.9rem;
	}
	/* The ink leaves the next memory over one tick; « Figer le temps » holds it. */
	.fading article {
		animation: ink-out var(--tick) linear forwards;
	}
	.frozen article {
		animation-play-state: paused;
	}
	@keyframes ink-out {
		to {
			opacity: 0.12;
			filter: blur(1.5px);
		}
	}
	/* The hourglass of the frame being erased: one tick long, held by « Figer le temps ». */
	.sablier {
		position: absolute;
		inset: auto 0 0 0;
		height: 4px;
		background: var(--vermilion);
		transform-origin: left;
		animation: drain var(--tick) linear forwards;
	}
	.frozen .sablier {
		animation-play-state: paused;
	}
	@keyframes drain {
		to {
			transform: scaleX(0);
		}
	}
	/* An ink blot spreads where the memory was, then dries. */
	.erased::before {
		content: '';
		position: absolute;
		inset: 50% auto auto 50%;
		width: 9rem;
		aspect-ratio: 1;
		margin: -4.5rem 0 0 -4.5rem;
		border-radius: 46% 54% 41% 59% / 55% 43% 57% 45%;
		background: var(--ink);
		animation: blot 1.4s ease-out forwards;
		pointer-events: none;
	}
	@keyframes blot {
		from {
			transform: scale(0.1) rotate(-20deg);
			opacity: 0.85;
		}
		to {
			transform: scale(1.6) rotate(8deg);
			opacity: 0.04;
		}
	}
	.erased span {
		display: inline-block;
		animation: stamp-in 0.5s 0.4s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	@keyframes stamp-in {
		from {
			transform: scale(2.2) rotate(-8deg);
			opacity: 0;
		}
	}
	.erased {
		height: 100%;
		display: grid;
		place-content: center;
		text-align: center;
		color: var(--ink-soft);
	}
	.erased span {
		font-family: var(--serif);
		font-style: italic;
		text-transform: none;
		font-size: 0.95rem;
	}
	.tray {
		position: sticky;
		bottom: 0;
		margin: 2rem calc(-1 * clamp(1rem, 4vw, 3rem)) 0;
		padding: 0.7rem clamp(1rem, 4vw, 3rem);
		background: var(--paper);
		border-top: 2px solid var(--ink);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	.tray > .label-btn {
		flex: 1 1 9.5rem;
		max-width: 15rem;
		text-align: left;
	}
	/* Each control says what it does, in plain words, under its casino name. */
	.hint {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.68rem;
		letter-spacing: 0;
		text-transform: none;
		opacity: 0.85;
	}
	.coach {
		flex-basis: 100%;
		border: 2px solid var(--vermilion);
		padding: 0.8rem 1rem;
		display: grid;
		gap: 0.5rem;
		justify-items: start;
	}
	.coach > .mono {
		color: var(--vermilion);
	}
	.coach ol {
		margin: 0;
		padding-left: 1.3rem;
		display: grid;
		gap: 0.3rem;
		max-width: 48rem;
	}
	.tray .next {
		flex-basis: 100%;
		margin: 0;
		color: var(--vermilion);
		text-transform: none;
	}
	.tray .next.frozen {
		color: var(--ink-soft);
	}
	.tray p {
		margin-right: auto;
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	@media (prefers-reduced-motion: reduce) {
		.sablier,
		.erased::before,
		.erased span {
			animation: none;
		}
		.fading article {
			animation: none;
			outline: 1px dashed var(--vermilion);
			outline-offset: -6px;
		}
	}
</style>
