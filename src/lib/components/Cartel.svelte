<script lang="ts">
	import type { Exhibit } from '#lib/collection.ts';

	let { exhibit }: { exhibit: Exhibit } = $props();
</script>

<article class="cartel" aria-labelledby="c-{exhibit.id}">
	<p class="mono inv">{exhibit.inv} · {exhibit.wall === 'premiere' ? 'Première fois' : 'Dernière fois'}</p>
	<h3 id="c-{exhibit.id}">{exhibit.title}</h3>
	<p class="place">{exhibit.place}</p>
	<dl class="bet">
		<div><dt class="mono">Pari pris</dt><dd>{exhibit.betPlaced}</dd></div>
		<div><dt class="mono">Pari tenu</dt><dd>{exhibit.betWon}</dd></div>
	</dl>
	<p class="text">{exhibit.text}</p>
	{#if exhibit.source.startsWith('https://')}
		<a class="mono src" href={exhibit.source} target="_blank" rel="noopener">Source ↗</a>
	{:else}
		<p class="mono src todo">Source en cours de vérification</p>
	{/if}
</article>

<style>
	.cartel {
		border-top: 2px solid var(--ink);
		padding-top: 0.6rem;
		max-width: var(--measure);
	}
	.inv {
		color: var(--ink-soft);
	}
	h3 {
		font-size: 1.35rem;
		margin: 0.35rem 0 0.15rem;
	}
	.place {
		font-style: italic;
		color: var(--ink-soft);
	}
	.bet {
		display: flex;
		gap: 1.5rem;
		margin: 0.7rem 0;
		padding: 0.4rem 0;
		border-block: 1px solid var(--brass);
	}
	.bet dt {
		color: var(--ink-soft);
	}
	.bet dd {
		margin: 0;
		font-size: 1.05rem;
	}
	.bet div + div dd {
		color: var(--vermilion);
	}
	.text {
		font-size: 0.98rem;
	}
	.src {
		display: inline-block;
		margin-top: 0.5rem;
	}
	.todo {
		color: var(--vermilion);
	}
</style>
