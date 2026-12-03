<script lang="ts">
	import type { Partie } from './partie.svelte.ts';

	let { partie, back, total, onnext }: { partie: Partie; back: number; total: number; onnext: () => void } = $props();
</script>

<p class="bilan" class:win={back > total}>{back > total ? `Pile commune : +${back - total}` : back === total ? 'Pile commune : inchangée' : `Pile commune : −${total - back}`}</p>
{#if !partie.over}<button class="label-btn accent" onclick={onnext}>Coup suivant</button>{/if}
