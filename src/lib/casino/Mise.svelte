<script lang="ts">
	import { MISES, type Partie } from './partie.svelte.ts';

	let { partie }: { partie: Partie } = $props();
</script>

<span class="mise" role="group" aria-label="Mise par coup">
	<button class="label-btn" disabled={partie.busy || partie.mise === MISES[0]} onclick={() => partie.changer(-1)} aria-label="Baisser la mise, flèche gauche">−</button>
	<span class="mono" aria-live="polite">Mise <strong>{partie.mise}</strong></span>
	<button class="label-btn" disabled={partie.busy || !MISES.some((m) => m > partie.mise && m <= partie.pile)} onclick={() => partie.changer(1)} aria-label="Monter la mise, flèche droite">+</button>
</span>

<style>
	.mise {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	strong {
		color: var(--brass);
		font-weight: 400;
		font-size: 1.15em;
	}
</style>
