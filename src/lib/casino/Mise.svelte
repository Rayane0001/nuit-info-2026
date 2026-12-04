<script lang="ts">
	import { MISES, type Partie } from './partie.svelte.ts';

	/** `reste`: what the pile can still pay, when part of it already lies on the table. */
	let { partie, reste = partie.pile, fige = partie.busy }: { partie: Partie; reste?: number; fige?: boolean } = $props();
</script>

<!-- The stake is chosen as at a real table: by picking up a jeton of that value. -->
<span class="mise" role="group" aria-label="Votre mise : valeur du jeton, flèches gauche et droite">
	<span class="mono">Mise</span>
	{#each MISES as m (m)}
		<button class="jeton j{m}" aria-pressed={partie.mise === m} disabled={fige || m > reste} onclick={() => (partie.mise = m)} aria-label="Jeton de {m}"><span>{m}</span></button>
	{/each}
</span>

<style>
	.mise {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding-right: 0.4rem;
	}
	.jeton {
		--c: #f5f0e6;
		--t: #141413;
		appearance: none;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		/* The striped rim of a casino jeton, around a plain face that carries its value. */
		background: radial-gradient(circle, var(--c) 0 56%, transparent 57%), repeating-conic-gradient(#f5f0e6 0 18deg, var(--c) 18deg 45deg);
		box-shadow: 0 2px 0 rgb(0 0 0 / 0.6), inset 0 0 0 2px rgb(20 20 19 / 0.35);
		color: var(--t);
		font-family: var(--mono);
		font-size: 0.85rem;
		cursor: pointer;
		transition: transform 0.12s;
	}
	.jeton span {
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		margin: auto;
		border-radius: 50%;
		border: 1px dashed currentColor;
	}
	.j10 {
		--c: #c9332b;
		--t: #fff;
	}
	.j25 {
		--c: #1f7a45;
		--t: #fff;
	}
	.j50 {
		--c: #141413;
		--t: #c9a85a;
	}
	.jeton:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	/* The jeton in hand is lifted and ringed: a change of place and of outline, not only of colour. */
	.jeton[aria-pressed='true'] {
		transform: translateY(-7px) scale(1.12);
		box-shadow: 0 0 0 3px var(--paper), 0 0 0 5px var(--brass), 0 8px 0.9rem rgb(201 168 90 / 0.55);
	}
	.jeton:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
	@media (prefers-reduced-motion: reduce) {
		.jeton {
			transition: none;
		}
	}
</style>
