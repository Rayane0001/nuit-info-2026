<script lang="ts">
	import { memories } from '#lib/collection.ts';
	import type { Visit } from '#lib/visit.svelte.ts';

	/** The jetons tray of the 2046 corridor: the rules once, the three red dots, and the two ways to close the bets. */
	let { visit, coached, oncoached }: { visit: Visit; coached: boolean; oncoached: () => void } = $props();
</script>

{#if !coached && !visit.placed}
	<div class="coach appear" role="region" aria-label="Comment jouer">
		<p class="mono">Votre inventaire a sauvé {visit.alive.length} souvenirs du futur sur {memories.length}</p>
		<p>Ces tableaux sont ce que 2046 pourrait fêter. Vous avez trois jetons : posez-les sur ceux que vous voulez le plus voir arriver (approchez-vous d'un tableau). Puis cliquez « Rien ne va plus » pour recevoir votre billet.</p>
		<button class="label-btn accent" onclick={oncoached}>Compris</button>
	</div>
{/if}
<div class="tray" role="group" aria-label="Vos jetons">
	<p class="mono">Jetons {#each { length: 3 }, i (i)}<span class="dot" class:empty={i >= visit.unplaced}></span>{/each}</p>
	<button class="label-btn" disabled={!visit.unplaced} onclick={() => visit.mainDuHasard()}>Poser au hasard</button>
	<button class="label-btn accent" onclick={() => visit.rienNeVaPlus()}>Rien ne va plus</button>
</div>

<style>
	.coach, .tray { background: var(--paper); border: 2px solid var(--ink); pointer-events: auto; }
	.coach { max-width: 30rem; padding: 0.7rem 0.9rem; display: grid; gap: 0.45rem; justify-items: start; border-color: var(--vermilion); }
	.coach .mono { color: var(--vermilion); }
	.tray { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.45rem 0.6rem; }
	.tray p { display: flex; align-items: center; gap: 0.35rem; }
</style>
