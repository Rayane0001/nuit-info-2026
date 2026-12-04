<script lang="ts">
	import { PALIERS, type Partie } from './partie.svelte.ts';

	let { partie }: { partie: Partie } = $props();
</script>

<!-- The same gain is already said in words on the table's status line: this one is for the eye. -->
{#if partie.fete}
	{#key partie.fete.n}<p class="fete {partie.fete.palier}" aria-hidden="true"><span class="mono">{PALIERS[partie.fete.palier]}</span> +{partie.fete.gain}</p>{/key}
{/if}
{#if partie.perte}
	{#key partie.perte.n}<p class="fete perte" aria-hidden="true"><span class="mono">{partie.perte.pari ? 'Mise perdue' : 'Péage payé'}</span> −{partie.perte.montant}</p>{/key}
{/if}

<style>
	/* A real gain crosses the screen: the bigger the win, the bigger and the longer. */
	.fete {
		position: absolute;
		inset: 22% 0 auto;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		font-family: var(--mono);
		font-size: clamp(2.6rem, 9vw, 4.5rem);
		line-height: 1;
		color: var(--brass);
		text-shadow: 0 0 1.5rem rgb(201 168 90 / 0.7), 0 2px 0 #141413;
		pointer-events: none;
		animation: fete 1.9s ease-out both;
	}
	.fete span {
		font-size: 0.3em;
		color: var(--ink);
	}
	.fete.gros {
		font-size: clamp(3.4rem, 12vw, 6.5rem);
		animation-duration: 2.6s;
	}
	.fete.jackpot {
		font-size: clamp(4rem, 15vw, 8.5rem);
		color: var(--vermilion);
		animation-duration: 3.4s;
	}
	/* A loss is said as plainly as a gain, without the party: paper white, smaller, and it sinks instead of rising. */
	.fete.perte {
		font-size: clamp(2.2rem, 7vw, 3.6rem);
		color: var(--paper);
		text-shadow: 0 2px 0 #141413, 0 0 1rem #141413;
		animation: perte 1.7s ease-in both;
	}
	.fete.perte span {
		padding: 0.15rem 0.5rem;
		color: var(--paper);
		background: var(--vermilion);
	}
	@keyframes perte {
		from {
			transform: translateY(-0.8rem);
			opacity: 0;
		}
		12% {
			transform: none;
			opacity: 1;
		}
		70% {
			transform: none;
			opacity: 1;
		}
		to {
			transform: translateY(2.5rem);
			opacity: 0;
		}
	}
	@keyframes fete {
		from {
			transform: scale(0.4);
			opacity: 0;
		}
		14% {
			transform: scale(1.15);
			opacity: 1;
		}
		24% {
			transform: scale(1);
		}
		80% {
			opacity: 1;
		}
		to {
			transform: translateY(-2.5rem);
			opacity: 0;
		}
	}
	/* Reduced motion: the gain is written, stays still, then goes. */
	@keyframes fete-calme {
		85% {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fete,
		.fete.perte {
			animation-name: fete-calme;
		}
	}
</style>
