<script lang="ts">
	import type { Card } from '#lib/inventory.ts';
	import Cartel from './Cartel.svelte';

	let {
		timeline,
		outcomes,
		flashId,
		gaps,
		pending,
		done,
		onplace,
		open = $bindable(true),
		list = $bindable(null)
	}: {
		timeline: Card[];
		outcomes: Record<string, boolean>;
		/** The card just placed right: its entry flashes from ink to paper. */
		flashId: string | null;
		gaps: number[];
		pending: boolean;
		done: boolean;
		onplace: (gap: number) => void;
		open?: boolean;
		list?: HTMLOListElement | null;
	} = $props();

	const fmt = new Intl.NumberFormat('fr-FR');
</script>

<details class="registre" bind:open>
	<summary class="mono">Registre écrit — jouer au clavier ou au lecteur d'écran</summary>
	<ol class="timeline" class:done bind:this={list} aria-label="Frise chronologique de l'inventaire">
		{#each timeline as item, i (item.id)}
			{@const verdict = outcomes[item.id]}
			<li>
				<div class="placed" class:tonight={item.year === 2026 && verdict === undefined} class:flash-ok={flashId === item.id} class:placed-ko={verdict === false}>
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

				{#if !done && gaps.includes(i + 1)}
					<div class="gap">
						<button
							type="button"
							class="label-btn compact-btn"
							aria-disabled={pending}
							aria-label="Placer entre {item.year} et {timeline[i + 1].year}"
							onclick={() => onplace(i + 1)}
						>Placer ici</button>
					</div>
				{/if}
			</li>
		{/each}
	</ol>
</details>

<style>
	.registre > summary {
		cursor: pointer;
		padding: 0.65rem 0.85rem;
		border: var(--rule);
		background: var(--paper);
	}
	.registre[open] > summary { margin-bottom: 0.85rem; }
	.compact-btn { padding: 0.38em 0.8em; font-size: 0.72rem; }
	.compact-btn[aria-disabled='true'] { opacity: 0.45; cursor: not-allowed; }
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
	@keyframes ink-to-paper {
		from { background: var(--ink); color: var(--paper); }
		to { background: var(--paper); color: var(--ink); }
	}
</style>
