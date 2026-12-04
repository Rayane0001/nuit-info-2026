<script lang="ts">
	import { memoryById } from '#lib/collection.ts';
	import type { Enquete } from './enquete.svelte.ts';

	/** Table 3, a missing datum: one domino per memory, the museum's counter on one half, the rows of the ledger on the other. */
	let { enquete }: { enquete: Enquete } = $props();
	const dominos = $derived(enquete.dominos.map((d, i) => ({ ...d, i, souvenir: memoryById(d.memory) })).filter((d) => !enquete.trouve || enquete.enCause(d.i)));
</script>

<ul class="rangee" class:gros={enquete.trouve}>
	{#each dominos as d (d.i)}
		{@const fausse = enquete.fausses.includes(d.i)}
		<li style:--i={d.i}>
			<button
				class="piece domino"
				class:fausse
				class:cause={enquete.trouve}
				disabled={enquete.trouve || fausse}
				aria-label="Domino {d.i + 1} : {d.souvenir.title}, compteur {d.compteur}, registre {d.lignes} ligne{d.lignes > 1 ? 's' : ''}{fausse ? ' — fausse piste' : ''}"
				onclick={() => enquete.choisir(d.i)}
			>
				<span class="nom"><span class="mono">{d.souvenir.inv.slice(-3)}</span> {d.souvenir.title}</span>
				<span class="moities">
					<span class="moitie"><span class="mono petit">compteur</span><strong>{d.compteur}</strong></span>
					<span class="moitie" class:rouge={enquete.trouve}><span class="mono petit">registre</span><strong>{d.lignes}</strong></span>
					{#if enquete.trouve}<span class="signe" aria-hidden="true">≠</span>{/if}
				</span>
				{#if fausse}<span class="mono ruban">d'accord</span>{/if}
				{#if enquete.decision}
					<span class="mono tampon" class:laiton={enquete.decision === 'acceptee'}>{enquete.decision === 'acceptee' ? 'Rétabli' : 'À vérifier'}</span>
				{/if}
			</button>
		</li>
	{/each}
</ul>

<style>
	.rangee {
		list-style: none;
		margin: 0;
		padding: 0.5rem 0 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		justify-content: center;
	}
	.rangee li {
		width: 7.4rem;
	}
	.domino {
		width: 100%;
		padding: 0.3rem 0.4rem 0.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		border-radius: 0.4rem;
		font-size: 0.7rem;
		text-align: left;
	}
	.nom {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.moities {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	/* Found: the one domino, larger, and the sign that says its two halves disagree. */
	.gros li {
		width: 13rem;
	}
	.gros .domino {
		font-size: 0.86rem;
	}
	.gros .nom {
		white-space: normal;
	}
	.gros .moitie strong {
		font-size: 2.4rem;
	}
	.gros .moitie + .moitie {
		border-left: 0;
	}
	.signe {
		position: absolute;
		inset: 0.6rem 0 0;
		font-size: 1.6rem;
	}
	.moitie {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.15rem 0;
	}
	/* The bar across a domino. */
	.moitie + .moitie {
		border-left: 2px solid #141413;
	}
	.moitie strong {
		font-size: 1.6rem;
		font-weight: 500;
		line-height: 1;
	}
	/* The stamp bites the foot of the domino: both numbers stay readable under it. */
	.domino.piece :global(.tampon) {
		inset: auto 0.2rem -0.75rem;
	}
	@media (max-width: 30rem) {
		.rangee {
			gap: 0.4rem;
		}
		.rangee:not(.gros) li {
			width: calc((100% - 0.8rem) / 3);
		}
		.gros li {
			width: 10.5rem;
		}
		.gros .moitie strong {
			font-size: 1.9rem;
		}
		.domino :global(.petit) {
			font-size: 0.5rem;
		}
		.moitie strong {
			font-size: 1.3rem;
		}
	}
</style>
