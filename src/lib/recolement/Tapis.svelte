<script lang="ts">
	import { memoryById, memoryIds } from '#lib/collection.ts';
	import type { Enquete } from './enquete.svelte.ts';

	/** Table 2, an incoherent datum: a betting mat, one lane per memory, and the same jeton lies in two lanes. */
	let { enquete }: { enquete: Enquete } = $props();
	const couloirs = $derived.by(() => {
		const jetons = enquete.main.map((mise, i) => ({ mise, i, cause: enquete.enCause(i) })).filter((j) => !enquete.trouve || j.cause);
		// Once found, the lane the jeton was first posed on comes first.
		const premier = enquete.replay?.mise.memory;
		return memoryIds
			.filter((id) => jetons.some((j) => j.mise.memory === id))
			.sort((a, b) => Number(enquete.trouve && b === premier) - Number(enquete.trouve && a === premier))
			.map((id) => ({ souvenir: memoryById(id), jetons: jetons.filter((j) => j.mise.memory === id) }));
	});
</script>

<ul class="tapis-mises" class:gros={enquete.trouve}>
	{#each couloirs as { souvenir, jetons }, rang (souvenir.id)}
		<li class="couloir">
			<span class="nom"><span class="mono">{souvenir.inv.slice(-3)}</span> {souvenir.title}</span>
			<span class="jetons">
				{#each jetons as { mise, i, cause } (i)}
					{@const figure = enquete.figures.get(mise.ticket)!}
					{@const fausse = enquete.fausses.includes(i)}
					<button
						class="piece jeton"
						class:fausse
						class:cause={cause && enquete.trouve}
						style:--i={i}
						disabled={enquete.trouve || fausse}
						aria-label="Jeton {figure.nom} n° {mise.jeton}, billet {enquete.numero(mise.ticket)}, posé sur {souvenir.title}{fausse ? ' — fausse piste' : ''}"
						onclick={() => enquete.choisir(i)}
					>
						<span class:rouge={figure.rouge} aria-hidden="true">{figure.signe}</span><strong>{mise.jeton}</strong>
					</button>
				{/each}
				{#if enquete.trouve}<span class="mono rang">{rang ? 'posé ensuite' : 'posé en 1er'}</span>{/if}
			</span>
		</li>
	{/each}
</ul>

<style>
	/* The baize of the table, ruled in brass like a roulette mat. */
	.tapis-mises {
		list-style: none;
		align-self: center;
		width: min(100%, 38rem);
		margin: 0;
		padding: 0;
		background: #6a211b;
		border: 2px solid var(--brass);
	}
	.couloir {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 3.1rem;
		padding: 0.25rem 0.6rem;
	}
	.couloir + .couloir {
		border-top: 1px solid color-mix(in srgb, var(--brass) 60%, transparent);
	}
	.nom {
		min-width: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 0.95rem;
	}
	.nom .mono {
		margin-right: 0.3rem;
		color: var(--brass);
	}
	.jetons {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		flex-shrink: 0;
	}
	.jeton {
		width: 2.6rem;
		height: 2.6rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 50%;
		/* The dashed rim of a casino jeton. */
		border: 2px dashed #5c574d;
		font-size: 1rem;
	}
	.jeton strong {
		font-size: 1.15rem;
		font-weight: 500;
	}
	.rang {
		color: var(--ink);
		text-transform: none;
	}
	/* Found: the two lanes alone, their names in full, the jeton they share larger. */
	.gros .nom {
		white-space: normal;
	}
	.gros .jeton {
		width: 3.2rem;
		height: 3.2rem;
		font-size: 1.2rem;
	}
	@media (max-width: 30rem) {
		.couloir {
			min-height: 2.7rem;
			gap: 0.4rem;
			padding: 0.2rem 0.45rem;
		}
		.nom {
			font-size: 0.82rem;
		}
		.jeton {
			width: 2.25rem;
			height: 2.25rem;
		}
	}
</style>
