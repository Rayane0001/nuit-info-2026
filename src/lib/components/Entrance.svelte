<script lang="ts">
	import { exhibits } from '#lib/collection.ts';
	import Cartel from './Cartel.svelte';
	import Corridor from './Corridor.svelte';

	let { remaining, erased, onstart }: { remaining: number; erased: number; onstart: () => void } = $props();
</script>

<header class="entree">
	<p class="mono kicker">Nuit de l'Info · 20ᵉ édition · Musée des réussites de l'Humanité · 2006 — 2046</p>
	<div class="grid">
		<div class="drawing"><Corridor {erased} /></div>
		<div class="aside">
			<h1>Inventaire avant oubli</h1>
			<p class="thesis">« Chaque réussite fut un pari. »</p>
			<p class="mono count" aria-live="polite">Souvenirs restants : <strong>{remaining}</strong></p>
			<div class="first"><Cartel exhibit={exhibits[0]} /></div>
		</div>
	</div>
	<div class="cta">
		<button class="prompt" onclick={onstart}>Saisissez n'importe quoi<span class="caret" aria-hidden="true"></span></button>
		<p class="mono hint">une touche, un geste : n'importe quoi</p>
	</div>
</header>

<style>
	.entree {
		min-height: 100svh;
		display: flex;
		flex-direction: column;
		padding: 1rem clamp(1rem, 4vw, 3rem) 1.5rem;
		gap: 1rem;
	}
	.kicker {
		color: var(--ink-soft);
		border-bottom: var(--rule);
		padding-bottom: 0.5rem;
	}
	.grid {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(16rem, 1fr);
		gap: clamp(1rem, 4vw, 3.5rem);
		align-items: center;
	}
	h1 {
		font-size: clamp(2.6rem, 6vw, 4.8rem);
		font-weight: 450;
		letter-spacing: -0.01em;
	}
	.thesis {
		font-style: italic;
		font-size: 1.3rem;
		margin: 0.4rem 0 1.2rem;
	}
	.count {
		margin-bottom: 1.4rem;
		font-size: 0.85rem;
	}
	.count strong {
		color: var(--vermilion);
		font-weight: 400;
	}
	.cta {
		text-align: center;
	}
	.prompt {
		background: none;
		border: none;
		font: inherit;
		font-size: clamp(1.5rem, 3.5vw, 2.3rem);
		color: var(--ink);
		cursor: pointer;
		padding: 0.2em 0.4em;
		min-height: 44px;
	}
	.caret {
		display: inline-block;
		width: 0.5em;
		height: 1em;
		margin-left: 0.15em;
		vertical-align: -0.12em;
		background: var(--vermilion);
		animation: blink 1.1s steps(1) infinite;
	}
	.hint {
		color: var(--ink-soft);
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	/* On phones the call to action must sit inside the first screen, before the cartel. */
	@media (max-width: 760px) {
		.grid,
		.aside {
			display: contents;
		}
		.cta {
			order: 1;
			text-align: left;
		}
		.first {
			order: 2;
		}
		.count {
			margin-bottom: 0;
		}
	}
</style>
